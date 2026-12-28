"use client";
/** pH-Skala von 0 bis 14 in den Farben des Universalindikators, mit Stecknadeln und eingegrenztem Bereich. */
import { css, farbe } from "@/lib/saeuren/indikatoren";
import { zahl } from "@/lib/saeuren/probe";
import type { Alltag } from "@/lib/saeuren/stoffe";
import { LABOR } from "../stil";

const VERLAUF = `linear-gradient(90deg, ${Array.from({ length: 29 }, (_, i) => `${css(farbe("universal", i / 2))} ${(i / 28) * 100}%`).join(", ")})`;
const ort = (ph: number) => `${(ph / 14) * 100}%`;

/** Jede Nadel kommt in die unterste Reihe, in der links genug Platz ist. */
function reihen(pins: Alltag[]) {
  const belegt: number[] = [];
  return [...pins].sort((a, b) => a.pH - b.pH).map(p => {
    let r = belegt.findIndex(x => p.pH - x >= 1.4);
    if (r < 0) r = belegt.length;
    belegt[r] = p.pH;
    return { p, r };
  });
}

export function Skala({ pins = [], bereich, marke }: {
  pins?: Alltag[];
  /** nur dieser Bereich ist noch möglich */
  bereich?: [number, number];
  marke?: { pH: number; text: string };
}) {
  const nadeln = reihen(pins);
  const hoch = nadeln.length ? (Math.max(...nadeln.map(n => n.r)) + 1) * 34 : 0;
  return (
    <div className="rounded-xl p-3" style={{ background: LABOR.wand, color: LABOR.schrift }}>
      <div className="mx-3">
        <div className="relative" style={{ height: hoch }} aria-hidden>
          {nadeln.map(({ p, r }) => (
            <span key={p.id} title={`${p.name}: pH ${zahl(p.pH)}`} className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center"
              style={{ left: ort(p.pH), height: (r + 1) * 34, zIndex: 20 - r }}>
              <span className="grid size-7 shrink-0 place-items-center rounded-full text-base" style={{ background: LABOR.wandHell, border: `2px solid ${css(farbe("universal", p.pH))}`, boxShadow: `0 0 10px ${css(farbe("universal", p.pH), 0.8)}` }}>{p.icon}</span>
              <span className="w-px grow" style={{ background: LABOR.leise }} />
            </span>
          ))}
        </div>
        <div className="relative h-6 overflow-hidden rounded-md" style={{ background: VERLAUF, boxShadow: "0 0 18px rgb(255 255 255 / 0.12)" }}>
          {bereich && <>
            <span className="absolute inset-y-0 left-0 transition-all duration-500" style={{ width: ort(bereich[0]), background: "rgb(8 16 22 / 0.86)" }} />
            <span className="absolute inset-y-0 right-0 transition-all duration-500" style={{ width: ort(14 - bereich[1]), background: "rgb(8 16 22 / 0.86)" }} />
          </>}
        </div>
        <div className="relative h-5 text-xs" aria-hidden>
          {[0, 2, 4, 6, 7, 8, 10, 12, 14].map(n => <span key={n} className="absolute -translate-x-1/2 font-bold" style={{ left: ort(n) }}>{n}</span>)}
        </div>
        {marke && (
          <div className="relative h-9 text-xs">
            <span className="absolute -translate-x-1/2 flex flex-col items-center whitespace-nowrap font-bold" style={{ left: ort(Math.max(1.5, Math.min(12.5, marke.pH))), color: LABOR.akzent }}>
              <span aria-hidden>▲</span>{marke.text}
            </span>
          </div>
        )}
      </div>
      <div className="flex justify-between text-xs font-bold" style={{ color: LABOR.leise }}><span>sauer</span><span>neutral</span><span>basisch</span></div>
      {pins.length > 0 && (
        <ul aria-label="Auf der Skala" className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
          {nadeln.map(({ p }) => <li key={p.id}><span aria-hidden>{p.icon} </span>{p.name} {zahl(p.pH)}</li>)}
        </ul>
      )}
    </div>
  );
}
