"use client";
import { useState } from "react";
import { z } from "@/lib/bausteine/zahlen";
import { KARO, ORTE, kaestchen, leistungAnteil } from "@/lib/klima/versuche";
import { Buehne, Kurve, Schrift, useZeit, type SzeneProps } from "./teile";

const DAUER = 6;
const BODEN = 110, BREITE = 30, ABSTAND = 70;

export default function Schraeg({ an, onFertig }: SzeneProps) {
  const [regler, setRegler] = useState<number | null>(null);
  const { t, ende } = useZeit(DAUER, an, onFertig);
  // Vorführung: eine Sekunde senkrecht, dann bis 30° kippen
  const winkel = regler ?? Math.round(90 - 60 * Math.max(0, (t - 1) / (DAUER - 1)));
  const sin = leistungAnteil(winkel), cos = Math.cos((winkel * Math.PI) / 180);
  const halb = BREITE / 2 / sin;
  const vorn = (seite: number) => `${180 - ABSTAND * cos + seite * sin * BREITE / 2},${BODEN - ABSTAND * sin - seite * cos * BREITE / 2}`;
  return (
    <div className="flex flex-col gap-2">
      <Buehne name={`Taschenlampe bei ${winkel}°, ${kaestchen(winkel)} Kästchen beleuchtet`} h={246}>
        {an && <polygon points={`${vorn(1)} ${180 + halb},${BODEN} ${180 - halb},${BODEN} ${vorn(-1)}`} fill="#ffe98a" opacity={0.4} />}
        <rect x={0} y={BODEN} width={360} height={5} fill="#e9e4d4" />
        <path d={`M ${180 - halb} ${BODEN} H ${180 + halb}`} stroke="#ffd23f" strokeWidth={4} />
        <g transform={`translate(${180 - ABSTAND * cos} ${BODEN - ABSTAND * sin}) rotate(${winkel})`}>
          <path d="M 0 -16 L -10 -10 V 10 L 0 16 Z" fill="#aab6c2" />
          <rect x={-34} y={-9} width={24} height={18} rx={3} fill="#59636e" />
          <path d="M -32 -6 H -12" stroke="#cfd9e2" strokeWidth={2} opacity={0.6} />
          <ellipse cx={0} cy={0} rx={3} ry={15} fill={an ? "#fff3b0" : "#4a5560"} />
        </g>
        <Schrift x={8} y={20} anker="start" groesse={14}>{winkel}°</Schrift>
        <Schrift x={8} y={34} anker="start" farbe="#b9cbdc">Seitenansicht</Schrift>
        <Kurve x={270} y={8} b={84} h={62} titel="Leistung / Winkel"
          linien={[{ farbe: "#ffd23f", punkte: Array.from({ length: 16 }, (_, i): [number, number] => {
            const w = 90 - ((90 - winkel) * i) / 15;
            return [(w - 15) / 75, leistungAnteil(w)];
          }) }]} />
        <Schrift x={18} y={141} anker="start" farbe="#b9cbdc">Blick von oben aufs Karopapier</Schrift>
        <rect x={KARO.x} y={KARO.y} width={KARO.spalten * KARO.px} height={KARO.zeilen * KARO.px} fill="#33404e" />
        {an && <ellipse cx={KARO.mx} cy={KARO.my} rx={KARO.r / sin} ry={KARO.r} fill="#ffe36b" opacity={0.2 + 0.7 * sin} />}
        <path stroke="#9fb4c8" strokeWidth={0.6} opacity={0.7} d={[
          ...Array.from({ length: KARO.spalten + 1 }, (_, i) => `M ${KARO.x + i * KARO.px} ${KARO.y} v ${KARO.zeilen * KARO.px}`),
          ...Array.from({ length: KARO.zeilen + 1 }, (_, i) => `M ${KARO.x} ${KARO.y + i * KARO.px} h ${KARO.spalten * KARO.px}`),
        ].join(" ")} />
        <Schrift x={90} y={239} groesse={12}>Lichtfleck: {kaestchen(winkel)} Kästchen</Schrift>
        <Schrift x={270} y={239} groesse={12}>je Kästchen: {z(sin * 100, 0)} %</Schrift>
      </Buehne>
      {ende && (
        <>
          <label className="flex flex-wrap items-center gap-2 text-sm font-bold">
            Lampe kippen
            <input type="range" min={15} max={90} step={1} value={winkel} onChange={e => setRegler(Number(e.target.value))} className="min-w-0 flex-1" />
            <span>{winkel}°</span>
          </label>
          <div role="group" aria-label="Mittagssonne zur Tagundnachtgleiche" className="flex flex-wrap items-center gap-2">
            <svg viewBox="0 0 80 64" aria-hidden className="h-14 w-auto rounded-lg">
              <rect width={80} height={64} fill="#0e1620" />
              <path d="M 4 58 H 26 M 4 34 H 36 M 4 14 H 46" stroke="#ffd23f" strokeWidth={1.5} />
              <path d="M 76 58 H 30 A 46 46 0 0 1 76 12 Z" fill="#3d7fc0" />
              <path d="M 44 36 q 10 -10 20 0 q -4 12 -14 10 Z" fill="#4f9b58" />
              {ORTE.map(o => {
                const b = (o.breite * Math.PI) / 180;
                return <circle key={o.name} cx={76 - 46 * Math.cos(b)} cy={58 - 46 * Math.sin(b)} r={3} fill={o.winkel === winkel ? "#ffd23f" : "#fff"} />;
              })}
            </svg>
            {ORTE.map(o => (
              <button key={o.name} type="button" aria-pressed={winkel === o.winkel} className={winkel === o.winkel ? "chip chip-on" : "chip"}
                onClick={() => setRegler(o.winkel)}>{o.name} {o.winkel}°</button>
            ))}
            <span className="text-xs text-muted">Mittagssonne bei Tagundnachtgleiche</span>
          </div>
        </>
      )}
    </div>
  );
}
