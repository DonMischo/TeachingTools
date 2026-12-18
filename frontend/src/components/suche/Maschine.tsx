"use client";
/**
 * Blatt »So arbeitet eine Suchmaschine«: ① Krabbeln (Crawler folgt Links), ② Index (Wort für Wort),
 * ③ Ranking (die Rangfolge selbst verstellen). Anzeigen sind immer als »Anzeige« markiert.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { krabbeln } from "@/lib/suche/krabbeln";
import { baueIndex, nachschlagen } from "@/lib/suche/index";
import { SEITE, SEITEN, STARTSEITEN, titelVon } from "@/lib/suche/netz";
import { STANDARD_GEWICHTE, punkte, suche } from "@/lib/suche/ranking";
import { indexVon } from "@/lib/suche/maschinen";
import { istFuellwort, stamm } from "@/lib/suche/wort";
import type { Gewichte, Seite } from "@/lib/suche/typen";
import { useSimMelden } from "@/hooks/useSimStand";
import { Tipp } from "@/components/begleiterin/Tipp";
import NetzBild, { type Zustand } from "./NetzBild";
import { Hinweise, SuchFeld, TrefferListe } from "./bausteine";

const TEILE = [
  { id: "krabbeln", label: "① Krabbeln" },
  { id: "index", label: "② Index" },
  { id: "ranking", label: "③ Ranking" },
] as const;
type Teil = (typeof TEILE)[number]["id"];

export default function Maschine() {
  const [teil, setTeil] = useState<Teil>("krabbeln");
  return (
    <div className="flex flex-col gap-3">
      <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface" role="tablist" aria-label="Schritte der Suchmaschine">
        {TEILE.map(t => (
          <button key={t.id} role="tab" aria-selected={teil === t.id} onClick={() => setTeil(t.id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-bold ${teil === t.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{t.label}</button>
        ))}
      </div>
      {teil === "krabbeln" && <Krabbeln />}
      {teil === "index" && <IndexTeil />}
      {teil === "ranking" && <Ranking />}
    </div>
  );
}

const SCHRITTE = krabbeln(SEITEN, STARTSEITEN);

// ── ① Krabbeln ─────────────────────────────────────────────────────────────────────────────────────────────────
function Krabbeln() {
  const melden = useSimMelden();
  const [n, setN] = useState(0);
  const besucht = SCHRITTE.slice(0, n);
  const entdeckt = useMemo(() => new Set([...STARTSEITEN, ...besucht.flatMap(s => s.neu)]), [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const ids = new Set(besucht.map(s => s.id));
  const zustand = (id: string): Zustand => ids.has(id) ? "besucht" : entdeckt.has(id) ? "entdeckt" : "unbekannt";
  const fertig = n === SCHRITTE.length;
  const gemeldet = useRef(false);
  useEffect(() => {
    if (fertig && !gemeldet.current) { gemeldet.current = true; melden.erkundet("Crawler hat alle erreichbaren Seiten besucht", "krabbeln"); }
  }, [fertig, melden]);
  const letzter = besucht[besucht.length - 1];
  const nie = SEITEN.filter(s => !SCHRITTE.some(x => x.id === s.id));

  return (
    <div className="flex flex-col gap-3">
      <p className="card p-3 text-sm">
        Bevor jemand sucht, muss die Suchmaschine das Netz kennen. Ein Programm, der <b>Crawler</b>, startet bei ein paar bekannten Seiten und folgt
        jedem Link zur nächsten Seite. Klick auf »Nächste Seite«: Welche Seiten entdeckt er?
      </p>
      <div className="flex flex-wrap gap-2 items-center">
        <button className="btn-primary" disabled={fertig} onClick={() => setN(n + 1)}>▶ Nächste Seite besuchen</button>
        <button className="btn-secondary" disabled={fertig} onClick={() => setN(SCHRITTE.length)}>⏩ Alles krabbeln</button>
        <button className="btn-secondary" disabled={n === 0} onClick={() => { setN(0); gemeldet.current = false; }}>↺ Von vorn</button>
        <span className="text-sm text-muted">Besucht: <b className="text-fg">{n}</b> · bekannt, aber noch nicht besucht: <b className="text-fg">{entdeckt.size - n}</b> · unbekannt: <b className="text-fg">{SEITEN.length - entdeckt.size}</b></span>
      </div>
      <NetzBild zustand={zustand} aktuell={letzter?.id} />
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Zeichenerklärung">
        <li>⚪ gestrichelt: unbekannt</li><li>◯ dick: bekannt, noch nicht besucht</li><li>● gefüllt: besucht</li><li>€: Anzeige</li>
      </ul>
      {letzter && (
        <p className="card p-3 text-sm">
          <b>{titelVon(letzter.id)}</b> besucht.{" "}
          {letzter.neu.length ? <>Neue Links gefunden: {letzter.neu.map(titelVon).join(", ")}.</> : "Keine neuen Links: alle Ziele kennt der Crawler schon."}
        </p>
      )}
      {fertig && (
        <p className="card p-3 text-sm border-accent">
          Fertig: {SCHRITTE.length} von {SEITEN.length} Seiten gefunden. <b>{nie.length} Seiten hat der Crawler nie entdeckt</b> ({nie.map(s => `»${s.titel}«`).join(" und ")}):
          Auf sie zeigt kein einziger Link. Eine Seite, die niemand verlinkt, gibt es für die Suchmaschine nicht.
        </p>
      )}
    </div>
  );
}

// ── ② Index ────────────────────────────────────────────────────────────────────────────────────────────────────
function IndexTeil() {
  const melden = useSimMelden();
  const [n, setN] = useState(0);
  const [wort, setWort] = useState("igel");
  const [nachgesehen, setNachgesehen] = useState(false);
  const aufgenommen = useMemo(() => SCHRITTE.slice(0, n).map(s => SEITE.get(s.id)!), [n]);
  const index = useMemo(() => baueIndex(aufgenommen), [aufgenommen]);
  const aktuell: Seite | undefined = aufgenommen[aufgenommen.length - 1];
  const funde = nachschlagen(index, wort);
  const woerter = useMemo(() => [...index.woerter.entries()].sort((a, b) => a[0].localeCompare(b[0])), [index]);

  const suchen = (w: string) => {
    setWort(w);
    if (!nachgesehen && w.trim() && n > 0) { setNachgesehen(true); melden.erkundet(`Im Index nachgeschlagen: ${w.trim()}`, "index"); }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="card p-3 text-sm">
        Jetzt liest die Suchmaschine jede gefundene Seite <b>Wort für Wort</b> und schreibt in ihr Verzeichnis, den <b>Index</b>: Welches Wort steht auf welcher Seite?
        Wie im Stichwortverzeichnis eines Buches. Füllwörter (der, wie, ist …) lässt sie weg, und aus »Igeln« und »Igels« wird der Wortstamm <i>igel</i>.
      </p>
      <div className="flex flex-wrap gap-2 items-center">
        <button className="btn-primary" disabled={n >= SCHRITTE.length} onClick={() => setN(n + 1)}>▶ Nächste Seite aufnehmen</button>
        <button className="btn-secondary" disabled={n >= SCHRITTE.length} onClick={() => setN(SCHRITTE.length)}>⏩ Alle aufnehmen</button>
        <button className="btn-secondary" disabled={n === 0} onClick={() => setN(0)}>↺ Leeren</button>
        <span className="text-sm text-muted">Im Index: <b className="text-fg">{n}</b> Seiten, <b className="text-fg">{woerter.length}</b> verschiedene Wörter</span>
      </div>

      {aktuell ? (
        <div className="card p-3 flex flex-col gap-2">
          <h3 className="font-black">{aktuell.titel}</h3>
          <p className="text-sm leading-relaxed" aria-label="Text der Seite, Wort für Wort">
            {aktuell.text.split(/\s+/).map((w, i) => {
              const rein = w.replace(/[^\p{L}\p{N}]/gu, "");
              if (!rein) return <span key={i}> {w}</span>;
              const weg = istFuellwort(rein);
              return (
                <span key={i}>{" "}
                  <span title={weg ? "Füllwort: kommt nicht in den Index" : `Wortstamm: ${stamm(rein)}`}
                    className={weg ? "text-muted line-through" : "rounded bg-surface-hover px-0.5 font-semibold"}>{w}</span>
                </span>
              );
            })}
          </p>
          <p className="text-xs text-muted">Durchgestrichen: Füllwörter. Fahre über ein Wort, dann siehst du seinen Wortstamm.</p>
        </div>
      ) : <p className="card p-3 text-sm text-muted">Noch ist der Index leer. Nimm die erste Seite auf.</p>}

      <div className="grid gap-3 md:grid-cols-2">
        <div className="card p-3 flex flex-col gap-2">
          <label className="label" htmlFor="index-wort">Wort nachschlagen</label>
          <input id="index-wort" className="input" value={wort} onChange={e => suchen(e.target.value)} autoComplete="off" />
          {n === 0 ? <p className="text-sm text-muted">Nimm erst Seiten auf.</p>
            : funde.length ? (
              <ul className="text-sm flex flex-col gap-1">
                {funde.map(f => (
                  <li key={f.id}>
                    <b>{titelVon(f.id)}</b>
                    <span className="text-muted"> · {f.anzahl}× im Text{f.imTitel ? " · steht im Titel" : ""}</span>
                  </li>
                ))}
              </ul>
            ) : <Tipp text={wort.trim() ? `»${wort.trim()}« steht in keiner aufgenommenen Seite.` : null}><p className="text-sm text-muted">»{wort.trim()}« steht in keiner aufgenommenen Seite.</p></Tipp>}
        </div>
        <div className="card p-3">
          <h3 className="label">Das Verzeichnis (Auszug)</h3>
          <div className="max-h-64 overflow-y-auto text-xs">
            <table className="w-full">
              <thead className="text-muted text-left"><tr><th className="font-bold">Wortstamm</th><th className="font-bold text-right">Seiten</th></tr></thead>
              <tbody>
                {woerter.slice(0, 80).map(([w, l]) => (
                  <tr key={w} className="border-t border-line"><td>{w}</td><td className="text-right">{l.length}</td></tr>
                ))}
              </tbody>
            </table>
            {woerter.length > 80 && <p className="text-muted pt-1">… und {woerter.length - 80} weitere Wörter</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── ③ Ranking ──────────────────────────────────────────────────────────────────────────────────────────────────
const REGLER: { id: keyof Gewichte; name: string; text: string }[] = [
  { id: "titel", name: "Wort im Titel", text: "Steht dein Suchwort schon in der Überschrift?" },
  { id: "text", name: "Wort im Text", text: "Wie oft kommt dein Suchwort auf der Seite vor?" },
  { id: "links", name: "Verlinkung", text: "Wie viele (und wie wichtige) Seiten zeigen auf diese Seite?" },
  { id: "frisch", name: "Aktualität", text: "Wie neu ist die Seite?" },
];

function Ranking() {
  const melden = useSimMelden();
  const [eingabe, setEingabe] = useState("igel");
  const [gesucht, setGesucht] = useState("igel");
  const [w, setW] = useState<Gewichte>(STANDARD_GEWICHTE);
  const ergebnis = useMemo(() => suche(indexVon("allgemein"), gesucht, { gewichte: w }), [gesucht, w]);
  const erster = ergebnis.treffer[0];
  const gewinnt = erster && (() => {
    const teile = REGLER.map(r => ({ r, wert: w[r.id] * erster.signale[r.id] })).sort((a, b) => b.wert - a.wert);
    return teile[0].wert > 0 ? teile[0].r.name : null;
  })();
  const fertig = () => { melden.erkundet(`Gewichte verstellt: ${REGLER.map(r => `${r.name} ${w[r.id]}`).join(", ")}`, "gewichte"); };

  return (
    <div className="flex flex-col gap-3">
      <p className="card p-3 text-sm">
        Zu fast jeder Suche passen viele Seiten. Welche steht oben? Die Suchmaschine gibt jeder Seite <b>Punkte</b> für vier Eigenschaften und rechnet sie zusammen.
        Wie wichtig jede Eigenschaft ist, entscheidet die Suchmaschine. Hier entscheidest du: Schiebe die Regler und schau, wie sich die Reihenfolge ändert.
      </p>
      <SuchFeld wert={eingabe} setze={setEingabe} abschicken={() => setGesucht(eingabe)} platzhalter="Suchbegriff, zum Beispiel igel, helm oder mond" />
      <div className="card p-3 grid gap-3 sm:grid-cols-2">
        {REGLER.map(r => (
          <label key={r.id} className="flex flex-col gap-0.5 text-sm">
            <span className="font-black">{r.name}: <span className="text-accent">{w[r.id]}</span></span>
            <input type="range" min={0} max={10} step={1} value={w[r.id]} aria-label={r.name}
              onChange={e => setW({ ...w, [r.id]: Number(e.target.value) })}
              onPointerUp={fertig} onKeyUp={fertig} />
            <span className="text-xs text-muted">{r.text}</span>
          </label>
        ))}
        <div className="sm:col-span-2 flex gap-2">
          <button className="btn-secondary" onClick={() => setW(STANDARD_GEWICHTE)}>Zurück zu den Standardwerten</button>
        </div>
      </div>
      <Hinweise liste={ergebnis.hinweise} />
      {erster && <p className="text-sm">🥇 Platz 1: <b>{erster.seite.titel}</b>{gewinnt ? <> – vor allem durch <b>{gewinnt}</b>.</> : "."}</p>}
      <TrefferListe anzeigen={ergebnis.anzeigen} treffer={ergebnis.treffer} balken
        leerText="Keine Treffer. Alle Suchwörter müssen auf der Seite stehen – probiere ein Wort weniger." />
      <p className="text-xs text-muted">
        <b>Anzeige</b> heißt: Eine Firma hat für den Platz bezahlt. Anzeigen stehen oben, egal wie du die Regler stellst, und sie sind immer markiert.
        Die Punktzahl der Treffer: {erster ? `Platz 1 hat ${punkte(erster.signale, w).toFixed(2)} von 1,00.` : "–"}
      </p>
    </div>
  );
}
