"use client";
import { z } from "@/lib/bausteine/zahlen";
import { Buehne, Lampe, Schrift, useZeit, type SzeneProps } from "./teile";

const DAUER = 8;
/** Höhe der Markierung; 2 Bildpunkte ≙ 1 mm */
const MARKE = 135;

export default function Eis({ an, onFertig }: SzeneProps) {
  const { t } = useZeit(DAUER, an, onFertig);
  const schmelz = t / DAUER;
  const seite = 24 * Math.sqrt(1 - schmelz);
  const hoch = 18 * schmelz;
  const wuerfel = (x: number, y: number, k: string) => seite > 0.5 && (
    <g key={k}>
      <rect x={x - seite / 2} y={y} width={seite} height={seite} rx={seite / 5} fill="#e6f6ff" opacity={0.92} stroke="#8cc4e0" />
      <path d={`M ${x - seite / 3} ${y + seite * 0.2} v ${seite * 0.45}`} stroke="#fff" strokeWidth={2} />
    </g>
  );
  return (
    <div className="flex flex-col gap-2">
      <Buehne name={`Zwei Becher mit Eis, ${z(schmelz * 100, 0)} Prozent geschmolzen`} h={228} tisch={190}>
        {an && <path d="M 162 36 L 198 36 L 330 190 L 30 190 Z" fill="#fff3b0" opacity={0.1} />}
        <Lampe x={180} y={14} an={an} />
        {[{ x: 40, name: "A", level: MARKE }, { x: 210, name: "B", level: MARKE - hoch }].map(b => (
          <g key={b.name}>
            <ellipse cx={b.x + 60} cy={191} rx={62} ry={5} fill="#000" opacity={0.35} />
            <rect x={b.x + 2} y={b.level} width={106} height={188 - b.level} fill="#3d9bd6" opacity={0.6} />
            <path d={`M ${b.x + 2} ${b.level - 2} q 4 3 8 2 h 90 q 4 1 8 -2`} fill="none" stroke="#bfe6ff" strokeWidth={1.6} />
          </g>
        ))}
        {[68, 95, 122].map(x => wuerfel(x, MARKE - seite * 0.1, `a${x}`))}
        <path d="M 236 188 L 240 112 Q 243 102 256 101 L 290 100 Q 300 102 301 114 L 306 188 Z" fill="#7d7468" stroke="#a89f92" />
        <path d="M 248 118 q 10 8 6 26 M 288 130 l -9 22" fill="none" stroke="#5d564d" strokeWidth={1.5} />
        {[246, 270, 294].map(x => wuerfel(x, 101 - seite, `b${x}`))}
        {an && schmelz < 1 && [236, 303].map(x => <circle key={x} cx={x} cy={104 + ((t * 40) % 24)} r={2.2} fill="#bfe6ff" />)}
        {[40, 210].map(x => (
          <g key={x}>
            <path d={`M ${x} 62 V 184 Q ${x} 190 ${x + 6} 190 H ${x + 104} Q ${x + 110} 190 ${x + 110} 184 V 62`} fill="none" stroke="#cfe6f5" strokeWidth={2.5} />
            <path d={`M ${x + 7} 70 V 176`} stroke="#fff" strokeWidth={3} opacity={0.25} />
            <path d={`M ${x - 6} ${MARKE} H ${x + 116}`} stroke="#ffd23f" strokeWidth={1.4} strokeDasharray="5 3" />
          </g>
        ))}
        <Schrift x={95} y={204} farbe="#f3e6d8">Becher A: Eis schwimmt</Schrift>
        <Schrift x={265} y={204} farbe="#f3e6d8">Becher B: Eis auf dem Stein</Schrift>
        <Schrift x={95} y={221} groesse={13}>Stand: +0 mm</Schrift>
        <Schrift x={265} y={221} groesse={13}>Stand: +{z(hoch / 2, 0)} mm</Schrift>
      </Buehne>
      <p className="text-sm font-bold">Geschmolzen: {z(schmelz * 100, 0)} % · Gelbe Linie = Stand am Anfang</p>
    </div>
  );
}
