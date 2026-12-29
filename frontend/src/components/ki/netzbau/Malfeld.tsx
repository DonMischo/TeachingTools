"use client";
/**
 * Das Malfeld: 10 × 10 Kästchen, mit Finger, Maus oder Tastatur (Pfeile und
 * Leertaste). Ein Strich malt immer; nur wer ein volles Kästchen antippt, radiert es.
 */
import { memo, useRef, useState } from "react";
import { SEITE } from "@/lib/ki/gesichter";
import type { Bild } from "@/lib/ki/knn";

const flaeche = (bild: Bild) =>
  bild.map((v, i) => (v ? `M${i % SEITE} ${Math.floor(i / SEITE)}h1v1h-1z` : "")).join("");

/** Eine fertige Zeichnung, klein. */
export const Miniatur = memo(function Miniatur({ bild, groesse = 30 }: { bild: Bild; groesse?: number }) {
  return (
    <svg viewBox={`-0.5 -0.5 ${SEITE + 1} ${SEITE + 1}`} width={groesse} height={groesse} aria-hidden className="block">
      <path d={flaeche(bild)} fill="currentColor" />
    </svg>
  );
});

export function Malfeld({ bild, onBild }: { bild: Bild; onBild: (b: Bild) => void }) {
  const strich = useRef<{ x: number; y: number; radiert: boolean; bild: Bild } | null>(null);
  const [zeiger, setZeiger] = useState<number | null>(null);

  const ort = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const im = (v: number) => Math.min(SEITE - 1, Math.max(0, Math.floor(v * SEITE)));
    return { x: im((e.clientX - r.left) / r.width), y: im((e.clientY - r.top) / r.height) };
  };
  /** Vom letzten zum neuen Kästchen ziehen, damit schnelle Striche keine Lücken haben. */
  const ziehe = (x: number, y: number) => {
    const s = strich.current;
    if (!s) return;
    const n = Math.max(1, Math.abs(x - s.x), Math.abs(y - s.y));
    const neu = [...s.bild];
    for (let k = 0; k <= n; k++) {
      neu[Math.round(s.y + ((y - s.y) * k) / n) * SEITE + Math.round(s.x + ((x - s.x) * k) / n)] = 1;
    }
    strich.current = { x, y, radiert: false, bild: neu };
    onBild(neu);
  };

  return (
    <svg
      viewBox={`0 0 ${SEITE} ${SEITE}`} tabIndex={0} role="application"
      aria-label="Malfeld, 10 mal 10 Kästchen. Pfeiltasten bewegen, Leertaste malt oder radiert."
      className="aspect-square w-full max-w-[240px] touch-none cursor-crosshair rounded-xl border border-line bg-page text-accent
        focus-visible:outline-2 focus-visible:outline-accent"
      onPointerDown={e => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const o = ort(e);
        setZeiger(null);
        const voll = !!bild[o.y * SEITE + o.x];
        strich.current = { ...o, radiert: voll, bild };
        if (!voll) ziehe(o.x, o.y);
      }}
      onPointerMove={e => { if (strich.current) { const o = ort(e); if (o.x !== strich.current.x || o.y !== strich.current.y) ziehe(o.x, o.y); } }}
      onPointerUp={() => {
        const s = strich.current;
        strich.current = null;
        if (s?.radiert) onBild(s.bild.map((v, i) => (i === s.y * SEITE + s.x ? 0 : v)));
      }}
      onPointerCancel={() => { strich.current = null; }}
      onBlur={() => setZeiger(null)}
      onKeyDown={e => {
        const i = zeiger ?? 44;
        const x = i % SEITE, y = Math.floor(i / SEITE);
        const weg = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (weg) {
          e.preventDefault();
          setZeiger(Math.min(SEITE - 1, Math.max(0, y + weg[1])) * SEITE + Math.min(SEITE - 1, Math.max(0, x + weg[0])));
        } else if (e.key === " ") {
          e.preventDefault();
          setZeiger(i);
          onBild(bild.map((v, k) => (k === i ? (v ? 0 : 1) : v)));
        }
      }}
    >
      {Array.from({ length: SEITE - 1 }, (_, i) => (
        <path key={i} d={`M${i + 1} 0V${SEITE}M0 ${i + 1}H${SEITE}`} style={{ stroke: "var(--border)" }} strokeWidth={0.03} opacity={0.6} />
      ))}
      <path d={flaeche(bild)} fill="currentColor" />
      {zeiger !== null && (
        <rect x={zeiger % SEITE} y={Math.floor(zeiger / SEITE)} width={1} height={1} fill="none" style={{ stroke: "var(--text)" }} strokeWidth={0.12} />
      )}
    </svg>
  );
}
