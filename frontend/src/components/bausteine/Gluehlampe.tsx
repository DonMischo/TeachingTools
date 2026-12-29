"use client";
/** Eine Glühlampe für Leitfähigkeitsversuche, als Teil eines SVG. (x, y) ist die Mitte des Glaskolbens. */
import { useId } from "react";

export function Gluehlampe({ x, y, glut }: { x: number; y: number; /** Helligkeit 0 … 1 */ glut: number }) {
  const id = useId();
  return (
    <g transform={`translate(${x} ${y})`}>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor="#fff6c9" stopOpacity="1" />
          <stop offset="0.35" stopColor="#ffd45a" stopOpacity="0.65" />
          <stop offset="1" stopColor="#ffb320" stopOpacity="0" />
        </radialGradient>
      </defs>
      {glut > 0 && <circle cy={4} r={24 + 62 * glut} fill={`url(#${id})`} opacity={0.35 + 0.65 * glut} />}
      <circle r={17} fill={glut > 0 ? "#fff0a8" : "#dbe6ec"} fillOpacity={glut > 0 ? 0.45 + 0.55 * glut : 0.6} stroke="#8d9ba5" strokeWidth={1.5} />
      <path d="M -8 12 L -5 -2 L -2 5 L 1 -5 L 4 5 L 7 -2 L 8 12" fill="none" stroke={glut > 0 ? "#e0730a" : "#5b6a74"} strokeWidth={1.6} />
      <rect x={-10} y={14} width={20} height={10} rx={2} fill="#8d9ba5" />
    </g>
  );
}
