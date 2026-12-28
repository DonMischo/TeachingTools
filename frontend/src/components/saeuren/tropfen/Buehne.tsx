"use client";
/** Der Titrierstand als Zeichenfläche mit Hahn, Knöpfen und Rührer. Den Hahn kann man auch im Bild drehen. */
import { useRef, useState } from "react";
import { BUERETTE, TROPFEN } from "@/lib/saeuren/titration";
import { flaeche, useTakt } from "../useTakt";
import type { Stand } from "./useStand";
import { HAHN, zeichneStand, zuBild } from "./zeichne";

export const mlText = (ml: number, stellen = 2) => `${ml.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen })} mL`;

export function Buehne({ stand, onNeu, children }: { stand: Stand; onNeu: () => void; children?: React.ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [zieht, setZieht] = useState<{ x: number; hahn: number } | null>(null);
  const [amHahn, setAmHahn] = useState(false);
  useTakt(dt => {
    stand.schritt(dt);
    const f = flaeche(ref.current);
    if (f) zeichneStand(f.g, f.b, f.h, stand.bild());
  });
  const ort = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return zuBild(r.width, r.height, e.clientX - r.left, e.clientY - r.top);
  };
  const nah = ([x, y]: [number, number]) => Math.abs(x - HAHN.x) < 34 && Math.abs(y - HAHN.y) < 26;
  const leer = stand.ml >= BUERETTE;
  return (
    <section aria-label="Titrierstand" className="card overflow-hidden flex flex-col">
      <div className="relative">
        <canvas ref={ref} role="img" aria-label="Bürette über einem Kolben auf dem Magnetrührer"
          className={`block w-full h-[56dvh] min-h-90 max-h-150 ${amHahn ? "cursor-grab touch-none" : "touch-pan-y"}`}
          onPointerDown={e => {
            const p = ort(e);
            if (!nah(p)) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setZieht({ x: p[0], hahn: stand.hahn });
          }}
          onPointerMove={e => {
            const p = ort(e);
            if (zieht) stand.setHahn(zieht.hahn + (p[0] - zieht.x) / 60);
            else if (nah(p) !== amHahn) setAmHahn(!amHahn);
          }}
          onPointerUp={() => setZieht(null)} onPointerCancel={() => setZieht(null)} />
        <p className="absolute left-3 top-3 rounded-lg px-2.5 py-1.5 text-sm font-bold" style={{ background: "rgb(10 20 28 / 0.82)", color: "#eaf3f8" }}>
          <span className="block text-xs font-normal" style={{ color: "#a9c0ce" }}>zugegeben</span>
          <span className="tabular-nums">{mlText(stand.ml)}</span>
        </p>
        {children}
      </div>
      <div className="p-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary" onClick={() => stand.gib(TROPFEN)} disabled={leer}>💧 1 Tropfen</button>
          <button type="button" className="btn-secondary" onClick={() => stand.gib(1)} disabled={leer}>+ 1 mL</button>
          <button type="button" className="btn-secondary" onClick={() => stand.gib(5)} disabled={leer}>+ 5 mL</button>
          <button type="button" className={`chip ${stand.ruehrt ? "chip-on" : ""}`} aria-pressed={stand.ruehrt} onClick={() => stand.setRuehrt(!stand.ruehrt)}>🌀 Rührer</button>
          <button type="button" className="btn-secondary ml-auto" onClick={onNeu}>↺ Neu füllen</button>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="font-bold whitespace-nowrap">Hahn</span>
          <input type="range" min={0} max={100} value={Math.round(stand.hahn * 100)} onChange={e => stand.setHahn(Number(e.target.value) / 100)}
            className="accent-accent flex-1 min-w-0" data-lexi="hahn" disabled={leer} />
          <span className="text-muted w-20 text-right">{stand.hahn === 0 ? "zu" : stand.hahn < 0.6 ? "tropft" : "läuft"}</span>
        </label>
        {leer && <p className="text-sm text-muted">Die Bürette ist leer. Fülle neu, um weiterzumachen.</p>}
      </div>
    </section>
  );
}
