"use client";
import { useEffect, useMemo, useState } from "react";
import { erzeuge, GLYPHEN, GROESSEN, konflikte, punkteBrett, voll } from "@/lib/hacking/glyphen";
import { markiere } from "@/lib/hacking/fortschritt";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Glyphen({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const brett = useMemo(() => erzeuge(zufall(seed + stufe * 31), GROESSEN[stufe]), [seed, stufe]);
  const [feld, setFeld] = useState<number[]>(brett.vorgabe);
  const [wahl, setWahl] = useState<number | null>(null);
  const [fehler, setFehler] = useState(0);
  const [fehlerGesamt, setFehlerGesamt] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [start, setStart] = useState(() => performance.now());
  const { erg, melde } = useEnde(onEnde);
  const n = brett.n;
  const k = konflikte(feld, n);

  const setze = (z: number) => {
    if (wahl === null || brett.vorgabe[wahl] >= 0 || erg) return;
    const neu = feld.map((v, i) => (i === wahl ? z : v));
    if (z >= 0 && konflikte(neu, n).has(wahl)) { setFehler(f => f + 1); setFehlerGesamt(f => f + 1); }
    setFeld(neu);
    if (voll(neu) && konflikte(neu, n).size === 0) {
      const p = punkte + punkteBrett(n, (performance.now() - start) / 1000, fehler);
      setPunkte(p);
      if (stufe === GROESSEN.length - 1) {
        if (fehlerGesamt === 0 && !(z >= 0 && konflikte(neu, n).has(wahl))) markiere("glyphen-fehlerlos");
        melde(true, p, "Alle drei Raster entschlüsselt.");
        return;
      }
      const s = stufe + 1;
      setStufe(s); setWahl(null); setFehler(0); setStart(performance.now());
      setFeld(erzeuge(zufall(seed + s * 31), GROESSEN[s]).vorgabe);
    }
  };

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      const z = Number(e.key);
      if (z >= 1 && z <= n) { e.preventDefault(); setze(z - 1); }
      else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") { e.preventDefault(); setze(-1); }
      else if (wahl !== null && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        const x = wahl % n, y = Math.floor(wahl / n);
        const [nx, ny] = e.key === "ArrowLeft" ? [(x + n - 1) % n, y] : e.key === "ArrowRight" ? [(x + 1) % n, y] : e.key === "ArrowUp" ? [x, (y + n - 1) % n] : [x, (y + 1) % n];
        setWahl(ny * n + nx);
      }
    };
    window.addEventListener("keydown", t);
    return () => window.removeEventListener("keydown", t);
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>RASTER {stufe + 1}/3 ({n}×{n})</span><span>FEHLER {fehler}</span><span>PUNKTE {punkte}</span></div>
      <div className="flex flex-wrap gap-6 items-start">
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${n}, 3.2rem)` }} role="grid" aria-label="Glyphen-Raster">
          {feld.map((z, i) => {
            const fest = brett.vorgabe[i] >= 0;
            const x = i % n, y = Math.floor(i / n), wx = wahl === null ? -1 : wahl % n, wy = wahl === null ? -1 : Math.floor(wahl / n);
            const linie = wahl !== null && (x === wx || y === wy);
            return (
              <button key={i} role="gridcell" className={`hx-feld h-[3.2rem] text-2xl ${wahl === i ? "rand" : ""}`} onClick={() => setWahl(i)} disabled={!!erg}
                style={{ background: k.has(i) ? "#4a1020" : linie ? "#0a2a33" : undefined, color: fest ? "#fff" : "var(--hx)", fontWeight: fest ? 900 : 600 }}
                aria-label={`Zeile ${y + 1}, Spalte ${x + 1}: ${z >= 0 ? GLYPHEN[z] : "leer"}${fest ? " (vorgegeben)" : ""}`}>
                {z >= 0 ? GLYPHEN[z] : ""}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2">
          <div className="hx-mono text-xs opacity-70">ZEICHEN (Taste 1–{n}, 0 löscht)</div>
          <div className="flex flex-wrap gap-1.5 max-w-56">
            {GLYPHEN.slice(0, n).map((g, z) => <button key={g} className="hx-feld w-12 h-12 text-2xl" onClick={() => setze(z)} disabled={wahl === null || brett.vorgabe[wahl] >= 0} aria-label={`Zeichen ${z + 1}: ${g}`}>{g}</button>)}
            <button className="hx-feld w-12 h-12" onClick={() => setze(-1)} disabled={wahl === null || brett.vorgabe[wahl] >= 0} aria-label="Feld leeren">⌫</button>
          </div>
          <p className="text-xs opacity-75 max-w-56">Weiße Zeichen sind vorgegeben. Rot heißt: Dieses Zeichen steht in der Zeile oder Spalte doppelt.</p>
        </div>
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">So ein Raster heißt lateinisches Quadrat. Sudoku ist eines mit zusätzlichen Kästchen-Regeln – und Rechner lösen sie mit Rückverfolgung (Backtracking): probieren, und bei einem Widerspruch einen Schritt zurück.</p>} />}
    </div>
  );
}
