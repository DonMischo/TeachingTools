"use client";
/**
 * Begegnung mit einem Wesen und das Studieren einer Karte.
 * Hilfe: gesuchten Gegenstand abgeben. Rätsel: drei Antworten. Gespräch (heilige Wesen): zuhören, dann zwei Fragen.
 * Duelle kommen mit dem Kartenspiel; bis dahin sagt das Wesen das nur an. Falsche Antworten kosten nichts.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GEGENSTAENDE, KLASSEN, liste, t, type Frage, type Karte, type Sprache, type WesenText } from "@/lib/bestiarium/daten";
import { mischen, type Art } from "@/lib/bestiarium/stand";
import { WesenBild } from "./WesenBild";
import { Effekt } from "./Effekt";
import { WesenKarte } from "./WesenKarte";
import { BuchIcon, buchText } from "./BuchIcon";
import type { Stufe } from "@/lib/bestiarium/stand";
import { Vorlesen } from "./Vorlesen";

const L = {
  weiter: { de: "Weiter", en: "Next" }, schliessen: { de: "Schließen", en: "Close" },
  geben: { de: "Geben", en: "Give" }, suchen: { de: "Ich halte die Augen offen", en: "I'll keep an eye out" },
  falsch: { de: "Nicht ganz. Komm später wieder, dann versuchen wir es noch einmal.", en: "Not quite. Come back later and we'll try again." },
  gewonnen: { de: "Karte gewonnen!", en: "Card won!" },
  duell: { de: "Es fordert dich zum Kartenduell »Drei Orte« heraus. Gewinnst du, bekommst du seine Karte.",
    en: "It challenges you to a “Three Places” card duel. Win, and its card is yours." },
  legende: { de: "Ein legendäres Wesen! Es liegt von Anfang an auf der Hand deines Gegners und zählt an seinem Ort +2.",
    en: "A legendary creature! It starts in your opponent's hand and counts +2 at its place." },
  antreten: { de: "Duell annehmen", en: "Accept the duel" }, spaeter: { de: "Später", en: "Later" },
  keinDeck: { de: "Dafür brauchst du 12 Karten. Lexi hat dir Startkarten gegeben, sieh im Reiter »Deck« nach.", en: "You need 12 cards for that. Check the “Deck” tab." },
  richtig: { de: "Richtig!", en: "Correct!" }, studiert: { de: "Studiert: goldener Rahmen!", en: "Studied: golden frame!" },
  frage: { de: "Frage", en: "Question" },
};
const tx = (x: { de: string; en: string }, s: Sprache) => x[s];

export function Fenster({ children, onSchliessen, titel, breit, frei, tasten }: { children: ReactNode; /** Laufen, E und Enter erreichen die Szene im Fenster (begehbares Verlies), der Hintergrund bleibt aber ein Hintergrund */ tasten?: boolean; onSchliessen(): void; titel: string; /** großes Fenster (Tasche, Karte) */ breit?: boolean; /** Die Welt läuft weiter: Der Hintergrund fängt keine Klicks, und Laufen, E und Enter gehen durch (Karte) */ frei?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const zu = useRef(onSchliessen);
  zu.current = onSchliessen;
  // Esc schließt das oberste Fenster, auch wenn der Fokus noch im Spiel steht (nicht in einem Fenster)
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector(".be-wk-gross")) return;
      const fenster = document.querySelectorAll("[role=dialog][aria-modal]");
      if (fenster[fenster.length - 1] !== ref.current) return;
      e.preventDefault();
      zu.current();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, []);
  return (
    <div ref={ref} className={`fixed inset-0 z-50 flex items-center justify-center p-3 ${frei ? "bg-black/20 pointer-events-none" : "bg-black/50"}`} role="dialog" aria-modal aria-label={titel}
      onKeyDown={e => { if (!["i", "b", "m", "c", "escape", ...(frei || tasten ? ["w", "a", "s", "d", "q", "r", "e", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift", "enter"] : [])].includes(e.key.toLowerCase())) e.stopPropagation(); }}>   {/* eine aufgeklappte Region der Karte schließt zuerst */}
      <div className={`card w-full ${frei ? "pointer-events-auto" : ""} ${breit ? "max-w-5xl max-h-[92vh]" : "max-w-xl max-h-[90vh]"} overflow-y-auto p-4 flex flex-col gap-3`}>{children}</div>
    </div>
  );
}

/** Mehrfachwahl, erste Antwort im Datensatz ist richtig; gemischt bei jedem Öffnen. */
function Auswahl({ frage, sprache, onAntwort }: { frage: Frage; sprache: Sprache; onAntwort(ok: boolean): void }) {
  const { liste: antworten, richtig } = useMemo(() => mischen(liste(frage.antworten, sprache)), [frage, sprache]);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <p className="font-semibold flex-1">{t(frage.frage, sprache)}</p>
        <Vorlesen text={[t(frage.frage, sprache), ...antworten.map((a, i) => `${i + 1}: ${a}.`)]} sprache={sprache} />
      </div>
      {antworten.map((a, i) => (
        <button key={i} type="button" className="btn-secondary text-left" onClick={() => onAntwort(i === richtig)}>{a}</button>
      ))}
    </div>
  );
}

function Sprechblase({ karte, text, sprache, zeile = 0 }: { karte: Karte; text: string; sprache: Sprache; zeile?: number }) {
  return (
    <div className="flex items-end gap-3">
      <div className="shrink-0 rounded-xl bg-surface-hover p-1"><WesenBild karte={karte} groesse={96} zeile={zeile} bewegt /></div>
      <div className="relative rounded-xl border border-line bg-surface px-3 py-2 text-sm leading-snug" lang={sprache}>{text}</div>
      <Vorlesen text={text} sprache={sprache} className="self-start" />
    </div>
  );
}

export function Begegnung({ karte, text, art, tasche, sprache, onGewonnen, onSchliessen, onDuell, staerke, stufe, kopien }: {
  karte: Karte; text: WesenText; art: Art; tasche: string[]; sprache: Sprache;
  /** Ist das Wesen schon im Sammelbuch? (fehlt: noch nicht) und wie viele Kopien über die erste hinaus */
  stufe?: Stufe; kopien?: number;
  /** Duell starten; null = kein spielbares Deck */
  onDuell: (() => void) | null;
  /** Anzeige, wie stark der Duellgegner ist */
  staerke?: ReactNode;
  /** gewonnen; `abgegeben` = Gegenstand, der aus der Tasche geht */
  onGewonnen(abgegeben?: string): void; onSchliessen(): void;
}) {
  const [schritt, setSchritt] = useState(0);
  const [ende, setEnde] = useState<"gewonnen" | "falsch" | null>(null);
  const [satz, setSatz] = useState<string | null>(null);
  const name = t(karte.name, sprache) || karte.id;

  const gewinnen = (danke: string, abgegeben?: string) => { setSatz(danke); setEnde("gewonnen"); onGewonnen(abgegeben); };
  const verlieren = (s?: string) => { setSatz(s ?? null); setEnde("falsch"); };

  let inhalt: ReactNode;
  if (ende === "gewonnen") {
    inhalt = (
      <>
        {satz && <Sprechblase karte={karte} text={satz} sprache={sprache} zeile={2} />}
        <p className="text-center font-bold text-lg">🎉 {tx(L.gewonnen, sprache)}</p>
        <div className="relative flex justify-center"><WesenKarte karte={karte} stufe="getroffen" sprache={sprache} hintergrund={text.hintergrund} gross neu /><Effekt art="stern" groesse={340} /></div>
      </>
    );
  } else if (ende === "falsch") {
    inhalt = <div className="relative"><Sprechblase karte={karte} text={`${satz ? satz + " " : ""}${tx(L.falsch, sprache)}`} sprache={sprache} /><div className="pointer-events-none absolute left-0 top-0 h-full w-20"><Effekt art="rauch" groesse={120} /></div></div>;
  } else if (art === "help" && text.hilfe) {
    const h = text.hilfe;
    const g = GEGENSTAENDE[h.gegenstand];
    const hat = tasche.includes(h.gegenstand);
    inhalt = (
      <>
        <Sprechblase karte={karte} text={`${t(text.gruss, sprache)} ${t(h.bitte, sprache)}`} sprache={sprache} />
        <div className="flex flex-wrap gap-2 justify-end">
          {hat
            ? <button className="btn-primary" onClick={() => gewinnen(t(h.dank, sprache), h.gegenstand)}>{g?.icon} {t(g?.name, sprache)} {tx(L.geben, sprache).toLowerCase()}</button>
            : <span className="text-sm text-muted self-center">{sprache === "de" ? "Gesucht" : "Wanted"}: {g?.icon} {t(g?.name, sprache)}</span>}
          <button className="btn-secondary" onClick={onSchliessen}>{tx(L.suchen, sprache)}</button>
        </div>
      </>
    );
  } else if (art === "riddle" && text.raetsel) {
    const r = text.raetsel;
    inhalt = (
      <>
        <Sprechblase karte={karte} text={t(text.gruss, sprache)} sprache={sprache} />
        <Auswahl frage={r} sprache={sprache} onAntwort={ok => (ok ? gewinnen(t(r.geloest, sprache)) : verlieren(t(r.falsch, sprache)))} />
        {r.herkunft && (
          <p className="text-xs text-muted">📜 {t(r.herkunft, sprache)}
            {r.quelle && <> · <a className="underline" href={r.quelle} target="_blank" rel="noreferrer">{sprache === "de" ? "Quelle" : "source"}</a></>}
          </p>
        )}
      </>
    );
  } else if (art === "talk" && text.gespraech) {
    const g = text.gespraech;
    // Erst stellt sich die Tradition vor, dann erzählt sie, was auf der Wiki-Seite steht: danach kommen die Fragen.
    const w = text.wiki[sprache] ?? text.wiki.en;
    const erzaehlt = [...g.saetze.map(x => t(x, sprache)), ...(w ? [w.origin_and_history, w.stories_and_traits, w.today] : [])];
    const saetze = erzaehlt.length;
    if (schritt < saetze) {
      inhalt = (
        <>
          <Sprechblase karte={karte} text={erzaehlt[schritt]} sprache={sprache} />
          <div className="flex justify-end"><button className="btn-primary" onClick={() => setSchritt(schritt + 1)}>{tx(L.weiter, sprache)}</button></div>
        </>
      );
    } else {
      const q = schritt - saetze;
      inhalt = (
        <>
          <p className="text-sm text-muted">{tx(L.frage, sprache)} {q + 1}/{text.quiz.length}</p>
          <Auswahl key={q} frage={text.quiz[q]} sprache={sprache} onAntwort={ok => {
            if (!ok) return verlieren();
            if (q + 1 < text.quiz.length) setSchritt(schritt + 1);
            else gewinnen(t(g.dank, sprache));
          }} />
        </>
      );
    }
  } else {
    inhalt = (
      <>
        {/* Wer fordert mich heraus? Bild, Name, Klasse und Sterne stehen schon vor dem Duell da */}
        <div className="flex items-center gap-3 rounded-xl border-2 p-2" style={{ borderColor: KLASSEN[karte.klasse].farbe, background: `${KLASSEN[karte.klasse].farbe}14` }}>
          <WesenBild karte={karte} groesse={karte.sprite ? 84 : 64} bewegt />
          <div className="min-w-0">
            <div className="text-lg font-bold leading-tight">{name}</div>
            <div className="text-sm"><span style={{ color: KLASSEN[karte.klasse].farbe }}>{KLASSEN[karte.klasse].icon} {t(KLASSEN[karte.klasse].name, sprache)}</span> · <span style={{ color: "#f59e0b" }}>{"★".repeat(karte.sterne)}</span></div>
          </div>
        </div>
        <Sprechblase karte={karte} text={`${t(text.gruss, sprache)} ${tx(L.duell, sprache)}`} sprache={sprache} zeile={2} />
        {art === "legendary_duel" && <p className="text-sm font-semibold">⚡ {tx(L.legende, sprache)}</p>}
        {staerke && <p>{staerke}</p>}
        {!onDuell && <p className="text-sm text-bad">{tx(L.keinDeck, sprache)}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" onClick={onSchliessen}>{tx(L.spaeter, sprache)}</button>
          <button className="btn-primary" autoFocus disabled={!onDuell} onClick={() => onDuell?.()}>⚔️ {tx(L.antreten, sprache)}</button>
        </div>
      </>
    );
  }

  return (
    <Fenster titel={name} onSchliessen={onSchliessen}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-bold">{ende === "gewonnen" || art === "talk" || art === "duel" || art === "legendary_duel" || stufe === "getroffen" || stufe === "studiert" ? name : sprache === "de" ? "Ein Wesen!" : "A creature!"}</h2>
        {/* Buch-Symbol: schon im Sammelbuch oder noch nicht (nach dem Sieg im Dialog: gesammelt) */}
        {(() => {
          const z: Stufe | undefined = ende === "gewonnen" && !stufe ? "getroffen" : stufe;
          return <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-xs font-semibold" title={buchText(z, sprache, kopien)}
            style={{ color: z === "studiert" ? "#b45309" : z === "getroffen" ? "#15803d" : undefined }}>
            <BuchIcon stufe={z ?? "leer"} groesse={18} /> {buchText(z, sprache, kopien)}
          </span>;
        })()}
      </div>
      {inhalt}
      {ende && (
        <div className="flex justify-end"><button className="btn-primary" autoFocus onClick={onSchliessen}>{tx(L.schliessen, sprache)}</button></div>
      )}
    </Fenster>
  );
}

/** Zwei Fragen zur Wiki-Seite; beide richtig → studiert. */
export function Studieren({ text, sprache, onFertig }: { text: WesenText; sprache: Sprache; onFertig(ok: boolean): void }) {
  const [i, setI] = useState(0);
  const [aus, setAus] = useState<boolean | null>(null);
  if (aus !== null) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className={`font-semibold ${aus ? "text-ok" : "text-bad"}`}>{aus ? `⭐ ${tx(L.studiert, sprache)}` : tx(L.falsch, sprache)}</p>
        {/* Falsch beantwortet: noch einmal von vorn, mit neu gemischten Antworten */}
        {!aus && <button type="button" className="btn-primary" autoFocus onClick={() => { setI(0); setAus(null); }}>🔁 {sprache === "de" ? "Nochmal versuchen" : "Try again"}</button>}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm text-muted">{tx(L.frage, sprache)} {i + 1}/{text.quiz.length}</p>
      <Auswahl key={i} frage={text.quiz[i]} sprache={sprache} onAntwort={ok => {
        if (!ok) { setAus(false); onFertig(false); return; }
        if (i + 1 < text.quiz.length) setI(i + 1);
        else { setAus(true); onFertig(true); }
      }} />
    </div>
  );
}
