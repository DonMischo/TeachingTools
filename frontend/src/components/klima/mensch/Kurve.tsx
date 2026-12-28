"use client";
/** Ausstoß, CO₂ oder Temperatur über die Jahre. Im Ausstoß-Bild liegt der eine Punkt, den man ziehen kann. */
import { useState } from "react";
import { z } from "@/lib/bausteine/zahlen";
import { AUSSTOSS_JETZT, CO2_MESSUNG, ENDE, JETZT, T_MESSUNG, type Jahr, type Plan } from "@/lib/klima/zukunft";

export type Groesse = "ausstoss" | "co2" | "temperatur";
const B = 360, H = 190, L = 34, R = 8, O = 10, U = 20;

export function Kurve({ groesse, v, plan, jahr, setze, fertig }: {
  groesse: Groesse; v: readonly Jahr[]; plan: Plan; jahr: number;
  setze: (p: Plan) => void; /** Loslassen nach dem Ziehen */ fertig: (p: Plan) => void;
}) {
  const [zieht, setZieht] = useState<Plan | null>(null);
  const ab = groesse === "ausstoss" ? JETZT : 1750;
  const hoch = (w: number[]) => Math.max(...w);
  const [min, max, marken] = groesse === "ausstoss" ? [-10, 90, [0, 20, 40, 60, 80]]
    : groesse === "co2" ? [200, Math.max(700, Math.ceil(hoch(v.map(j => j.co2)) / 100) * 100), [278, 427, 600]]
      : [-0.5, Math.max(4, Math.ceil(hoch(v.map(j => j.temperatur)))), [0, 1, 2, 3, 4]];
  const x = (j: number) => L + ((j - ab) / (ENDE - ab)) * (B - L - R);
  const y = (w: number) => O + (1 - (w - min) / (max - min)) * (H - O - U);
  const linie = (von: number, bis: number) => v.filter(j => j.jahr >= von && j.jahr <= bis).map(j => `${x(j.jahr).toFixed(1)},${y(j[groesse]).toFixed(1)}`).join(" ");
  const ziel = (AUSSTOSS_JETZT * plan.ziel) / 100;
  const messung = groesse === "co2" ? CO2_MESSUNG : groesse === "temperatur" ? T_MESSUNG : [];

  const ort = (e: React.PointerEvent<SVGSVGElement>): Plan | null => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    // Das Bild sitzt mittig, wenn die Höhe begrenzt ist.
    const m = Math.min(r.width / B, r.height / H);
    const px = (e.clientX - r.left - (r.width - B * m) / 2) / m, py = (e.clientY - r.top - (r.height - H * m) / 2) / m;
    const j = ab + ((px - L) / (B - L - R)) * (ENDE - ab), wert = min + (1 - (py - O) / (H - O - U)) * (max - min);
    return { bis: Math.round(Math.min(2150, Math.max(2030, j))), ziel: Math.round(Math.min(200, Math.max(-20, (wert / AUSSTOSS_JETZT) * 100))) };
  };

  return (
    <svg viewBox={`0 0 ${B} ${H}`} className={`w-full max-h-72 rounded-lg border border-line bg-surface text-muted select-none ${groesse === "ausstoss" ? "touch-none" : ""}`}
      role="img" aria-label={groesse === "ausstoss" ? "Ausstoß bis 2200 nach deinem Plan" : groesse === "co2" ? "CO₂ in der Luft von 1750 bis 2200" : "Erwärmung von 1750 bis 2200"}
      onPointerMove={e => { const p = zieht && ort(e); if (p) { setZieht(p); setze(p); } }}
      onPointerUp={() => { if (zieht) fertig(zieht); setZieht(null); }} onPointerCancel={() => setZieht(null)}>
      {marken.map(m => (
        <g key={m}>
          <line x1={L} x2={B - R} y1={y(m)} y2={y(m)} className="stroke-current" opacity={m === 0 ? 0.6 : 0.2} />
          <text x={L - 4} y={y(m) + 3} textAnchor="end" fontSize={10} className="fill-current">{z(m, 0)}</text>
        </g>
      ))}
      {(groesse === "ausstoss" ? [2025, 2050, 2100, 2150, 2200] : [1750, 1850, 1950, 2025, 2100, 2200]).map((j, i) => (
        <text key={j} x={x(j)} y={H - 6} fontSize={10} className="fill-current" textAnchor={i === 0 ? "start" : j === ENDE ? "end" : "middle"}>{j}</text>
      ))}
      {groesse === "temperatur" && <line x1={L} x2={B - R} y1={y(2)} y2={y(2)} stroke="#e0602f" strokeDasharray="2 3" />}
      {groesse !== "ausstoss" && <rect x={x(JETZT)} y={O} width={x(ENDE) - x(JETZT)} height={H - O - U} className="fill-current" opacity={0.07} />}
      {groesse !== "ausstoss" && <polyline points={linie(1750, JETZT)} fill="none" stroke="#3f8fd6" strokeWidth={2.5} />}
      {groesse === "ausstoss"
        ? <polyline points={`${x(JETZT)},${y(AUSSTOSS_JETZT)} ${x(plan.bis)},${y(ziel)} ${x(ENDE)},${y(ziel)}`} fill="none" stroke="#e0602f" strokeWidth={3} strokeDasharray="7 4" />
        : <polyline points={linie(JETZT, ENDE)} fill="none" stroke="#e0602f" strokeWidth={2.5} strokeDasharray="7 4" />}
      {messung.map(([j, w]) => <circle key={j} cx={x(j)} cy={y(w)} r={2.5} fill="#ffffff" stroke="#1b4a73" />)}
      <line x1={x(Math.max(ab, jahr))} x2={x(Math.max(ab, jahr))} y1={O} y2={H - U} className="stroke-current" strokeWidth={1.5} />
      {groesse === "ausstoss" && (
        <g className="cursor-grab" onPointerDown={e => { e.currentTarget.ownerSVGElement?.setPointerCapture?.(e.pointerId); setZieht(plan); }}>
          <circle cx={x(plan.bis)} cy={y(ziel)} r={18} fill="transparent" />
          <circle cx={x(plan.bis)} cy={y(ziel)} r={8} fill="#ffffff" stroke="#e0602f" strokeWidth={3} />
        </g>
      )}
    </svg>
  );
}
