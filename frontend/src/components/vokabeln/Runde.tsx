"use client";
/**
 * Eine Übungsrunde: Karten aus dem Mix, Antwort prüfen, Rückmeldung, Wiederholung falscher Karten.
 * Die Rechnung steht in lib/vokabeln (mix, aufgabe, stand); diese Komponente zeigt nur an.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBegleiterin } from "@/contexts/BegleiterinContext";
import type { VokabelEinstellungen } from "@/lib/api";
import { zufall } from "@/lib/vokabeln/ablenker";
import { baueAufgabe, bewerte, protokollText, type Aufgabe, type Bewertung } from "@/lib/vokabeln/aufgabe";
import { baueRunde, nachAntwort, type Karte } from "@/lib/vokabeln/mix";
import type { Spieldaten } from "@/lib/vokabeln/spiel";
import { einarbeiten, type Lernstand } from "@/lib/vokabeln/stand";

type Phase = "start" | "neu" | "frage" | "antwort" | "ende";
type Eintrag = { aufgabe: Aufgabe; urteil: Bewertung["urteil"] };

export function sprich(text: string, stimme: string) {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = stimme;
    window.speechSynthesis.speak(u);
  } catch { /* Sprachausgabe ist nur Komfort */ }
}

const TAGE = 86_400_000;

