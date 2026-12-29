"use client";
/** Tonleitern der Welt als Lineale über einer Oktave. Darunter: Musik, in der Reibung gewollt ist. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { faktor, LEITERN, type Leiter } from "@/lib/musik/harmonie";
import { dauerton, folge } from "@/lib/musik/klang";
import { MitVerweisen } from "../Verweis";
import { useToene } from "../useToene";

const F0 = 262, SCHRITT = 0.45;
const SCHOEN: { id: string; titel: string; text: string; knoepfe: [string, () => () => void][] }[] = [
  { id: "ombak", titel: "Bali: Die Bronze soll wabern",
    text: "Im [[gamelan-bali|Gamelan]] auf Bali sind Metallstäbe paarweise ein wenig verschieden gestimmt. Einer allein klingt für viele dort leblos. Das Wabern heißt ombak, Welle.",
    knoepfe: [["Ein Stab", () => folge([{ hz: [420], s: 2.5 }], "stab")], ["Zwei Stäbe, 7 Hertz auseinander", () => folge([{ hz: [420, 427], s: 2.5 }], "stab")]] },
  { id: "sekunde", titel: "Bulgarien: Sekunden mit Absicht",
    text: "In Dörfern im Westen Bulgariens singt eine Stimme die Melodie, die andere hält sich ganz dicht darunter. Viele von außerhalb finden diesen [[bulgarischer-frauengesang|Gesang]] rau. Sängerinnen aus Bistritsa beschreiben ihn als glatt und schön.",
    knoepfe: [["Zwei Stimmen, große Sekunde", () => { const d = dauerton([392, 392 / faktor(180)], "saite"); return d.stopp; }], ["Eine Stimme", () => { const d = dauerton([392], "saite"); return d.stopp; }]] },
  { id: "terz", titel: "Mittelalter: Die Terz war rau",
    text: "Wer nur mit reinen Quinten stimmt, bekommt eine weite große Terz. Theoretiker im 13. Jahrhundert zählten sie zu den unvollkommenen Konsonanzen. Stücke endeten lieber auf Quinte und Oktave.",
    knoepfe: [["Terz aus Quinten, 408 Cent", () => { const d = dauerton([F0, F0 * (81 / 64)], "saite"); return d.stopp; }], ["Reine Terz, 386 Cent", () => { const d = dauerton([F0, F0 * (5 / 4)], "saite"); return d.stopp; }]] },
];

export default function Stimmungen() {
  const melden = useSimMelden(), { an, spiele } = useToene();
  const [offen, setOffen] = useState(LEITERN[0].id);
  const leiter = (l: Leiter) => {
    setOffen(l.id);
    if (spiele(l.id, () => folge([...l.cent, ...l.cent.slice(0, -1).reverse()].map(c => ({ hz: [F0 * faktor(c)], s: SCHRITT })), l.farbe), SCHRITT * (l.cent.length * 2 - 1) + 0.3)) melden.erkundet(`Leiter: ${l.name}`, "labor");
  };
  const klavier = (l: Leiter) => spiele(`${l.id}-k`, () => folge(l.cent.map(c => ({ hz: [F0 * faktor(Math.round(c / 100) * 100)], s: SCHRITT })), l.farbe), SCHRITT * l.cent.length + 0.3);

  return (
    <section className="flex flex-col gap-5" aria-label="Stimmungen">
      <p className="max-w-prose"><MitVerweisen text="Jede Zeile ist eine Oktave. Die feinen Striche sind die zwölf Tasten am Klavier, die Punkte die Töne der [[tonleiter|Leiter]]. Tippe auf einen Punkt, um nur diesen Ton zu hören." /></p>
      <ul className="card flex flex-col overflow-hidden p-0">
        {LEITERN.map(l => (
          <li key={l.id} className={`grid items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 last:border-0 md:grid-cols-[15rem_minmax(0,1fr)] ${offen === l.id ? "bg-surface-hover" : ""}`}>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => leiter(l)} aria-label={`${l.name} ${an === l.id ? "anhalten" : "anhören"}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-accent-fg">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>{an === l.id ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M7 4.5v15l13-7.5z" />}</svg>
              </button>
              <button type="button" onClick={() => setOffen(l.id)} aria-expanded={offen === l.id} className="min-w-0 text-left"><span className="block font-bold leading-tight">{l.name}</span><span className="block text-xs text-muted">{l.ort}</span></button>
            </div>
            <div className="relative mx-3 h-11">
              <span className="absolute inset-x-0 top-1/2 h-px bg-line" aria-hidden />
              {Array.from({ length: 13 }, (_, i) => <span key={i} aria-hidden className="absolute top-2 h-7 w-px bg-line" style={{ left: `${(i / 12.1) * 100}%` }} />)}
              {l.cent.map((c, i) => <button key={i} type="button" title={`${c} Cent`} aria-label={`${i + 1}. Ton, ${c} Cent`} onClick={() => spiele(`${l.id}${i}`, () => folge([{ hz: [F0 * faktor(c)], s: 1.2 }], l.farbe), 1.3)}
                className="absolute top-0 grid h-11 w-6 -translate-x-1/2 place-items-center" style={{ left: `${(c / 1210) * 100}%` }}><span className={`h-4 w-4 rounded-full ${an === `${l.id}${i}` ? "bg-fg" : "bg-accent"}`} /></button>)}
            </div>
            {offen === l.id && <div className="flex flex-col gap-2 text-sm md:col-span-2">
              <p className="max-w-prose">{l.text}</p>
              <p className="text-muted">Zahlen: {l.genau}.</p>
              {l.id !== "gleich" && <button type="button" onClick={() => klavier(l)} aria-pressed={an === `${l.id}-k`} className="btn-secondary min-h-11 self-start">So klänge sie auf Klaviertasten</button>}
            </div>}
          </li>
        ))}
      </ul>

      <h2 className="text-lg font-black">Rau und trotzdem schön</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {SCHOEN.map(s => (
          <article key={s.id} className="card flex flex-col gap-3 p-4">
            <h3 className="font-bold">{s.titel}</h3>
            <p className="text-sm"><MitVerweisen text={s.text} /></p>
            <div className="mt-auto flex flex-wrap gap-2">{s.knoepfe.map(([n, f], i) => <button key={n} type="button" aria-pressed={an === s.id + i} onClick={() => { if (spiele(s.id + i, f, 4)) melden.erkundet(n, "labor"); }} className={`${an === s.id + i ? "btn-primary" : "btn-secondary"} min-h-11`}>{n}</button>)}</div>
          </article>
        ))}
      </div>
      <p className="max-w-prose text-sm text-muted">Alle Klänge hier sind im Browser gerechnet und keine Aufnahmen. Aufnahmen echter Instrumente findest du in den Einträgen.</p>
    </section>
  );
}
