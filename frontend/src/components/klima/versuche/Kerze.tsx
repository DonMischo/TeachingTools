"use client";
import { useId, useState } from "react";
import { z } from "@/lib/bausteine/zahlen";
import { useTakt } from "../useTakt";
import { Buehne, Schrift, klemme, ruhig, useWenn, type SzeneProps } from "./teile";

type Gas = "co2" | "n2";

function Flamme({ x, y, h, t, aussen, innen }: { x: number; y: number; h: number; t: number; aussen: string; innen: string }) {
  const w = Math.sin(t * 13) * h * 0.06;
  const form = (hoch: number, b: number) => `M ${x} ${y} C ${x - b} ${y - hoch * 0.15} ${x - b * 0.6} ${y - hoch * 0.55} ${x + w} ${y - hoch} C ${x + b * 0.6} ${y - hoch * 0.55} ${x + b} ${y - hoch * 0.15} ${x} ${y} Z`;
  return (
    <g>
      <path d={form(h, h * 0.36)} fill={aussen} />
      <path d={form(h * 0.55, h * 0.18)} fill={innen} />
    </g>
  );
}

export default function Kerze({ an, onFertig }: SzeneProps) {
  const id = useId();
  const [s, setS] = useState({ co2: 0, n2: 0, t: 0 });
  const [ventil, setVentil] = useState<Gas | null>(null);
  const stroemt = an && ventil !== null && s[ventil] < 1;
  useTakt(dt => setS(a => {
    if (!ventil) return a;
    const d = ruhig() ? 1 : dt / 2.5, anderes: Gas = ventil === "co2" ? "n2" : "co2";
    return { ...a, t: a.t + dt, [ventil]: klemme(a[ventil] + d), [anderes]: klemme(a[anderes] - d) };
  }), stroemt);
  useWenn(an && s.co2 >= 0.95, onFertig);
  const signal = 1 - 0.97 * s.co2;
  return (
    <div className="flex flex-col gap-2">
      <Buehne name={`Kerze, Rohr und Wärmebildkamera, ${z(s.co2 * 100, 0)} Prozent CO₂ im Rohr`} h={256}>
        <defs>
          <radialGradient id={`${id}g`}>
            <stop offset="0" stopColor="#ffb338" stopOpacity={0.7} />
            <stop offset="1" stopColor="#ff7a00" stopOpacity={0} />
          </radialGradient>
        </defs>
        <circle cx={32} cy={52} r={30} fill={`url(#${id}g)`} />
        <rect x={27} y={66} width={10} height={38} rx={2} fill="#f1e6cf" />
        <rect x={16} y={102} width={32} height={6} rx={2} fill="#7b8794" />
        <Flamme x={32} y={66} h={28} t={s.t} aussen="#ff9a1f" innen="#fff1a8" />
        <rect x={58} y={36} width={200} height={40} rx={4} fill="#9fd4ff" opacity={0.12} stroke="#bfe2ff" />
        <path d="M 64 41 H 252" stroke="#fff" strokeWidth={2} opacity={0.35} />
        <path d="M 58 36 V 76 M 258 36 V 76" stroke="#e9f6ff" strokeWidth={3} />
        {(["co2", "n2"] as const).flatMap(g => Array.from({ length: Math.round(s[g] * 36) }, (_, i) => (
          <circle key={g + i} cx={66 + ((i * 71.3 + s.t * 14) % 186)} cy={43 + ((i * 17.9) % 27) + Math.sin(s.t * 3 + i) * 2}
            r={2.6} fill={g === "co2" ? "#c9d4df" : "#6ea8ff"} opacity={0.75} />
        )))}
        <rect x={270} y={34} width={54} height={44} rx={6} fill="#2c333b" stroke="#8b98a6" />
        <circle cx={270} cy={56} r={11} fill="#10151b" stroke="#aab6c2" strokeWidth={3} />
        <circle cx={267} cy={52} r={3} fill="#cfe8ff" opacity={0.7} />
        <Schrift x={300} y={92}>Kamera mit Filter</Schrift>
        {([["co2", 100, "#8d9aa6", "CO₂"], ["n2", 180, "#3f6fc4", "Stickstoff"]] as const).map(([g, x, farbe, name]) => (
          <g key={g}>
            <path d={`M ${x} 98 V 76`} fill="none" stroke={ventil === g && stroemt ? "#ffe27a" : "#6b7885"} strokeWidth={3} />
            <rect x={x - 12} y={96} width={24} height={36} rx={9} fill={farbe} />
            <rect x={x - 7} y={100} width={4} height={26} rx={2} fill="#fff" opacity={0.35} />
            <Schrift x={x} y={143}>{name}</Schrift>
          </g>
        ))}
        <rect x={24} y={162} width={148} height={88} rx={8} fill="#141a22" stroke="#8b98a6" />
        <rect x={188} y={162} width={148} height={88} rx={8} fill="#1b0b33" stroke="#8b98a6" />
        <circle cx={98} cy={224} r={26} fill={`url(#${id}g)`} />
        <rect x={94} y={225} width={8} height={24} fill="#d9cdb4" />
        <Flamme x={98} y={225} h={38} t={s.t} aussen="#ff9a1f" innen="#fff1a8" />
        <rect x={258} y={225} width={8} height={24} fill="#3a1d63" />
        <g opacity={signal}>
          <circle cx={262} cy={208} r={30} fill="#b4236e" opacity={0.45} />
          <Flamme x={262} y={225} h={42} t={s.t} aussen="#ff5a1f" innen="#fff27a" />
        </g>
        <Schrift x={32} y={176} anker="start">Auge</Schrift>
        <Schrift x={196} y={176} anker="start">Wärmebildkamera</Schrift>
      </Buehne>
      <p className="text-sm font-bold">CO₂ im Rohr: {z(s.co2 * 100, 0)} % · Signal an der Kamera: {z(signal * 100, 0)} %</p>
      {an && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{s.co2 < 0.02 && ventil === null ? "Öffne ein Ventil und vergleiche beide Bilder:" : "Ventile:"}</span>
          {([["co2", "CO₂-Ventil"], ["n2", "Stickstoff-Ventil"]] as const).map(([g, name]) => (
            <button key={g} type="button" aria-pressed={ventil === g} className={ventil === g ? "btn-primary" : "btn-secondary"}
              onClick={() => setVentil(ventil === g ? null : g)}>{name} {ventil === g ? "schließen" : "öffnen"}</button>
          ))}
        </div>
      )}
    </div>
  );
}
