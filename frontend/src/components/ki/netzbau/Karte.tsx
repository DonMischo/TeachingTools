"use client";
/** Das Entscheidungsbild der Punkte-Aufgabe: was das Netz an jeder Stelle sagt. */
import { useEffect, useRef } from "react";
import { vorwaerts, type Fall, type Netz } from "@/lib/ki/netzbau";

const MASS = 240;
const px = (v: number) => ((v + 1) / 2) * MASS;

export function Karte({ netz, karte, punkte, probe, onProbe }: {
  netz: Netz;
  /** Anteil der Antwort »außen« je Rasterpunkt. */
  karte: { kante: number; werte: Float64Array };
  punkte: readonly Fall[];
  probe: readonly number[];
  onProbe: (p: number[]) => void;
}) {
  const flaeche = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = flaeche.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const s = getComputedStyle(c);
    const [eins, null_] = [s.getPropertyValue("--accent").trim() || "#ffeb3b", s.getPropertyValue("--info").trim() || "#64b5f6"];
    ctx.clearRect(0, 0, karte.kante, karte.kante);
    karte.werte.forEach((v, i) => {
      ctx.globalAlpha = 0.08 + Math.abs(v - 0.5) * 0.95;
      ctx.fillStyle = v >= 0.5 ? eins : null_;
      ctx.fillRect(i % karte.kante, Math.floor(i / karte.kante), 1, 1);
    });
    ctx.globalAlpha = 1;
  }, [karte]);
  const setze = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const im = (v: number) => Math.min(1, Math.max(-1, v * 2 - 1));
    onProbe([im((e.clientX - r.left) / r.width), -im((e.clientY - r.top) / r.height)]);
  };
  return (
    <div
      className="relative aspect-square w-full max-w-[240px] touch-none cursor-crosshair overflow-hidden rounded-xl border border-line bg-page"
      onPointerDown={setze} onPointerMove={e => { if (e.buttons === 1) setze(e); }}
    >
      <canvas ref={flaeche} width={karte.kante} height={karte.kante} className="absolute inset-0 h-full w-full" aria-hidden />
      <svg viewBox={`0 0 ${MASS} ${MASS}`} className="absolute inset-0 h-full w-full" role="img" aria-label={`Entscheidungsbild mit ${punkte.length} Übungspunkten`}>
        {punkte.map((p, i) => {
          const x = px(p.ein[0]);
          const y = px(-p.ein[1]);
          const stimmt = vorwaerts(netz, p.ein).antwort === p.ziel;
          const stil = { fill: stimmt ? "var(--text)" : "var(--bg)", stroke: stimmt ? "var(--bg)" : "var(--red)" };
          return p.ziel
            ? <rect key={i} x={x - 3.6} y={y - 3.6} width={7.2} height={7.2} rx={1} style={stil} strokeWidth={stimmt ? 1 : 2.4} />
            : <circle key={i} cx={x} cy={y} r={4} style={stil} strokeWidth={stimmt ? 1 : 2.4} />;
        })}
        <circle cx={px(probe[0])} cy={px(-probe[1])} r={10} fill="none" style={{ stroke: "var(--bg)" }} strokeWidth={5} />
        <circle cx={px(probe[0])} cy={px(-probe[1])} r={10} fill="none" style={{ stroke: "var(--text)" }} strokeWidth={2} strokeDasharray="4 3" />
      </svg>
    </div>
  );
}
