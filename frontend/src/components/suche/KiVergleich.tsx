"use client";
/**
 * Blatt »Suche gegen KI«: Dieselbe Frage an die Suche und an eine vorbereitete KI-Antwort. Die Lernenden belegen jede
 * Behauptung mit einer Seite oder sagen »nicht beweisbar«. Kein echter KI-Dienst; die Antworten sind ausgedacht.
 */
import { useMemo, useRef, useState } from "react";
import { KI_FRAGEN, STARTS, ENDE, naechsteWoerter, ziehe, type ArtBehauptung, type Behauptung, type KiFrage } from "@/lib/suche/ki";
import { finde } from "@/lib/suche/aufgaben";
import { SEITE, titelVon } from "@/lib/suche/netz";
import { useSimMelden } from "@/hooks/useSimStand";
import { Erledigt, TrefferKarte, useSucheStand } from "./bausteine";

const ART_TEXT: Record<ArtBehauptung, { icon: string; name: string }> = {
  belegt: { icon: "✅", name: "belegt" },
  falsch: { icon: "❌", name: "falsch" },
  veraltet: { icon: "🕰️", name: "veraltet" },
  erfunden: { icon: "🎭", name: "erfunden" },
};

type Antwort = { modus: "beweis"; seite: string } | { modus: "nein" };

export default function KiVergleich() {
  const { erledigt } = useSucheStand();
  const [id, setId] = useState(KI_FRAGEN[0].id);
  const frage = KI_FRAGEN.find(f => f.id === id)!;
  return (
    <div className="flex flex-col gap-3">
      <p className="card p-3 text-sm">
        Eine <b>Suchmaschine</b> zeigt dir Seiten, die es gibt. Eine <b>KI wie ein Chatbot</b> schreibt dir direkt eine Antwort. Das wirkt bequem,
        aber die Antwort kommt nicht aus einer Seite. Stelle beides nebeneinander und prüfe: <b>Was davon kannst du mit einer Seite beweisen?</b>
        (Die KI-Antworten hier sind vorbereitet, es wird keine echte KI gefragt.)
      </p>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Fragen">
        {KI_FRAGEN.map((f, i) => (
          <button key={f.id} role="tab" aria-selected={id === f.id} onClick={() => setId(f.id)} className={`chip ${id === f.id ? "chip-on" : ""}`}>
            Frage {i + 1} <Erledigt an={erledigt.includes(`ki-${f.id}`)} />
          </button>
        ))}
      </div>
      <Gegenueber key={frage.id} frage={frage} />
      <Vorhersage />
      <div className="card p-3 text-sm border-accent">
        <h3 className="font-black">🧠 Das solltest du dir merken</h3>
        <p className="mt-1">
          Ein Sprachmodell hat <b>viele Texte gelesen</b> und setzt einen Text mit <b>wahrscheinlichen Wörtern</b> fort. Es schlägt nichts nach und weiß nicht, was stimmt.
          Darum klingen auch erfundene Sätze überzeugend. Eine Suchmaschine zeigt dir dagegen <b>Quellen</b>, die du selbst prüfen kannst.
          Gute Regel: KI-Antworten wie Behauptungen von Fremden behandeln und mit einer Seite belegen.
        </p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <a className="font-bold text-accent underline" href="/simulationen/ki">🧠 Selbst ausprobieren: KI-Werkstatt</a>
          <a className="font-bold text-accent underline" href="/simulationen/kikompass">🧭 KI-Kompass</a>
        </p>
      </div>
    </div>
  );
}

