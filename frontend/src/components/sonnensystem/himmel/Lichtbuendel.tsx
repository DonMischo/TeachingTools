"use client";
/** »Dasselbe Licht, mehr Boden«: ein 1 m² dickes Bündel trifft schräg und senkrecht auf. */
import { useId } from "react";
import { flaechenfaktor } from "@/lib/sonnensystem/jahreszeiten";

const GRAD = Math.PI / 180;
/** Ein Meter in der Zeichnung; der Boden liegt bei y = 0. */
const M = 30;
const AB = 180;

export function Lichtbuendel({ hoehe }: { hoehe: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const faktor = flaechenfaktor(hoehe);
  const scheint = hoehe > 0;
  const lang = Math.min(8, faktor) * M;
  const c = Math.cos(hoehe * GRAD), s = Math.sin(hoehe * GRAD);
  // Bei flacher Sonne wäre das Bündel endlos: nach 160 Einheiten hört es auf.
  const weg = Math.min(150 / s, 160);
  const zahl = faktor.toLocaleString("de-DE", { maximumFractionDigits: 1 });
  const lampe = (winkel: number, x: number, y: number) => (
    <g transform={`translate(${x} ${y}) rotate(${winkel})`}>
      <path d={`M-18 ${-M / 2 + 5}H-6L0 ${-M / 2 - 2}V${M / 2 + 2}L-6 ${M / 2 - 5}H-18Z`} fill="#64748b" />
      <rect x={-2} y={-M / 2} width={3} height={M} fill="#fef08a" />
    </g>
  );

  return (
    <figure className="m-0 min-w-0">
      <svg viewBox="0 -175 520 215" className="w-full max-w-xl mx-auto" role="img" aria-label="Lichtbündel auf dem Boden, schräg und senkrecht">
        <defs>
          <linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fde047" stopOpacity={0.55} />
            <stop offset="1" stopColor="#fbbf24" stopOpacity={0.2} />
          </linearGradient>
        </defs>
        <rect x={0} y={0} width={520} height={28} fill="#3f2d1d" />
        {Array.from({ length: 18 }, (_, i) => (
          <rect key={i} x={i * M} y={0} width={M - 1.5} height={7} rx={1} fill="#166534" />
        ))}
        {scheint ? (
          <>
            <path d={`M${AB} 0L${AB - weg * c} ${-weg * s}L${AB + lang - weg * c} ${-weg * s}L${AB + lang} 0Z`} fill={`url(#b${id})`} />
            {/* Je flacher, desto blasser der Fleck: weniger Energie je Quadratmeter. */}
            <rect x={AB} y={-1} width={lang} height={9} rx={3} fill="#fbbf24" opacity={0.2 + 0.8 * s} />
            {lampe(hoehe, AB + lang / 2 - weg * c, -weg * s)}
            <text x={AB + lang / 2} y={24} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fde68a">schräg: {zahl} m²</text>
          </>
        ) : <text x={AB} y={-70} textAnchor="middle" fontSize={40}>🌙</text>}
        <rect x={450} y={-130} width={M} height={130} fill={`url(#b${id})`} />
        <rect x={450} y={-1} width={M} height={9} rx={3} fill="#fbbf24" />
        {lampe(90, 465, -130)}
        <text x={465} y={24} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fde68a">steil: 1 m²</text>
      </svg>
      <p className="text-xs text-slate-300 text-center">
        {scheint ? <>Bei {Math.round(hoehe)}° Sonnenhöhe: <b className="text-slate-100">1 m² Licht verteilt sich auf {zahl} m² Boden.</b></>
          : "Die Sonne kommt nicht über den Horizont."}
      </p>
    </figure>
  );
}
