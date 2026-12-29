"use client";
/** Koordinatensystem für die Oberstufe: Kurven, Flächen mit Vorzeichen, Punkte; ziehen und tippen erlaubt. */
import { useId, useRef, type ReactNode } from "react";
import { z } from "@/lib/bausteine/zahlen";

export const FARBE = { f: "#2563eb", d: "#e11d48", dd: "#16a34a", F: "#9333ea", plus: "#16a34a", minus: "#ea580c", gelb: "#d97706", blau: "#0891b2", grau: "#64748b" };

export type Fn = (x: number) => number;
export type Achsen = { sx: (x: number) => number; sy: (y: number) => number; W: number; H: number };
export type Kurve = { f: Fn; farbe?: string; gestrichelt?: boolean; breite?: number; von?: number; bis?: number; name?: string };
export type Flaeche = { f: Fn; g?: Fn; a: number; b: number; farbe?: string };
export type Punkt = { x: number; y: number; name?: string; farbe?: string; hohl?: boolean };

const M = { l: 38, r: 16, t: 16, b: 26 };
const teilung = (span: number, platz: number) => {
  const roh = span / platz, p = 10 ** Math.floor(Math.log10(roh));
  return [1, 2, 5, 10].map(k => k * p).find(k => k >= roh * 0.999) ?? 10 * p;
};
const marken = (a: number, b: number, t: number) => { const o: number[] = []; for (let v = Math.ceil(a / t - 1e-9) * t; v <= b + 1e-9; v += t) o.push(Math.round(v * 1e6) / 1e6); return o; };

export function pfad(f: Fn, a: number, b: number, ax: Achsen, y: [number, number], schritte = 240): string {
  const span = y[1] - y[0];
  let s = "", an = false;
  for (let i = 0; i <= schritte; i++) {
    const x = a + ((b - a) * i) / schritte, v = f(x);
    if (!Number.isFinite(v) || v < y[0] - span || v > y[1] + span) { an = false; continue; }
    s += `${an ? "L" : "M"}${ax.sx(x).toFixed(1)} ${ax.sy(v).toFixed(1)}`;
    an = true;
  }
  return s;
}

