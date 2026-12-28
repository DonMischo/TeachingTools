"use client";
import { useId, useState } from "react";
import { z } from "@/lib/bausteine/zahlen";
import { DOSEN, SCHWARZ_ENDE, START_C, dosenTemperatur } from "@/lib/klima/versuche";
import { Buehne, Kurve, Lampe, Schrift, Thermometer, useZeit, type SzeneProps } from "./teile";

/** 10 Minuten in 8 Sekunden */
const DAUER = 8;

export default function Dosen({ an, onFertig }: SzeneProps) {
  const id = useId();
  const [zweite, setZweite] = useState<(typeof DOSEN)[number]["id"]>("weiss");
  const [getauscht, setGetauscht] = useState(false);
  const { t, ende, neu } = useZeit(DAUER, an, onFertig);
  const min = (t / DAUER) * 10;
  const b = DOSEN.find(d => d.id === zweite)!;
  const dosen = [
    { cx: 105, name: "schwarz matt", farbe: "#17191c", ende: SCHWARZ_ENDE, linie: "#ff8a5c" },
    { cx: 230, name: b.name, farbe: b.farbe, ende: b.ende, linie: "#7fd4ff" },
  ];
  const verlauf = (ziel: number) => Array.from({ length: 21 }, (_, i): [number, number] => {
    const m = (min * i) / 20;
    return [m / 10, (dosenTemperatur(ziel, m) - START_C) / 14];
  });
  return (
    <div className="flex flex-col gap-2">
      <Buehne name={`Zwei Dosen unter einer Lampe, schwarz ${z(dosenTemperatur(SCHWARZ_ENDE, min), 1)} °C, ${b.name} ${z(dosenTemperatur(b.ende, min), 1)} °C`} h={225} tisch={185}>
        <defs>
          <linearGradient id={`${id}k`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff3b0" stopOpacity={0.5} />
            <stop offset="1" stopColor="#fff3b0" stopOpacity={0.08} />
          </linearGradient>
          <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity={0.35} />
            <stop offset="0.3" stopColor="#fff" stopOpacity={0.3} />
            <stop offset="1" stopColor="#000" stopOpacity={0.45} />
          </linearGradient>
        </defs>
        {an && <path d="M 162 40 L 198 40 L 290 185 L 55 185 Z" fill={`url(#${id}k)`} />}
        <Lampe x={180} y={18} an={an} />
        {dosen.map(d => (
          <g key={d.cx}>
            <ellipse cx={d.cx + 6} cy={186} rx={36} ry={5} fill="#000" opacity={0.4} />
            <Thermometer x={d.cx + 10} y={66} h={56} warm={(dosenTemperatur(d.ende, min) - 15) / 22} />
            <rect x={d.cx - 29} y={118} width={58} height={68} rx={4} fill={d.farbe} />
            <rect x={d.cx - 29} y={118} width={58} height={68} rx={4} fill={`url(#${id}r)`} />
            <ellipse cx={d.cx} cy={118} rx={29} ry={6} fill={d.farbe} stroke="#8d9aa6" />
            <Schrift x={d.cx} y={199} farbe="#f3e6d8">{d.name}</Schrift>
            <Schrift x={d.cx} y={217} groesse={15}>{z(dosenTemperatur(d.ende, min), 1)} °C</Schrift>
          </g>
        ))}
        <Kurve x={264} y={8} b={90} h={62} titel="Temperatur / Zeit" linien={dosen.map(d => ({ farbe: d.linie, punkte: verlauf(d.ende) }))} />
        <Schrift x={8} y={18} anker="start">Zeit: {z(min, 0)} min</Schrift>
      </Buehne>
      {(ende || getauscht) && (
        <div role="group" aria-label="Zweite Dose tauschen" className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Zweite Dose tauschen:</span>
          {DOSEN.map(d => (
            <button key={d.id} type="button" aria-pressed={d.id === zweite} className={d.id === zweite ? "chip chip-on" : "chip"}
              onClick={() => { setZweite(d.id); setGetauscht(true); neu(); }}>{d.name}</button>
          ))}
        </div>
      )}
    </div>
  );
}
