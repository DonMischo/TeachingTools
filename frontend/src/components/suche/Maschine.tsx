"use client";
/**
 * Blatt »So arbeitet eine Suchmaschine«: ① Krabbeln (Crawler folgt Links), ② Index (Wort für Wort),
 * ③ Ranking (die Rangfolge selbst verstellen), ④ Weg & Daten (wohin die Anfrage reist und wer daran verdient).
 * Anzeigen sind immer als »Anzeige« markiert.
 *
 * Bewegung ist nur Darstellung: Der Stand (welche Seite besucht ist, welche Reihenfolge gilt) steht sofort
 * im Text; die 3D-Bühne und die Animationen zeigen ihn nur.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { entdecker, fund, krabbeln } from "@/lib/suche/krabbeln";
import { baueIndex, nachschlagen } from "@/lib/suche/index";
import { SEITE, SEITEN, STARTSEITEN, titelVon } from "@/lib/suche/netz";
import { STANDARD_GEWICHTE, punkte, suche, type Treffer } from "@/lib/suche/ranking";
import { indexVon } from "@/lib/suche/maschinen";
import { istFuellwort, stamm, tokens } from "@/lib/suche/wort";
import type { Gewichte, Seite } from "@/lib/suche/typen";
import { useSimMelden } from "@/hooks/useSimStand";
import { Tipp } from "@/components/begleiterin/Tipp";
import type { Zustand } from "./NetzBild";
import KrabbelBuehne from "./KrabbelBuehne";
import Datenweg from "./Datenweg";
import { Hinweise, SuchFeld, Suchlauf, TrefferListe, useUmsortieren } from "./bausteine";

const TEILE = [
  { id: "krabbeln", label: "① Krabbeln" },
  { id: "index", label: "② Index" },
  { id: "ranking", label: "③ Ranking" },
  { id: "weg", label: "④ Weg & Daten" },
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
      {teil === "weg" && <Datenweg />}
    </div>
  );
}

const SCHRITTE = krabbeln(SEITEN, STARTSEITEN);
const ENTDECKER = entdecker(SCHRITTE);
/** Was der Crawler je Seite notiert (Stichwörter). */
const FUNDE = SCHRITTE.map(s => fund(s, SEITE.get(s.id)!, STARTSEITEN.includes(s.id)));
/** Zeit je Seite bei Tempo 1, in Millisekunden. */
const SCHRITT_MS = 1600;
const TEMPI = [1, 2, 4] as const;
const ruhig = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ── ① Krabbeln ─────────────────────────────────────────────────────────────────────────────────────────────────
function Krabbeln() {
  const melden = useSimMelden();
  const [n, setN] = useState(0);
  const [laeuft, setLaeuft] = useState(false);
  const [tempo, setTempo] = useState<(typeof TEMPI)[number]>(1);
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
  // »Alles krabbeln«: Seite für Seite im gewählten Tempo, bis nichts mehr in der Warteschlange steht
  useEffect(() => {
    if (!laeuft) return;
    if (n >= SCHRITTE.length) { setLaeuft(false); return; }
    const t = setTimeout(() => setN(x => x + 1), n === 0 ? 60 : SCHRITT_MS / tempo);
    return () => clearTimeout(t);
  }, [laeuft, n, tempo]);
  const alles = () => { if (ruhig()) setN(SCHRITTE.length); else setLaeuft(true); };

  return (
    <div className="flex flex-col gap-3">
      <p className="card p-3 text-sm">
        Bevor jemand sucht, muss die Suchmaschine das Netz kennen. Ein Programm, der <b>Crawler</b>, startet bei ein paar bekannten Seiten und folgt
        jedem Link zur nächsten Seite. Klick auf »Nächste Seite«: Welche Seiten entdeckt er?
      </p>
      <div className="flex flex-wrap gap-2 items-center">
        <button className="btn-primary" disabled={fertig || laeuft} onClick={() => setN(n + 1)}>▶ Nächste Seite besuchen</button>
        {laeuft
          ? <button className="btn-secondary" onClick={() => setLaeuft(false)}>⏸ Anhalten</button>
          : <button className="btn-secondary" disabled={fertig} onClick={alles}>⏩ Alles krabbeln</button>}
        <button className="btn-secondary" disabled={fertig} onClick={() => { setLaeuft(false); setN(SCHRITTE.length); }}>⏭ Zum Ende</button>
        <button className="btn-secondary" disabled={n === 0} onClick={() => { setLaeuft(false); setN(0); gemeldet.current = false; }}>↺ Von vorn</button>
        <span className="inline-flex items-center gap-1 text-sm" role="group" aria-label="Tempo des Crawlers">
          <span className="text-muted">Tempo</span>
          {TEMPI.map(t => <button key={t} className={`chip ${tempo === t ? "chip-on" : ""}`} aria-pressed={tempo === t} onClick={() => setTempo(t)}>{t}×</button>)}
        </span>
      </div>
      <p className="text-sm text-muted">Besucht: <b className="text-fg">{n}</b> · bekannt, aber noch nicht besucht: <b className="text-fg">{entdeckt.size - n}</b> · unbekannt: <b className="text-fg">{SEITEN.length - entdeckt.size}</b></p>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <KrabbelBuehne zustand={zustand} aktuell={letzter?.id ?? null} von={letzter ? ENTDECKER.get(letzter.id) ?? null : null}
          dauer={ruhig() ? 0 : (SCHRITT_MS / tempo / 1000) * 0.78} worte={n ? FUNDE[n - 1] : []} />
        <div className="card p-3 flex flex-col gap-2 min-h-0 lg:h-[340px]">
          <h3 className="label">📝 Notizen des Crawlers</h3>
          {n === 0 ? <p className="text-sm text-muted">Noch leer. Schick den Crawler los.</p> : (
            <ol className="flex flex-col gap-1.5 overflow-y-auto text-xs max-h-48 lg:max-h-none" aria-live="polite" aria-label="Was der Crawler gefunden hat, neueste Seite zuerst">
              {besucht.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => (
                <li key={s.id} className={i === n - 1 ? "su-schritt" : "opacity-70"}>
                  <b>{i + 1}. {titelVon(s.id)}</b>
                  <span className="flex flex-wrap gap-1 pt-0.5">{FUNDE[i].map(w => <span key={w} className="chip !py-0 !px-1.5">{w}</span>)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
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
  const woerter = useMemo(() => [...index.woerter.entries()].sort((a, b) => a[0].localeCompare(b[0], "de")), [index]);
  // Das Register: je Anfangsbuchstabe ein Blatt. Beim Nachschlagen blättert es zum Wort.
  const [blatt, setBlatt] = useState<string | null>(null);
  const gesucht = tokens(wort)[0] ?? "";
  const buchstaben = useMemo(() => [...new Set(woerter.map(([w]) => w[0].toUpperCase()))], [woerter]);
  const steht = woerter.some(([w]) => w === gesucht);
  const offen = blatt ?? (steht ? gesucht[0].toUpperCase() : buchstaben[0]);
  const kasten = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const zeile = kasten.current?.querySelector<HTMLElement>("[data-gefunden]");
    if (zeile && kasten.current) kasten.current.scrollTop = zeile.offsetTop - 34;
  }, [gesucht, offen, n]);

  const suchen = (w: string) => {
    setWort(w);
    setBlatt(null);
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
          <p key={aktuell.id} className="text-sm leading-relaxed" aria-label="Text der Seite, Wort für Wort">
            {aktuell.text.split(/\s+/).map((w, i) => {
              const rein = w.replace(/[^\p{L}\p{N}]/gu, "");
              if (!rein) return <span key={i}> {w}</span>;
              const weg = istFuellwort(rein);
              return (
                <span key={i}>{" "}
                  <span title={weg ? "Füllwort: kommt nicht in den Index" : `Wortstamm: ${stamm(rein)}`} style={weg ? undefined : { animationDelay: `${i * 45}ms` }}
                    className={weg ? "text-muted line-through" : "su-wort rounded bg-surface-hover px-0.5 font-semibold"}>{w}</span>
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
              <ul key={gesucht} className="text-sm flex flex-col gap-1">
                {funde.map((f, i) => (
                  <li key={f.id} className="su-schritt" style={{ animationDelay: `${250 + i * 60}ms` }}>
                    <b>{titelVon(f.id)}</b>
                    <span className="text-muted"> · {f.anzahl}× im Text{f.imTitel ? " · steht im Titel" : ""}</span>
                  </li>
                ))}
              </ul>
            ) : <Tipp text={wort.trim() ? `»${wort.trim()}« steht in keiner aufgenommenen Seite.` : null}><p className="text-sm text-muted">»{wort.trim()}« steht in keiner aufgenommenen Seite.</p></Tipp>}
        </div>
        <div className="card p-3 flex flex-col gap-2">
          <h3 className="label">📇 Das Register</h3>
          {woerter.length === 0 ? <p className="text-sm text-muted">Noch stehen keine Wörter drin.</p> : (
            <>
              <div className="flex flex-wrap gap-0.5" role="group" aria-label="Anfangsbuchstaben im Register">
                {buchstaben.map(b => (
                  <button key={b} aria-pressed={offen === b} aria-label={`Buchstabe ${b}`} onClick={() => setBlatt(b)}
                    className={`min-w-6 rounded-t-md border border-b-0 px-1 text-xs font-black ${offen === b ? "border-accent bg-accent text-accent-fg" : "border-line text-muted hover:text-fg"}`}>{b}</button>
                ))}
              </div>
              <div ref={kasten} className="relative max-h-56 overflow-y-auto text-xs border-t-2 border-accent -mt-2 pt-1" style={{ perspective: 500 }}>
                <table key={offen} className="su-blatt w-full">
                  <thead className="text-muted text-left"><tr><th className="font-bold">Wortstamm</th><th className="font-bold text-right">Seiten</th></tr></thead>
                  <tbody>
                    {woerter.filter(([w]) => w[0].toUpperCase() === offen).map(([w, l]) => (
                      <tr key={w} data-gefunden={w === gesucht ? "" : undefined} className={`border-t border-line ${w === gesucht ? "su-gefunden font-black" : ""}`}>
                        <td className="px-1">{w === gesucht ? "☞ " : ""}{w}</td><td className="px-1 text-right">{l.length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted">{woerter.length} Wortstämme, nach dem Alphabet geordnet wie im Stichwortverzeichnis eines Buches. Tippe einen Buchstaben an und blättere.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── ③ Ranking ──────────────────────────────────────────────────────────────────────────────────────────────────
const REGLER: { id: keyof Gewichte; name: string; text: string; farbe: string }[] = [
  { id: "titel", name: "Wort im Titel", text: "Steht dein Suchwort schon in der Überschrift?", farbe: "#3b82f6" },
  { id: "text", name: "Wort im Text", text: "Wie oft kommt dein Suchwort auf der Seite vor?", farbe: "#14b8a6" },
  { id: "links", name: "Verlinkung", text: "Wie viele (und wie wichtige) Seiten zeigen auf diese Seite?", farbe: "#a855f7" },
  { id: "frisch", name: "Aktualität", text: "Wie neu ist die Seite?", farbe: "#f59e0b" },
];

/**
 * Das Siegertreppchen: die besten Treffer als Säulen. Jede Säule ist aus vier Farben gestapelt, so hoch,
 * wie die Eigenschaft Punkte bringt (Gewicht × Signal). Beim Verstellen wachsen, schrumpfen und tauschen sie.
 */
function Treppchen({ treffer, anzeige, w }: { treffer: Treffer[]; anzeige?: Treffer; w: Gewichte }) {
  const oben = treffer.slice(0, 6);
  const ref = useUmsortieren<HTMLDivElement>(oben.map(t => t.seite.id).join(","));
  const summe = REGLER.reduce((s, r) => s + w[r.id], 0) || 1;
  const HOCH = 150;
  return (
    <div className="card p-3 overflow-x-auto" aria-label="Siegertreppchen: die besten Treffer als Säulen">
      <div ref={ref} className="flex items-end gap-5 pl-1 pr-4 pt-4 min-w-max">
        {anzeige && (
          <div className="flex w-24 flex-col items-center gap-1 text-center">
            <span className="su-muenze text-2xl" aria-hidden>🪙</span>
            <div className="su-saeule w-full rounded-sm" style={{ height: 26, background: "#eab308", ["--oben" as string]: "#eab308" }} />
            <span className="text-[11px] leading-tight"><b className="text-warn">Anzeige</b><br />Platz gekauft, egal wie viele Punkte</span>
          </div>
        )}
        {oben.map((t, i) => {
          const teile = REGLER.map(r => ({ r, wert: (w[r.id] * t.signale[r.id]) / summe })).filter(x => x.wert > 0.004);
          return (
            <div key={t.seite.id} data-flip={t.seite.id} className="flex w-24 flex-col items-center gap-1 text-center">
              <span className="text-sm font-black">{["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`} <span className="text-xs text-muted">{t.score.toFixed(2)}</span></span>
              <div className="su-saeule flex w-full flex-col-reverse" style={{ height: Math.max(8, t.score * HOCH), animationDelay: `${i * 90}ms`, ["--oben" as string]: teile[teile.length - 1]?.r.farbe ?? "#64748b" }}>
                {teile.map(({ r, wert }) => (
                  <span key={r.id} title={`${r.name}: ${wert.toFixed(2)} Punkte`} style={{ flexGrow: wert * 100, flexBasis: 0, background: r.farbe, transition: "flex-grow .55s" }} />
                ))}
              </div>
              <span className="line-clamp-2 text-[11px] leading-tight" title={t.seite.titel}>{t.seite.titel}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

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
            <span className="font-black"><span className="inline-block size-2.5 rounded-sm mr-1" style={{ background: r.farbe }} aria-hidden />{r.name}: <span className="text-accent">{w[r.id]}</span></span>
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
      <Suchlauf key={gesucht} roh={gesucht} index={indexVon("allgemein")} anzahl={ergebnis.treffer.length + ergebnis.anzeigen.length} />
      {erster && <Treppchen key={gesucht} treffer={ergebnis.treffer} anzeige={ergebnis.anzeigen[0]} w={w} />}
      {erster && <p className="text-sm">🥇 Platz 1: <b>{erster.seite.titel}</b>{gewinnt ? <> – vor allem durch <b>{gewinnt}</b>.</> : "."}</p>}
      <TrefferListe lauf={gesucht} anzeigen={ergebnis.anzeigen} treffer={ergebnis.treffer} balken
        leerText="Keine Treffer. Alle Suchwörter müssen auf der Seite stehen – probiere ein Wort weniger." />
      <p className="text-xs text-muted">
        <b>Anzeige</b> heißt: Eine Firma hat für den Platz bezahlt. Anzeigen stehen oben, egal wie du die Regler stellst, und sie sind immer markiert.
        Die Punktzahl der Treffer: {erster ? `Platz 1 hat ${punkte(erster.signale, w).toFixed(2)} von 1,00.` : "–"}
      </p>
    </div>
  );
}