export default function Plot({ x, y, kurven = [], flaechen = [], punkte = [], label, hoehe = 340, breite = 620, xName = "x", yName = "y", zieh, children, max = "56vh" }: {
  x: [number, number]; y: [number, number]; kurven?: Kurve[]; flaechen?: Flaeche[]; punkte?: Punkt[]; label: string;
  hoehe?: number; breite?: number; xName?: string; yName?: string;
  /** Zeiger gedrückt oder bewegt, in Koordinaten; `neu` = gerade angesetzt */
  zieh?: (x: number, y: number, neu: boolean) => void;
  children?: (a: Achsen) => ReactNode; max?: string;
}) {
  const id = useId(), svg = useRef<SVGSVGElement>(null), unten = useRef(false);
  const W = breite, H = hoehe;
  const sx = (v: number) => M.l + ((v - x[0]) / (x[1] - x[0])) * (W - M.l - M.r);
  const sy = (v: number) => H - M.b - ((v - y[0]) / (y[1] - y[0])) * (H - M.t - M.b);
  const ax = { sx, sy, W, H };
  const y0 = Math.min(H - M.b, Math.max(M.t, sy(0))), x0 = Math.min(W - M.r, Math.max(M.l, sx(0)));
  const melde = (e: React.PointerEvent, neu: boolean) => {
    const r = svg.current?.getBoundingClientRect();
    if (!zieh || !r?.width) return;
    const px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
    const k = (v: number, [a, b]: [number, number]) => Math.min(b, Math.max(a, v));
    zieh(k(x[0] + ((px - M.l) / (W - M.l - M.r)) * (x[1] - x[0]), x), k(y[0] + ((H - M.b - py) / (H - M.t - M.b)) * (y[1] - y[0]), y), neu);
  };
  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" role="img" aria-label={label}
      style={{ maxHeight: max, touchAction: zieh ? "none" : undefined, cursor: zieh ? "crosshair" : undefined }}
      onPointerDown={zieh && (e => { unten.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); melde(e, true); })}
      onPointerMove={zieh && (e => { if (unten.current) melde(e, false); })}
      onPointerUp={zieh && (() => { unten.current = false; })} onPointerCancel={zieh && (() => { unten.current = false; })}>
      <clipPath id={id}><rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} /></clipPath>
      <g style={{ stroke: "var(--border)" }} strokeOpacity={0.6}>
        {marken(x[0], x[1], teilung(x[1] - x[0], W / 48)).map(v => <line key={v} x1={sx(v)} x2={sx(v)} y1={M.t} y2={H - M.b} />)}
        {marken(y[0], y[1], teilung(y[1] - y[0], H / 34)).map(v => <line key={v} y1={sy(v)} y2={sy(v)} x1={M.l} x2={W - M.r} />)}
      </g>
      <g style={{ stroke: "var(--text-muted)", fill: "var(--text-muted)" }} strokeWidth={1.6}>
        <line x1={M.l} x2={W - M.r} y1={y0} y2={y0} /><path d={`M${W - M.r + 8} ${y0}l-9 -4v8z`} stroke="none" />
        <line y1={H - M.b} y2={M.t} x1={x0} x2={x0} /><path d={`M${x0} ${M.t - 8}l-4 9h8z`} stroke="none" />
      </g>
      <g style={{ fill: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }} fontSize={12}>
        {marken(x[0], x[1], teilung(x[1] - x[0], W / 48)).filter(v => v !== 0).map(v => <text key={v} x={sx(v)} y={y0 + 15} textAnchor="middle">{z(v)}</text>)}
        {marken(y[0], y[1], teilung(y[1] - y[0], H / 34)).filter(v => v !== 0).map(v => <text key={v} x={x0 - 6} y={sy(v) + 4} textAnchor="end">{z(v)}</text>)}
        <text x={W - M.r + 4} y={y0 - 8} textAnchor="end" fontWeight={700}>{xName}</text><text x={x0 + 9} y={M.t + 4} fontWeight={700}>{yName}</text>
      </g>
      <g clipPath={`url(#${id})`}>
        {flaechen.map((f, i) => f.b > f.a && (
          <path key={i} fill={f.farbe ?? FARBE.plus} fillOpacity={0.3}
            d={`${pfad(f.f, f.a, f.b, ax, [y[0] - 1e4, y[1] + 1e4], 80)}${pfad(t => (f.g ?? (() => 0))(f.a + f.b - t), f.a, f.b, { ...ax, sx: t => sx(f.a + f.b - t) }, [y[0] - 1e4, y[1] + 1e4], 80).replace("M", "L")}Z`} />
        ))}
        {kurven.map((k, i) => <path key={i} d={pfad(k.f, k.von ?? x[0], k.bis ?? x[1], ax, y)} fill="none" stroke={k.farbe ?? FARBE.f}
          strokeWidth={k.breite ?? 3} strokeDasharray={k.gestrichelt ? "7 5" : undefined} strokeLinecap="round" strokeLinejoin="round" />)}
        {children?.(ax)}
      </g>
      {punkte.map((p, i) => Number.isFinite(p.y) && p.y >= y[0] - 1e-9 && p.y <= y[1] + 1e-9 && (
        <g key={i}>
          <circle cx={sx(p.x)} cy={sy(p.y)} r={6} fill={p.hohl ? "var(--surface)" : p.farbe ?? FARBE.gelb} style={{ stroke: p.hohl ? p.farbe : "var(--surface)" }} strokeWidth={2} />
          {p.name && <Schild x={sx(p.x)} y={sy(p.y) - 12} text={p.name} />}
        </g>
      ))}
    </svg>
  );
}

export function Schild({ x, y, text, farbe, anker = "middle" }: { x: number; y: number; text: string; farbe?: string; anker?: "start" | "middle" | "end" }) {
  return <text x={x} y={y} textAnchor={anker} fontSize={13} fontWeight={800} paintOrder="stroke" strokeWidth={4} style={{ fill: farbe ?? "var(--text)", stroke: "var(--surface)" }}>{text}</text>;
}
