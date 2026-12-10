"use client";
import { useEffect, useMemo, useState } from "react";
import { dreh, erzeuge, fliesst, N, O, S, W } from "@/lib/hacking/rohre";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const Z = 64, M = Z / 2;
const ENDEN: [number, number, number][] = [[N, M, 0], [O, Z, M], [S, M, Z], [W, 0, M]];

export default function Rohre({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const start = useMemo(() => erzeuge(zufall(neuerSeed())), []);
  const [zellen, setZellen] = useState(start.zellen);
  const [klicks, setKlicks] = useState(0);
  const { erg, melde } = useEnde(onEnde);
  const { nass, ziel } = fliesst({ n: start.n, zellen });

  useEffect(() => {
    if (ziel) melde(true, Math.max(50, 500 - klicks * 10), `Datenstrom steht nach ${klicks} Klicks.`);
  }, [ziel, klicks, melde]);

  const klick = (i: number) => { if (erg) return; setZellen(z => z.map((m, j) => (j === i ? dreh(m) : m))); setKlicks(k => k + 1); };
  const n = start.n;

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4"><span>KLICKS {klicks}</span><span>{ziel ? "▣ Strom steht" : "▢ Strom unterbrochen"}</span></div>
      <div className="hx-box p-3 self-start max-w-full overflow-x-auto">
        <div className="relative" style={{ width: n * Z + 2 * 28, paddingInline: 28 }}>
          <span className="absolute left-0 top-[26px] hx-glow hx-mono text-xl hx-blink" aria-label="Quelle">▶</span>
          <span className="absolute right-0 bottom-[26px] hx-glow hx-mono text-xl hx-blink" aria-label="Ziel">⬢</span>
          <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, ${Z}px)` }}>
            {zellen.map((m, i) => (
              <button key={i} onClick={() => klick(i)} disabled={!!erg} aria-label={`Rohr ${i % n + 1}/${Math.floor(i / n) + 1} drehen`}
                className="hx-feld p-0 rounded-sm" style={{ width: Z, height: Z }}>
                <svg width={Z} height={Z} viewBox={`0 0 ${Z} ${Z}`} aria-hidden>
                  {ENDEN.filter(([b]) => m & b).map(([b, x, y]) => (
                    <line key={b} x1={M} y1={M} x2={x} y2={y} stroke={nass[i] ? "var(--hx)" : "#2c6b72"} strokeWidth={nass[i] ? 10 : 8} strokeLinecap="round"
                      style={nass[i] ? { filter: "drop-shadow(0 0 5px var(--hx))" } : undefined} />
                  ))}
                  <circle cx={M} cy={M} r={7} fill={nass[i] ? "#fff" : "#1d4a50"} />
                </svg>
              </button>
            ))}
          </div>
        </div>
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