export default function Runde({ daten, einst, stand, aendern, speichern }: {
  daten: Spieldaten;
  einst: VokabelEinstellungen;
  stand: Lernstand;
  aendern: (f: (s: Lernstand) => Lernstand) => void;
  /** Stand zum Server schicken (nach jeder Runde). */
  speichern: () => void;
}) {
  const { zeige } = useBegleiterin();
  const [phase, setPhase] = useState<Phase>("start");
  const [rest, setRest] = useState<Karte[]>([]);
  const [aktuell, setAktuell] = useState<Aufgabe | null>(null);
  const [gesamt, setGesamt] = useState(0);
  const [erledigt, setErledigt] = useState(0);
  const [eingabe, setEingabe] = useState("");
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const [bewertung, setBewertung] = useState<Bewertung | null>(null);
  const [hilfe, setHilfe] = useState(false);
  const [tippAnzeige, setTippAnzeige] = useState(false);
  const [verlauf, setVerlauf] = useState<Eintrag[]>([]);
  const t0 = useRef(0);
  const feld = useRef<HTMLInputElement>(null);
  const standRef = useRef(stand);
  standRef.current = stand;

  const jetzt = Date.now();
  const tage = einst.pruefungstermin ? Math.ceil((new Date(einst.pruefungstermin).getTime() - jetzt) / TAGE) : null;
  const kandidaten = useMemo(() => daten.kandidaten(einst.richtungen), [daten, einst.richtungen]);

  const zeigeKarte = useCallback((k: Karte, st: Lernstand) => {
    const a = baueAufgabe(k, daten, st.spuren[k.spur], zufall(Math.floor(Math.random() * 1e9)));
    return a;
  }, [daten]);

  // Nächste Karte aus der Warteschlange holen (überspringt, was sich nicht bauen lässt)
  const weiter = useCallback((warteschlange: Karte[], st: Lernstand) => {
    let q = warteschlange;
    while (q.length) {
      const [k, ...r] = q;
      const a = zeigeKarte(k, st);
      if (a) {
        setAktuell(a); setRest(r); setEingabe(""); setGewaehlt(null); setBewertung(null); setHilfe(false); setTippAnzeige(false);
        if (a.neu) setPhase("neu"); else { setPhase("frage"); t0.current = performance.now(); }
        return;
      }
      q = r;
    }
    setAktuell(null); setPhase("ende");
    speichern();
  }, [zeigeKarte, speichern]);

  function starten() {
    const neueMax = tage != null && tage <= 3 ? 0 : einst.neue_max;
    const runde = baueRunde(kandidaten, standRef.current.spuren, {
      jetzt: Date.now(), rng: zufall(Math.floor(Math.random() * 1e9)), laenge: einst.laenge, neueMax,
      erfolgAnteil: einst.erfolg_anteil, modus: einst.modus,
    });
    setVerlauf([]); setErledigt(0); setGesamt(runde.length);
    if (runde.length === 0) { setPhase("ende"); return; }
    weiter(runde, standRef.current);
  }

  useEffect(() => {
    if (phase === "frage" && aktuell?.form === "tippen") feld.current?.focus();
  }, [phase, aktuell]);

  function antworten(eing: { text?: string; index?: number }, weissNicht = false) {
    if (!aktuell || phase !== "frage") return;
    const ms = Math.min(60_000, Math.round(performance.now() - t0.current));
    const b: Bewertung = weissNicht ? { urteil: "falsch" } : bewerte(aktuell, eing, daten, { akzente: einst.akzente, tippfehler: einst.tippfehler });
    setBewertung(b);
    setGewaehlt(eing.index ?? null);
    setPhase("antwort");
    aendern(st => einarbeiten(st, {
      karte: aktuell.karte, urteil: b.urteil, ms, hilfe, verwechselt: b.verwechselt, kategorie: aktuell.kategorie, text: protokollText(aktuell),
    }, Date.now()));
    setVerlauf(v => [...v, { aufgabe: aktuell, urteil: b.urteil }]);
    setRest(r => nachAntwort(r, aktuell.karte, b.urteil !== "falsch"));
    setErledigt(n => n + (aktuell.karte.wiederStufe ? 0 : 1));
    if (aktuell.karte.art === "wort") sprich(aktuell.sprechen, daten.sprache.stimme);
  }

  function naechste() {
    if (phase === "neu") { setPhase("frage"); t0.current = performance.now(); return; }
    weiter(rest, standRef.current);
  }

  // Tastatur: Enter geht weiter, 1–4 wählt
  useEffect(() => {
    function taste(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement) return;
      if ((phase === "antwort" || phase === "neu") && e.key === "Enter") { e.preventDefault(); naechste(); }
      if (phase === "frage" && aktuell?.optionen && /^[1-4]$/.test(e.key)) {
        const i = Number(e.key) - 1;
        if (i < aktuell.optionen.length) antworten({ index: i });
      }
    }
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  });

  const quote = verlauf.length ? Math.round((verlauf.filter(v => v.urteil !== "falsch").length / verlauf.length) * 100) : 0;
  useEffect(() => { if (phase === "ende" && verlauf.length >= 5 && quote >= 70) zeige("freuen"); }, [phase, quote, verlauf.length, zeige]);

  if (phase === "start") {
    const g = daten.spuren(einst.richtungen).length;
    return (
      <div className="card p-6 flex flex-col items-start gap-3" aria-label="Runde starten">
        <p className="text-lg font-bold">Bereit für eine Runde?</p>
        <p className="text-sm text-muted">
          {einst.laenge} Karten: Fälliges, Schwieriges und ein paar Erfolge. Was daneben geht, kommt gleich noch einmal.
          {g === 0 && " Im Lehrwerk gibt es noch keine Wörter."}
        </p>
        {tage != null && tage >= 0 && <p className="text-sm font-bold text-accent">📅 Noch {tage} {tage === 1 ? "Tag" : "Tage"} bis zur Arbeit.</p>}
        <button className="btn-primary" disabled={g === 0} onClick={starten}>▶ Runde starten</button>
      </div>
    );
  }

  if (phase === "ende") {
    const falsch = verlauf.filter(v => v.urteil === "falsch");
    const ersteFalsche = [...new Map(falsch.map(v => [v.aufgabe.karte.spur, v.aufgabe])).values()];
    return (
      <div className="card p-6 flex flex-col gap-3" aria-label="Runde zu Ende">
        <p className="text-xl font-black">{verlauf.length === 0 ? "Gerade ist nichts dran. 🎉" : quote >= 80 ? "Stark! 🎉" : quote >= 50 ? "Gut gemacht! 👍" : "Dranbleiben lohnt sich. 💪"}</p>
        {verlauf.length > 0 && <p className="text-sm text-muted">{verlauf.length} Antworten, {quote} % richtig.</p>}
        {ersteFalsche.length > 0 && (
          <div>
            <p className="font-bold text-sm mb-1">Das üben wir nochmal:</p>
            <ul className="text-sm grid sm:grid-cols-2 gap-x-6">
              {ersteFalsche.map(a => <li key={a.karte.spur}>{a.satz ? a.erklaerung : `${a.frage} → ${a.anzeigeRichtig}`}</li>)}
            </ul>
          </div>
        )}
        <div className="flex gap-2"><button className="btn-primary" onClick={starten}>▶ Noch eine Runde</button></div>
      </div>
    );
  }

  if (!aktuell) return null;
  const falschIntro = phase === "neu";
  return (
    <div className="card p-5 flex flex-col gap-4 max-w-2xl" aria-label="Aufgabe">
      <div className="flex items-center gap-3 text-xs text-muted">
        <div className="flex-1 h-2 rounded bg-surface-hover overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={gesamt} aria-valuenow={Math.min(erledigt, gesamt)}>
          <div className="h-full bg-accent transition-all" style={{ width: `${gesamt ? (Math.min(erledigt, gesamt) / gesamt) * 100 : 0}%` }} />
        </div>
        <span>{Math.min(erledigt + 1, gesamt)}/{gesamt}</span>
        {aktuell.karte.rolle === "wieder" && <span className="chip">noch einmal</span>}
        {aktuell.karte.rolle === "erfolg" && <span className="chip">⭐ sicher</span>}
        {aktuell.neu && <span className="chip">neu</span>}
      </div>

      {falschIntro ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">Neues Wort. Schau es dir an, gleich wirst du gefragt.</p>
          <p className="text-3xl font-black">{aktuell.karte.richtung === "fd" ? aktuell.frage : aktuell.anzeigeRichtig}</p>
          <p className="text-xl">{aktuell.karte.richtung === "fd" ? aktuell.anzeigeRichtig : aktuell.frage}</p>
          {aktuell.erklaerung && <p className="text-sm text-muted">{aktuell.erklaerung}</p>}
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => sprich(aktuell.sprechen, daten.sprache.stimme)}>🔊 Anhören</button>
            <button className="btn-primary" onClick={naechste}>Verstanden – abfragen</button>
          </div>
        </div>
      ) : (
        <>
          <div>
            {aktuell.satz ? (
              <p className="text-2xl font-bold leading-relaxed">
                {aktuell.satz[0]}<span className="inline-block min-w-16 border-b-4 border-accent text-center mx-1">
                  {phase === "antwort" ? <span className={bewertung?.urteil === "falsch" ? "text-bad" : "text-ok"}>{aktuell.anzeigeRichtig}</span> : " "}
                </span>{aktuell.satz[1]}
              </p>
            ) : (
              <p className="text-3xl font-black">{aktuell.frage}</p>
            )}
            {aktuell.lemma && <p className="text-sm text-muted mt-1">Grundform: <b>{aktuell.lemma}</b></p>}
            {aktuell.uebersetzung && <p className="text-sm text-muted mt-1">{aktuell.uebersetzung}</p>}
            {!aktuell.satz && <p className="text-xs text-muted mt-1">{aktuell.karte.richtung === "fd" ? `Was heißt das auf Deutsch?` : `Wie heißt das auf ${daten.sprache.name}?`}</p>}
          </div>

          {aktuell.optionen ? (
            <div className="grid sm:grid-cols-2 gap-2" role="group" aria-label="Antworten">
              {aktuell.optionen.map((o, i) => {
                const richtig = phase === "antwort" && i === aktuell.richtigIndex;
                const falsch = phase === "antwort" && i === gewaehlt && i !== aktuell.richtigIndex;
                return (
                  <button key={i} disabled={phase === "antwort"} onClick={() => antworten({ index: i })}
                    className={`btn-secondary text-left ${richtig ? "!border-ok !bg-ok/15" : ""} ${falsch ? "!border-bad !bg-bad/15" : ""}`}>
                    <span className="text-muted text-xs mr-2">{i + 1}</span>{o}
                  </button>
                );
              })}
            </div>
          ) : (
            <form className="flex flex-col gap-2" onSubmit={e => { e.preventDefault(); if (eingabe.trim()) antworten({ text: eingabe }); }}>
              <div className="flex gap-2">
                <input ref={feld} className="input flex-1 text-lg" value={eingabe} disabled={phase === "antwort"} autoComplete="off" autoCapitalize="off"
                  spellCheck={false} onChange={e => setEingabe(e.target.value)} aria-label="Antwort" />
                <button className="btn-primary" disabled={phase === "antwort" || !eingabe.trim()}>Prüfen</button>
              </div>
              {daten.sprache.sonderzeichen.length > 0 && phase === "frage" && (
                <div className="flex flex-wrap gap-1" aria-label="Sonderzeichen">
                  {daten.sprache.sonderzeichen.map(z => (
                    <button key={z} type="button" className="chip" onClick={() => { setEingabe(v => v + z); feld.current?.focus(); }}>{z}</button>
                  ))}
                </div>
              )}
            </form>
          )}

          {phase === "frage" && (
            <div className="flex gap-2 text-sm">
              <button className="text-muted underline" onClick={() => { setHilfe(true); setTippAnzeige(true); }}>💡 Tipp</button>
              <button className="text-muted underline" onClick={() => antworten({}, true)}>Weiß ich nicht</button>
              {aktuell.karte.art === "wort" && aktuell.karte.richtung === "fd" && (
                <button className="text-muted underline" onClick={() => sprich(aktuell.sprechen, daten.sprache.stimme)}>🔊</button>
              )}
            </div>
          )}
          {tippAnzeige && phase === "frage" && <p className="text-sm text-accent font-bold">💡 {aktuell.tipp}</p>}

          {phase === "antwort" && bewertung && (
            <div className={`rounded-lg border p-3 flex flex-col gap-1 ${bewertung.urteil === "falsch" ? "border-bad" : "border-ok"}`} role="status">
              <p className="font-bold">
                {bewertung.urteil === "richtig" ? "✅ Richtig!" : bewertung.urteil === "fast" ? "🟡 Fast: auf die Schreibweise achten." : "❌ Leider nicht."}
              </p>
              {bewertung.urteil !== "richtig" && <p className="text-sm">Richtig ist: <b>{aktuell.anzeigeRichtig}</b></p>}
              {aktuell.erklaerung && <p className="text-sm text-muted">{aktuell.erklaerung}</p>}
              {bewertung.verwechselt && daten.wort.get(bewertung.verwechselt) && (
                <p className="text-xs text-muted">Du hast es verwechselt mit „{daten.wort.get(bewertung.verwechselt)!.fremd}“.</p>
              )}
              <div className="flex gap-2 mt-1">
                <button className="btn-primary" onClick={naechste} autoFocus>Weiter</button>
                <button className="btn-secondary" onClick={() => sprich(aktuell.sprechen, daten.sprache.stimme)}>🔊</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
