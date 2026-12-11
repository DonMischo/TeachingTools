"use client";
/**
 * Bögen über Strecken wie beim Größen-Umrechnen: quadratische Kurve mit
 * Pfeilspitze, Beschriftung als Schild im Scheitel. Schilder kommen in eine
 * zweite Ebene, damit kein Bogen ein Schild überdeckt. Alles in Pixeln.
 * Schilder (Schrift mit Halo) erscheinen erst beim Überfahren oder Antippen,
 * außer der Bogen ist `immer` beschriftet oder `alle` ist an.
 */
import { useState } from "react";
import type { P } from "@/lib/aehnlichkeit";

export type BogenDaten = {
  key: string; p: P; q: P;
  /** Einheitsvektor, in den sich der Bogen wölbt */
  n: P;
  /** Höhe des Kontrollpunkts; der Scheitel liegt halb so hoch */
  h: number;
  farbe: string; text: string;
  /** Schild immer zeigen, nicht erst beim Überfahren */
  immer?: boolean;
};

/** alle = alle Schilder zeigen (Schalter »Längen zeigen«, im Üben immer) */
/** luecke = Abstand der Bogenenden von den Punkten (Pixel), damit die Spitze nicht unter einem Punkt verschwindet */
export function Boegen({ boegen, id, alle = false, luecke = 3 }: { boegen: BogenDaten[]; id: string; alle?: boolean; luecke?: number }) {
  const [offen, setOffen] = useState<string | null>(null);
  const farben = [...new Set(boegen.map(b => b.farbe))];
  const marker = (f: string) => `${id}-${farben.indexOf(f)}`;
  const teile = boegen.map(b => {
    const l = Math.hypot(b.q.x - b.p.x, b.q.y - b.p.y) || 1;
    const e = { x: (b.q.x - b.p.x) / l, y: (b.q.y - b.p.y) / l };
    const x1 = b.p.x + e.x * luecke, y1 = b.p.y + e.y * luecke, x2 = b.q.x - e.x * luecke, y2 = b.q.y - e.y * luecke;
    const mx = (b.p.x + b.q.x) / 2, my = (b.p.y + b.q.y) / 2;
    return { b, d: `M ${x1} ${y1} Q ${mx + b.n.x * b.h} ${my + b.n.y * b.h} ${x2} ${y2}`, sx: mx + (b.n.x * b.h) / 2, sy: my + (b.n.y * b.h) / 2 };
  });
  return (
    <g>
      <defs>
        {farben.map(f => (
          // schlanke Pfeilspitze mit eingezogenem Rücken, feste Größe in Pixeln (nicht mit der Strichstärke skaliert)
          <marker key={f} id={marker(f)} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
            <path d="M 0 1.5 L 10 5 L 0 8.5 L 2.5 5 z" fill={f} />
          </marker>
        ))}
      </defs>
      {teile.map(({ b, d }) => (
        <g key={b.key}>
          <path d={d} fill="none" stroke={b.farbe} strokeWidth={offen === b.key ? 2.8 : 1.8} markerEnd={`url(#${marker(b.farbe)})`} />
          {/* breiter unsichtbarer Strich zum Treffen mit Maus oder Finger */}
          <path d={d} fill="none" stroke="transparent" strokeWidth={16} style={{ pointerEvents: "stroke", cursor: "help" }}
            onPointerEnter={e => { if (e.pointerType === "mouse") setOffen(b.key); }} onPointerLeave={e => { if (e.pointerType === "mouse") setOffen(o => (o === b.key ? null : o)); }}
            onPointerUp={e => { if (e.pointerType !== "mouse") setOffen(o => (o === b.key ? null : b.key)); }} />
        </g>
      ))}
      {teile.filter(({ b }) => alle || b.immer || offen === b.key).map(({ b, sx, sy }) => (
        <g key={b.key + "-s"} style={{ pointerEvents: "none" }}>
          {/* Halo statt Kasten: Schrift mit breitem Rand in Hintergrundfarbe, die Strahlen bleiben sichtbar */}
          <text x={sx} y={sy} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700} fill={b.farbe}
            stroke="var(--color-surface)" strokeWidth={2.5} strokeLinejoin="round" paintOrder="stroke">{b.text}</text>
        </g>
      ))}
    </g>
  );
}

/** Einheitsnormale von p→q, so gedreht, dass sie von »weg« fortzeigt */
export function normaleWeg(p: P, q: P, weg: P): P {
  const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  const n = { x: -(q.y - p.y) / l, y: (q.x - p.x) / l };
  const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  return n.x * (m.x - weg.x) + n.y * (m.y - weg.y) < 0 ? { x: -n.x, y: -n.y } : n;
}
