"use client";
import { useState } from "react";
import { z } from "@/lib/bausteine/zahlen";
import { mehrMl, steighoeheCm } from "@/lib/klima/versuche";
import { Buehne, Kurve, Schrift, Thermometer, useZeit, type SzeneProps } from "./teile";

const DAUER = 8;
const NULL_Y = 88, PX_CM = 4.6;

export default function Dehnung({ an, onFertig }: SzeneProps) {
  const [regler, setRegler] = useState<number | null>(null);
  const { t, ende } = useZeit(DAUER, an, onFertig);
  const grad = regler ?? 20 + (20 * t) / DAUER;
  const cm = steighoeheCm(grad), oben = NULL_Y - cm * PX_CM;
  return (
    <div className="flex flex-col gap-2">
      <Buehne name={`Kolben mit Steigrohr, ${z(grad, 0)} °C, ${z(cm, 1)} cm gestiegen`} h={232} tisch={196}>
        <ellipse cx={120} cy={197} rx={70} ry={6} fill="#000" opacity={0.35} />
        <rect x={66} y={184} width={108} height={14} rx={4} fill="#49525c" stroke="#8b98a6" />
        <rect x={76} y={182} width={88} height={4} rx={2} fill={an ? "#ff6a2a" : "#6b7885"} />
        <path d="M 108 108 V 122 Q 74 134 74 158 Q 74 182 100 182 H 140 Q 166 182 166 158 Q 166 134 132 122 V 108 Z" fill="#e0457a" opacity={0.75} stroke="#cfe6f5" strokeWidth={2.5} />
        <path d="M 86 148 Q 80 162 90 174" fill="none" stroke="#fff" strokeWidth={4} opacity={0.35} />
        <rect x={104} y={100} width={32} height={12} rx={3} fill="#8a5a3c" />
        <rect x={117} y={8} width={6} height={104} fill="#fff" opacity={0.12} />
        <rect x={118} y={oben} width={4} height={112 - oben} fill="#ff5c92" />
        <ellipse cx={120} cy={oben} rx={2} ry={1.2} fill="#ffd0df" />
        <path d="M 117 8 V 100 M 123 8 V 100" stroke="#cfe6f5" strokeWidth={1.2} />
        {[0, 5, 10, 15].map(c => (
          <g key={c}>
            <path d={`M 125 ${NULL_Y - c * PX_CM} h 9`} stroke="#ffd23f" />
            <Schrift x={137} y={NULL_Y - c * PX_CM + 3} anker="start" groesse={8}>{c} cm</Schrift>
          </g>
        ))}
        <Thermometer x={50} y={104} h={70} warm={(grad - 10) / 40} />
        <Schrift x={50} y={96} groesse={12}>{z(grad, 0)} °C</Schrift>
        <Kurve x={216} y={40} b={132} h={98} titel="Höhe im Rohr / Temperatur"
          linien={[{ farbe: "#ff8fb4", punkte: Array.from({ length: 21 }, (_, i): [number, number] => {
            const g = 20 + ((grad - 20) * i) / 20;
            return [(g - 20) / 20, steighoeheCm(g) / 16];
          }) }]} />
        <Schrift x={120} y={216} groesse={13}>gestiegen: {z(cm, 1)} cm</Schrift>
        <Schrift x={282} y={216} groesse={13}>mehr Volumen: {z(mehrMl(grad), 1)} ml</Schrift>
      </Buehne>
      {ende && (
        <label className="flex flex-wrap items-center gap-2 text-sm font-bold">
          Temperatur selbst einstellen
          <input type="range" min={20} max={40} step={1} value={grad} onChange={e => setRegler(Number(e.target.value))} className="min-w-0 flex-1" />
          <span>{z(grad, 0)} °C</span>
        </label>
      )}
    </div>
  );
}