function Gegenueber({ frage }: { frage: KiFrage }) {
  const melden = useSimMelden();
  const { schaffe, erledigt } = useSucheStand();
  const suche = useMemo(() => finde({ q: frage.suche }), [frage]);
  const optionen = useMemo(() => {
    const ids = new Set([...suche.treffer, ...suche.anzeigen].map(t => t.seite.id));
    for (const b of frage.antwort) for (const i of b.beweis ?? []) ids.add(i);
    return [...ids].sort((a, b) => titelVon(a).localeCompare(titelVon(b)));
  }, [suche, frage]);
  const [antworten, setAntworten] = useState<Record<number, Antwort>>({});
  const [geprueft, setGeprueft] = useState(false);
  const alleBeantwortet = frage.antwort.every((_, i) => antworten[i] && (antworten[i].modus === "nein" || antworten[i].seite));

  const stimmt = (b: Behauptung, a: Antwort | undefined) =>
    !!a && (b.art === "belegt" ? a.modus === "beweis" && !!b.beweis?.includes(a.seite) : a.modus === "nein");
  const richtige = frage.antwort.filter((b, i) => stimmt(b, antworten[i])).length;

  const pruefen = () => {
    setGeprueft(true);
    const ok = richtige === frage.antwort.length;
    melden.geloest(`ki-${frage.id}`, ok, `KI-Antwort geprüft: ${richtige} von ${frage.antwort.length} Behauptungen richtig eingeordnet`);
    if (ok) schaffe(`ki-${frage.id}`);
  };

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-black">❓ {frage.frage}</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <section className="flex flex-col gap-2" aria-label="Die Suche">
          <h3 className="font-black">🔎 Die Suche zeigt Seiten</h3>
          <p className="text-xs text-muted">Suchanfrage: »{frage.suche}« · {suche.treffer.length + suche.anzeigen.length} Treffer. Jede Seite hat einen Absender und ein Datum.</p>
          <div className="flex flex-col gap-2 max-h-[34rem] overflow-y-auto pr-1">
            {[...suche.anzeigen, ...suche.treffer].map(t => <TrefferKarte key={t.seite.id} t={t} />)}
          </div>
        </section>
        <section className="flex flex-col gap-2" aria-label="Die KI-Antwort">
          <h3 className="font-black">🤖 Die KI schreibt eine Antwort</h3>
          <p className="text-xs text-muted">Du kannst die Sätze nicht nachlesen, nur glauben oder prüfen. Belege jeden Satz mit einer Seite aus der Suche, oder sag »nicht beweisbar«.</p>
          <ol className="flex flex-col gap-2">
            {frage.antwort.map((b, i) => {
              const a = antworten[i];
              const ok = geprueft ? stimmt(b, a) : null;
              return (
                <li key={i} className={`card p-3 flex flex-col gap-2 ${ok === true ? "border-ok" : ok === false ? "border-bad" : ""}`}>
                  <p className="text-sm">{b.text}</p>
                  <div className="flex flex-wrap gap-2 items-center">
                    <button className={`chip ${a?.modus === "beweis" ? "chip-on" : ""}`} disabled={geprueft}
                      onClick={() => setAntworten({ ...antworten, [i]: { modus: "beweis", seite: a?.modus === "beweis" ? a.seite : "" } })}>🔗 Das belegt eine Seite</button>
                    <button className={`chip ${a?.modus === "nein" ? "chip-on" : ""}`} disabled={geprueft}
                      onClick={() => setAntworten({ ...antworten, [i]: { modus: "nein" } })}>🚫 Nicht beweisbar</button>
                  </div>
                  {a?.modus === "beweis" && (
                    <label className="text-sm flex flex-col gap-0.5">
                      <span className="label">Welche Seite?</span>
                      <select className="input" value={a.seite} disabled={geprueft} onChange={e => setAntworten({ ...antworten, [i]: { modus: "beweis", seite: e.target.value } })}>
                        <option value="">– Seite wählen –</option>
                        {optionen.map(o => <option key={o} value={o}>{titelVon(o)} ({SEITE.get(o)!.domain})</option>)}
                      </select>
                    </label>
                  )}
                  {geprueft && (
                    <p role="status" className="text-sm">
                      {ok ? "✔ " : "✘ "}<b>{ART_TEXT[b.art].icon} {ART_TEXT[b.art].name}.</b> {b.erklaerung}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap gap-2 items-center">
            {!geprueft
              ? <button className="btn-primary" disabled={!alleBeantwortet} onClick={pruefen}>Prüfen</button>
              : <button className="btn-secondary" onClick={() => setGeprueft(false)}>Nochmal ändern</button>}
            {!geprueft && !alleBeantwortet && <span className="text-xs text-muted">Entscheide zuerst bei jedem Satz.</span>}
            {geprueft && <span className="text-sm font-black" role="status">{richtige} von {frage.antwort.length} richtig{richtige === frage.antwort.length ? " 🎉" : ""}</span>}
            {erledigt.includes(`ki-${frage.id}`) && !geprueft && <span className="text-ok text-sm font-black">✔ schon geschafft</span>}
          </div>
        </section>
      </div>
    </div>
  );
}

// ── Wortvorhersage ─────────────────────────────────────────────────────────────────────────────────────────────
function Vorhersage() {
  const melden = useSimMelden();
  const [satz, setSatz] = useState<string[]>(STARTS[0].split(" "));
  const [gewaehlt, setGewaehlt] = useState(0);
  const gemeldet = useRef(false);
  const optionen = naechsteWoerter(satz);
  const fertig = satz[satz.length - 1] === ENDE;

  const nimm = (wort: string) => {
    setSatz(s => [...s, wort]);
    const n = gewaehlt + 1;
    setGewaehlt(n);
    if (n >= 3 && !gemeldet.current) { gemeldet.current = true; melden.erkundet("Wortvorhersage ausprobiert: Das Sprachmodell wählt wahrscheinliche Wörter", "wortvorhersage"); }
  };
  const neu = (start: string) => { setSatz(start.split(" ")); setGewaehlt(0); };
  const anzeige = satz.join(" ").replace(" .", ".");

  return (
    <section className="card p-3 flex flex-col gap-2" aria-label="Wortvorhersage">
      <h3 className="font-black">🎲 So »schreibt« ein Sprachmodell</h3>
      <p className="text-sm">
        Ein Sprachmodell rechnet immer nur aus: <i>Welches Wort kommt nach diesen Wörtern wahrscheinlich als Nächstes?</i> Wähle selbst Wörter oder lass würfeln.
        Beachte: Auch ein falsches Wort kann sehr wahrscheinlich sein, weil es oft in Texten steht.
      </p>
      <div className="flex flex-wrap gap-2 items-center">
        <span className="label">Anfang:</span>
        {STARTS.map(s => <button key={s} className={`chip ${satz.slice(0, 2).join(" ") === s ? "chip-on" : ""}`} onClick={() => neu(s)}>{s} …</button>)}
      </div>
      <p className="text-xl font-black min-h-[2rem]" aria-live="polite">{anzeige}{!fertig && <span className="text-muted"> …</span>}</p>
      {fertig ? (
        <p className="text-sm">Fertig. Ob der Satz stimmt, hat das Modell dabei nie geprüft. <button className="btn-secondary ml-2" onClick={() => neu(STARTS[0])}>↺ Neu</button></p>
      ) : (
        <div className="flex flex-col gap-1.5" role="group" aria-label="Mögliche nächste Wörter">
          {optionen.map(o => (
            <button key={o.wort} onClick={() => nimm(o.wort)} className="flex items-center gap-2 text-left rounded-lg border border-line px-2 py-1 hover:bg-surface-hover">
              <span className="w-28 shrink-0 font-bold">{o.wort === ENDE ? "(Ende)" : o.wort}</span>
              <span className="h-2 flex-1 rounded-full bg-surface-hover overflow-hidden"><span className="block h-full bg-accent" style={{ width: `${Math.round(o.p * 100)}%` }} /></span>
              <span className="w-10 text-right text-xs text-muted">{Math.round(o.p * 100)} %</span>
            </button>
          ))}
          <div><button className="btn-secondary" onClick={() => nimm(ziehe(optionen, Math.random()))}>🎲 Würfeln</button></div>
        </div>
      )}
    </section>
  );
}
