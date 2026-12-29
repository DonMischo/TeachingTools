"use client";
/** Ein Ton aus acht Teiltönen, jeder mit eigenem Regler. Links schwingt die Saite, unten steht die Summe. */
import { useEffect, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { FARBEN, midi } from "@/lib/musik/harmonie";
import { dauerton, folge, type Dauerton } from "@/lib/musik/klang";
import { MitVerweisen } from "../Verweis";
import { useToene } from "../useToene";

const F0 = midi(45);
const NAMEN = ["Grundton", "Oktave", "Oktave und Quinte", "zwei Oktaven", "zwei Oktaven und große Terz", "zwei Oktaven und Quinte", "fast eine kleine Septime darüber, 31 Cent tiefer als am Klavier", "drei Oktaven"];
const MISCHUNGEN: [string, number[]][] = [
  ["Nur Grundton", [1, 0, 0, 0, 0, 0, 0, 0]],
  ["Alle gleich laut", [1, 1, 1, 1, 1, 1, 1, 1]],
  ["Nach oben leiser", [1, 0.5, 0.33, 0.25, 0.2, 0.17, 0.14, 0.13]],
  ["Nur ungerade", [1, 0, 0.6, 0, 0.4, 0, 0.3, 0]],
  ["Ohne Grundton", [0, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.3]],
];
const saite = (n: number, a: number) => [1, -1].map(v => "M" + Array.from({ length: 61 }, (_, i) => `${i * 3} ${(16 - v * 13 * a * Math.sin((i / 60) * Math.PI * n)).toFixed(1)}`).join("L")).join("");

export default function Obertoene() {
  const melden = useSimMelden(), { an, spiele } = useToene(), ton = useRef<Dauerton | null>(null);
  const [a, setA] = useState(MISCHUNGEN[2][1]);
  useEffect(() => { ton.current?.mische(a); }, [a]);
  const los = () => {
    if (spiele("summe", () => { ton.current = dauerton([F0], a.map((v, i) => ({ f: i + 1, a: v }))); return () => { ton.current?.stopp(); ton.current = null; }; }))
      melden.erkundet("Obertöne gemischt", "labor");
  };
  const einzeln = (n: number) => spiele(`t${n}`, () => folge([{ hz: [F0 * n], s: 1.4 }], "sinus"), 1.5);
  const roh = Array.from({ length: 401 }, (_, i) => a.reduce((s, v, k) => s + v * Math.sin((i / 200) * 2 * Math.PI * (k + 1)), 0)), max = Math.max(...roh.map(Math.abs)) || 1;

  return (
    <section className="flex flex-col gap-4" aria-label="Obertöne">
      <p className="max-w-prose"><MitVerweisen text="Eine Saite schwingt gleichzeitig als Ganzes, in Hälften, in Dritteln und so weiter. Jede dieser Bewegungen ist ein eigener [[oberton|Teilton]]. Mische sie selbst: So entsteht die [[klangfarbe|Klangfarbe]]." /></p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={los} aria-pressed={an === "summe"} className="btn-primary mr-2 min-h-12 px-5 text-base">{an === "summe" ? "Anhalten" : "Mischung anhören"}</button>
        {MISCHUNGEN.map(([n, w]) => <button key={n} type="button" aria-pressed={a === w} onClick={() => setA(w)} className={`chip min-h-10 ${a === w ? "chip-on" : ""}`}>{n}</button>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <ol className="card flex flex-col p-3">
          {a.map((v, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(5rem,9rem)] items-center gap-3 border-b border-line py-1.5 last:border-0 sm:grid-cols-[minmax(0,1fr)_9rem_minmax(5rem,9rem)]">
              <button type="button" onClick={() => einzeln(i + 1)} className="min-h-11 text-left" title="Allein anhören">
                <span className="block text-sm font-bold underline decoration-accent decoration-2 underline-offset-3">{i + 1}. Teilton, {Math.round(F0 * (i + 1))} Hertz</span><span className="block text-xs text-muted">{NAMEN[i]}</span>
              </button>
              <svg viewBox="0 0 180 32" className="hidden h-8 w-full text-accent sm:block" aria-hidden fill="none" stroke="currentColor"><path d={saite(i + 1, Math.max(0.05, v))} strokeWidth={1.6} opacity={v ? 1 : 0.35} /></svg>
              <input type="range" min={0} max={100} value={Math.round(v * 100)} aria-label={`Lautstärke ${i + 1}. Teilton`} onChange={e => { const n = Number(e.target.value) / 100; setA(b => b.map((w, k) => (k === i ? n : w))); }} className="h-11 w-full accent-(--accent)" />
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-4">
          <div className="card flex flex-col gap-2 p-4">
            <h3 className="font-bold">So sieht die Mischung aus</h3>
            <svg viewBox="0 0 400 120" className="w-full text-accent" aria-hidden><path d={`M${roh.map((v, i) => `${i} ${(60 - (v / max) * 52).toFixed(1)}`).join("L")}`} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round" /></svg>
            <p className="text-sm">Wähle »Ohne Grundton«: Die Tonhöhe bleibt trotzdem gleich. Dein Gehirn ergänzt den fehlenden tiefsten Ton.</p>
          </div>
          <div className="card flex flex-col gap-2 p-4">
            <h3 className="font-bold">Nicht alles schwingt wie eine Saite</h3>
            <div className="flex flex-wrap gap-2">{(["saite", "stab", "bonang"] as const).map(f => (
              <button key={f} type="button" aria-pressed={an === f} onClick={() => { if (spiele(f, () => folge([{ hz: [F0 * 2], s: 2 }], f), 2.1)) melden.erkundet(`Klangfarbe ${FARBEN[f].name}`, "labor"); }} className={`${an === f ? "btn-primary" : "btn-secondary"} min-h-11`}>{FARBEN[f].name}</button>
            ))}</div>
            <p className="text-sm">Bei Metallstäben und Gongs liegen die Teiltöne nicht beim 2-, 3- und 4-Fachen. Darum hört man bei ihnen die Tonhöhe weniger deutlich.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
