"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { dreh, erzeuge, fliesst, N, O, S, W } from "@/lib/hacking/rohre";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const Z = 64, M = Z / 2;
const ENDEN: [number, number, number][] = [[N, M, 0], [O, Z, M], [S, M, Z], [W, 0, M]];

const GROESSEN = [4, 5, 6];

/** Drei Leitungen hintereinander, jede größer: 4×4, 5×5, 6×6. */
export default function Rohre({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const { erg, melde } = useEnde(onEnde);
  const fertig = (klicks: number) => {
    const n = GROESSEN[stufe];
    const neu = punkte + Math.max(50, 100 * n - klicks * 10);
    setPunkte(neu);
    if (stufe === 2) melde(true, neu, `Drei Leitungen (4×4, 5×5, 6×6) geschlossen.`);
    else setStufe(s => s + 1);
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4"><span>LEITUNG {stufe + 1}/3 ({GROESSEN[stufe]}×{GROESSEN[stufe]})</span><span>PUNKTE {punkte}</span></div>
      <Leitung key={stufe} n={GROESSEN[stufe]} seed={seed + stufe} gesperrt={!!erg} onFertig={fertig} />
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}

function Leitung({ n: groesse, seed, gesperrt, onFertig }: { n: number; seed: number; gesperrt: boolean; onFertig: (klicks: number) => void }) {
  const start = useMemo(() => erzeuge(zufall(seed), groesse), [seed, groesse]);
  const [zellen, setZellen] = useState(start.zellen);
  const [klicks, setKlicks] = useState(0);
  const { nass, ziel } = fliesst({ n: start.n, zellen });
  const gemeldet = useRef(false);

  useEffect(() => {
    if (ziel && !gemeldet.current) { gemeldet.current = true; onFertig(klicks); }
    // onFertig ändert sich je Render; gemeldet schützt vor Doppelmeldung
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ziel]);

  const klick = (i: number) => { if (gesperrt || ziel) return; setZellen(z => z.map((m, j) => (j === i ? dreh(m) : m))); setKlicks(k => k + 1); };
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
              <button key={i} onClick={() => klick(i)} disabled={gesperrt || ziel} aria-label={`Rohr ${i % n + 1}/${Math.floor(i / n) + 1} drehen`}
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
    </div>
  );
}
