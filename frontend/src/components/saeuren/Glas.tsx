/**
 * Gezeichnete Laborgeräte (SVG) für alle Blätter von »Säuren und Basen«. Jede Zeichnung braucht einmal
 * `<GlasDefs />` in ihrem `<svg>`. Maße in SVG-Einheiten, (x, y) ist die obere linke Ecke.
 */
import type { ReactNode } from "react";
import { LABOR } from "./stil";

export function GlasDefs() {
  return (
    <defs>
      <linearGradient id="sb-schein" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#5d7c8e" stopOpacity={0.5} />
        <stop offset="0.1" stopColor="#ffffff" stopOpacity={0.75} />
        <stop offset="0.2" stopColor="#ffffff" stopOpacity={0.12} />
        <stop offset="0.75" stopColor="#ffffff" stopOpacity={0} />
        <stop offset="0.92" stopColor="#ffffff" stopOpacity={0.3} />
        <stop offset="1" stopColor="#5d7c8e" stopOpacity={0.55} />
      </linearGradient>
      <linearGradient id="sb-tiefe" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity={0.22} />
        <stop offset="0.25" stopColor="#000" stopOpacity={0} />
        <stop offset="0.8" stopColor="#000" stopOpacity={0.02} />
        <stop offset="1" stopColor="#000" stopOpacity={0.24} />
      </linearGradient>
      <linearGradient id="sb-platte" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e4edf3" />
      </linearGradient>
      <linearGradient id="sb-tisch" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#3a4f5d" /><stop offset="0.12" stopColor={LABOR.tisch} /><stop offset="1" stopColor={LABOR.tischKante} />
      </linearGradient>
      <linearGradient id="sb-wand" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor={LABOR.wand} /><stop offset="1" stopColor={LABOR.wandHell} />
      </linearGradient>
    </defs>
  );
}

/** Wand, Leuchtplatte und Tisch hinter den Geräten; `tisch` = Höhe der Tischkante. */
export function Labortisch({ b, h, tisch, platte = { x: 20, y: 16 } }: { b: number; h: number; tisch: number; platte?: { x: number; y: number } }) {
  return (
    <g aria-hidden>
      <rect x={-b} width={3 * b} height={h} fill="url(#sb-wand)" />
      <rect x={platte.x - 4} y={platte.y - 4} width={b - 2 * platte.x + 8} height={tisch - platte.y + 8} rx={14} fill="#fff" opacity={0.12} />
      <rect x={platte.x} y={platte.y} width={b - 2 * platte.x} height={tisch - platte.y} rx={10} fill="url(#sb-platte)" stroke={LABOR.leuchteRand} />
      <rect x={-b} y={tisch} width={3 * b} height={h - tisch} fill="url(#sb-tisch)" />
    </g>
  );
}

function Fuellung({ d, farbe, deckt, y, x, b }: { d: string; farbe: string; deckt: number; x: number; y: number; b: number }) {
  return (
    <>
      <path d={d} fill={farbe} opacity={deckt} style={{ transition: "fill 400ms" }} />
      <path d={d} fill="url(#sb-tiefe)" />
      <ellipse cx={x + b / 2} cy={y} rx={b / 2} ry={Math.max(1.5, b * 0.07)} fill={farbe} opacity={Math.min(1, deckt + 0.1)} style={{ transition: "fill 400ms" }} />
      <ellipse cx={x + b / 2} cy={y} rx={b / 2} ry={Math.max(1.5, b * 0.07)} fill="#fff" opacity={0.28} />
    </>
  );
}

type Mass = { x: number; y: number; b: number; h: number; /** 0 … 1 */ fuell: number; farbe: string; /** Deckkraft der Flüssigkeit */ deckt?: number; children?: ReactNode };

export function Reagenzglas({ x, y, b, h, fuell, farbe, deckt = 0.88, children }: Mass) {
  const r = b / 2, innen = h - 3, top = y + 4 + (innen - 4) * (1 - fuell);
  const boden = `V ${y + h - r} A ${r - 1.5} ${r - 1.5} 0 0 1 ${x + 1.5} ${y + h - r} Z`;
  return (
    <g>
      {fuell > 0 && <Fuellung d={`M ${x + 1.5} ${top} H ${x + b - 1.5} ${boden}`} farbe={farbe} deckt={deckt} x={x + 1.5} y={top} b={b - 3} />}
      {children}
      <path d={`M ${x} ${y} V ${y + h - r} A ${r} ${r} 0 0 0 ${x + b} ${y + h - r} V ${y}`} fill="url(#sb-schein)" stroke={LABOR.glas} strokeWidth={1.4} />
      <ellipse cx={x + r} cy={y} rx={r + 1.5} ry={Math.max(2, b * 0.1)} fill="none" stroke={LABOR.glas} strokeWidth={1.8} />
    </g>
  );
}

