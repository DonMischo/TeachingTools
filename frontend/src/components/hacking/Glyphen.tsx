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
  /** Stift: gewähltes Zeichen, das jeder Klick auf ein Feld setzt (-1 = Radierer, null = aus) */
  const [stift, setStift] = useState<number | null>(null);
  /** Feld, über dem die Zeichen-Auswahl offen ist */
  const [menue, setMenue] = useState<number | null>(null);
  const [fehler, setFehler] = useState(0);
  const [fehlerGesamt, setFehlerGesamt] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [start, setStart] = useState(() => performance.now());
  const { erg, melde } = useEnde(onEnde);
  const n = brett.n;
  const k = konflikte(feld, n);

  const setze = (z: number, ziel: number | null = wahl) => {
    if (ziel === null || brett.vorgabe[ziel] >= 0 || erg) return;
    const wahl = ziel;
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
      setStufe(s); setWahl(null); setMenue(null); setFehler(0); setStart(performance.now());
      setFeld(erzeuge(zufall(seed + s * 31), GROESSEN[s]).vorgabe);
    }
  };

  // Auswahl schließt bei einem Klick außerhalb des Feldes
  useEffect(() => {
    if (menue === null) return;
    const zu = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.("[data-glyphfeld]")) setMenue(null); };
    window.addEventListener("pointerdown", zu);
    return () => window.removeEventListener("pointerdown", zu);
  }, [menue]);

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setMenue(null); setStift(null); return; }
      const z = Number(e.key);
      if (z >= 1 && z <= n) { e.preventDefault(); setze(z - 1); }
      else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") { e.preventDefault(); setze(-1); }
      else if (wahl !== null && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        const x = wahl % n, y = Math.floor(wahl / n);
        const [nx, ny] = e.key === "ArrowLeft" ? [(x + n - 1) % n, y] : e.key === "ArrowRight" ? [(x + 1) % n, y] : e.key === "ArrowUp" ? [x, (y + n - 1) % n] : [x, (y + 1) % n];
        setWahl(ny * n + nx); setMenue(null);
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
            const klick = () => {
              setWahl(i);
              if (fest) { setMenue(null); return; }
              if (stift !== null) { setMenue(null); setze(stift, i); }
              else setMenue(m => (m === i ? null : i));
            };
            return (
              <div key={i} className="relative" data-glyphfeld>
              <button role="gridcell" className={`hx-feld w-full h-[3.2rem] text-2xl ${wahl === i ? "rand" : ""}`} onClick={klick} disabled={!!erg}
                style={{ background: k.has(i) ? "#4a1020" : linie ? "#0a2a33" : undefined, color: fest ? "#fff" : "var(--hx)", fontWeight: fest ? 900 : 600 }}
                aria-label={`Zeile ${y + 1}, Spalte ${x + 1}: ${z >= 0 ? GLYPHEN[z] : "leer"}${fest ? " (vorgegeben)" : ""}`}>
                {z >= 0 ? GLYPHEN[z] : ""}
              </button>
              {menue === i && !erg && (
                <div className="hx-box absolute z-20 top-[3.4rem] flex gap-1 p-1.5" style={{ [x < n / 2 ? "left" : "right"]: 0, background: "#02080b" }} role="menu" aria-label="Zeichen wählen">
                  {GLYPHEN.slice(0, n).map((g, zz) => <button key={g} role="menuitem" className={`hx-feld w-10 h-10 text-xl ${z === zz ? "an" : ""}`} onClick={() => { setze(zz, i); setMenue(null); }} aria-label={`Zeichen ${zz + 1}: ${g}`}>{g}</button>)}
                  <button role="menuitem" className="hx-feld w-10 h-10" onClick={() => { setze(-1, i); setMenue(null); }} aria-label="Feld leeren">⌫</button>
                </div>
              )}
              </div>
            );
          })}
        </div>
        <div className="flex flex-col gap-2">
          <div className="hx-mono text-xs opacity-70">STIFT {stift === null ? "AUS" : stift < 0 ? "RADIERER" : GLYPHEN[stift]}</div>
          <div className="flex flex-wrap gap-1.5 max-w-56">
            {GLYPHEN.slice(0, n).map((g, z) => <button key={g} className={`hx-feld w-12 h-12 text-2xl ${stift === z ? "an" : ""}`} onClick={() => { setStift(s => (s === z ? null : z)); setMenue(null); }} aria-pressed={stift === z} aria-label={`Stift: Zeichen ${z + 1}: ${g}`}>{g}</button>)}
            <button className={`hx-feld w-12 h-12 ${stift === -1 ? "an" : ""}`} onClick={() => { setStift(s => (s === -1 ? null : -1)); setMenue(null); }} aria-pressed={stift === -1} aria-label="Stift: Radierer">⌫</button>
          </div>
          <p className="text-xs opacity-75 max-w-56">Zwei Wege: Feld anklicken und im Menü ein Zeichen wählen – oder links ein Zeichen als Stift nehmen und damit Felder antippen (nochmal antippen oder Esc legt ihn weg). Tasten 1–{n} setzen ins gewählte Feld, 0 löscht. Weiße Zeichen sind vorgegeben, Rot heißt: doppelt in Zeile oder Spalte.</p>
        </div>
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">So ein Raster heißt lateinisches Quadrat. Sudoku ist eines mit zusätzlichen Kästchen-Regeln – und Rechner lösen sie mit Rückverfolgung (Backtracking): probieren, und bei einem Widerspruch einen Schritt zurück.</p>} />}
    </div>
  );
}
