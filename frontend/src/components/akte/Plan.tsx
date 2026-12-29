"use client";
/** Der Hof von oben, flach gezeichnet: Ersatz ohne 3D und zum Umschalten. Dieselbe Choreografie wie der 3D-Hof. */
import { useEffect, useRef } from "react";
import { DICHTE, maleBoden } from "@/lib/akte/boden";
import type { Choreo, Hof } from "@/lib/akte/choreo";
import { GOLD, KOPF_FARBE, KORALLE, PAPIER, SHIRT_FARBE, TINTE, UMFRAGE_FARBE } from "@/lib/akte/farben";
import type { Person } from "@/lib/akte/hof";

export function Plan({ choreo, leute, hof, gewaehlt, ich, falsch, onWaehle, onZeig }: {
  choreo: Choreo; leute: Person[]; hof: Hof; gewaehlt: number | null; ich: number | null; falsch: readonly number[]; onWaehle: (id: number | null) => void; onZeig: (id: number | null) => void;
}) {
  const boden = useRef<HTMLCanvasElement>(null), nach = new Map(leute.map(p => [p.id, p]));
  useEffect(() => { const c = boden.current; if (!c) return; c.width = hof.b * DICHTE; c.height = hof.t * DICHTE; const g = c.getContext("2d"); if (g) maleBoden(g, choreo, hof); }, [choreo, hof]);
  const viele = leute.length > 120;
  return (
    <div className="absolute inset-0 grid place-items-center" style={{ background: PAPIER }}>
      <div className="relative h-full max-w-full" style={{ aspectRatio: `${hof.b} / ${hof.t}` }}>
        <canvas ref={boden} aria-hidden className="absolute inset-0 h-full w-full" />
        <svg viewBox={`${-hof.b / 2} ${-hof.t / 2} ${hof.b} ${hof.t}`} className="absolute inset-0 h-full w-full" aria-hidden data-testid="plan">
          {choreo.saeulen.map((s, i) => Array.from({ length: Math.min(40, s.n) }, (_, k) => <rect key={`${i}-${k}`} x={s.x - .5} y={s.z - k * .11} width={1} height={.13} style={{ fill: k % 2 ? GOLD : "#fffaf0", stroke: TINTE, strokeWidth: .02 }} />))}
          {choreo.plaetze.map(p => {
            const w = nach.get(p.id); if (!w) return null; const r = viele ? .3 : .3 + (w.groesse - 130) * .0024, f = w.blank ? (p.id === ich ? KORALLE : UMFRAGE_FARBE) : SHIRT_FARBE[w.shirt], kopf = KOPF_FARBE[w.kopf];
            return (
              <g key={p.id} style={{ transform: `translate(${p.x}px, ${p.z}px)`, transition: "transform .9s cubic-bezier(.3,.8,.3,1)", cursor: "pointer" }} onClick={() => onWaehle(p.id)} onMouseEnter={() => onZeig(p.id)} onMouseLeave={() => onZeig(null)}>
                {(p.id === gewaehlt || p.id === ich || falsch.includes(p.id)) && <circle r={r + .28} style={{ fill: "none", stroke: KORALLE, strokeWidth: .12, strokeDasharray: falsch.includes(p.id) ? ".2 .15" : undefined }} />}
                <circle r={r} style={{ fill: p.drin ? f : "transparent", stroke: TINTE, strokeWidth: .06, opacity: p.drin ? 1 : .45 }} />
                {!w.blank && <circle r={r * .55} style={{ fill: p.drin ? kopf ?? "#f3bd92" : "transparent", stroke: TINTE, strokeWidth: .05, opacity: p.drin ? 1 : .45 }} />}
                {p.stapel > 0 && <><rect x={r * .4} y={-r - .5} width={.7} height={.62} style={{ fill: "#fffaf0", stroke: TINTE, strokeWidth: .05 }} /><text x={r * .4 + .35} y={-r - .03} textAnchor="middle" style={{ fill: TINTE, fontSize: ".55px", fontWeight: 900 }}>{p.stapel}</text></>}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