export function Becherglas({ x, y, b, h, fuell, farbe, deckt = 0.88, children }: Mass) {
  const e = Math.min(8, b * 0.08), top = y + 6 + (h - 10) * (1 - fuell);
  return (
    <g>
      {fuell > 0 && (
        <Fuellung d={`M ${x + 2} ${top} H ${x + b - 2} V ${y + h - 2 - e} Q ${x + b - 2} ${y + h - 2} ${x + b - 2 - e} ${y + h - 2} H ${x + 2 + e} Q ${x + 2} ${y + h - 2} ${x + 2} ${y + h - 2 - e} Z`}
          farbe={farbe} deckt={deckt} x={x + 2} y={top} b={b - 4} />
      )}
      {children}
      <path d={`M ${x - 4} ${y - 3} Q ${x} ${y} ${x} ${y + 6} V ${y + h - e} Q ${x} ${y + h} ${x + e} ${y + h} H ${x + b - e} Q ${x + b} ${y + h} ${x + b} ${y + h - e} V ${y}`}
        fill="url(#sb-schein)" stroke={LABOR.glas} strokeWidth={1.6} />
      <ellipse cx={x + b / 2} cy={y} rx={b / 2} ry={Math.max(2.5, b * 0.055)} fill="none" stroke={LABOR.glas} strokeWidth={1.6} />
      {[0.35, 0.55, 0.75].map(f => <path key={f} d={`M ${x + b * 0.72} ${y + h * f} h ${b * 0.14}`} stroke="#6b8797" strokeOpacity={0.6} strokeWidth={1.2} />)}
    </g>
  );
}

/** Vorratsflasche mit Stopfen und Etikett */
export function Flasche({ x, y, b, h, fuell, farbe, deckt = 0.85, etikett, unten, offen = false }: Omit<Mass, "children"> & { etikett: string; unten?: string; /** ohne Stopfen */ offen?: boolean }) {
  const hals = b * 0.34, schulter = h * 0.3, k = y + h * 0.13, l = x + (b - hals) / 2, r = l + hals;
  const umriss = `M ${l} ${k} V ${y + schulter * 0.62} Q ${x} ${y + schulter * 0.8} ${x} ${y + schulter * 1.3} V ${y + h - 6} Q ${x} ${y + h} ${x + 6} ${y + h} H ${x + b - 6} Q ${x + b} ${y + h} ${x + b} ${y + h - 6} V ${y + schulter * 1.3} Q ${x + b} ${y + schulter * 0.8} ${r} ${y + schulter * 0.62} V ${k}`;
  const top = y + schulter * 1.3 + (h - schulter * 1.3 - 4) * (1 - fuell);
  return (
    <g>
      {fuell > 0 && <Fuellung d={`M ${x + 2} ${top} H ${x + b - 2} V ${y + h - 7} Q ${x + b - 2} ${y + h - 2} ${x + b - 7} ${y + h - 2} H ${x + 7} Q ${x + 2} ${y + h - 2} ${x + 2} ${y + h - 7} Z`} farbe={farbe} deckt={deckt} x={x + 2} y={top} b={b - 4} />}
      <path d={umriss} fill="url(#sb-schein)" stroke={LABOR.glas} strokeWidth={1.6} />
      {offen
        ? <ellipse cx={x + b / 2} cy={k} rx={hals / 2 + 1.5} ry={hals * 0.16} fill="#0d1a22" stroke={LABOR.glas} strokeWidth={1.6} />
        : <path d={`M ${l - 3} ${k} h ${hals + 6} l -2 ${-h * 0.08} h ${-hals - 2} Z`} fill="#c9d8e0" stroke="#7f98a6" />}
      <rect x={x + b * 0.08} y={y + h * 0.52} width={b * 0.84} height={h * 0.32} rx={3} fill="#fffef8" stroke="#c8c2ab" />
      <text x={x + b / 2} y={y + h * (unten ? 0.655 : 0.69)} textAnchor="middle" fontSize={Math.min(h * 0.115, (b * 1.42) / Math.max(4, etikett.length))} fontWeight={800} fill="#1d2b33">{etikett}</text>
      {unten && <text x={x + b / 2} y={y + h * 0.775} textAnchor="middle" fontSize={Math.min(h * 0.09, (b * 1.42) / Math.max(5, unten.length))} fill="#51636e">{unten}</text>}
    </g>
  );
}
