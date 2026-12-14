"use client";
import { useEffect, useMemo, useState } from "react";
import { binaer, hex, punkte, wert, wertigkeiten, ziele, ZEIT } from "@/lib/hacking/bits";
import { markiere } from "@/lib/hacking/fortschritt";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Bits({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const liste = useMemo(() => ziele(zufall(neuerSeed())), []);
  const [nr, setNr] = useState(0);
  const ziel = liste[nr];
  const [bits, setBits] = useState<boolean[]>(() => Array(ziel.breite).fill(false));
  const [start, setStart] = useState<number | null>(null);
  const [jetzt, setJetzt] = useState(0);
  const [blitz, setBlitz] = useState(false);
  const { erg, melde } = useEnde(onEnde);
  const rest = start === null ? ZEIT : Math.max(0, ZEIT - (jetzt - start) / 1000);

  useEffect(() => {
    if (start === null || erg) return;
    const t = setInterval(() => setJetzt(performance.now()), 200);
    return () => clearInterval(t);
  }, [start, erg]);
  useEffect(() => { if (start !== null && rest <= 0 && !erg) melde(false, 0, `Die Zeit ist um – ${nr} von 12 Zahlen gestellt.`); }, [rest, start, erg, melde, nr]);

  const schalte = (i: number) => {
    if (erg) return;
    if (start === null) { const t = performance.now(); setStart(t); setJetzt(t); }
    const neu = bits.map((b, k) => (k === i ? !b : b));
    if (wert(neu) !== ziel.zahl) { setBits(neu); return; }
    setBlitz(true); setTimeout(() => setBlitz(false), 350);
    if (nr === liste.length - 1) {
      const r = ZEIT - (performance.now() - (start ?? performance.now())) / 1000;
      if (ZEIT - r <= 60) markiere("bits-schnell");
      melde(true, punkte(liste.length, r), `Alle zwölf Zahlen gestellt, ${Math.round(r)} Sekunden übrig.`);
      setBits(neu);
      return;
    }
    const n = liste[nr + 1];
    setNr(nr + 1); setBits(Array(n.breite).fill(false));
  };

  useEffect(() => {
    const t = (e: KeyboardEvent) => { const k = Number(e.key); if (k >= 1 && k <= ziel.breite) { e.preventDefault(); schalte(k - 1); } };
    window.addEventListener("keydown", t);
    return () => window.removeEventListener("keydown", t);
  });

  const w = wertigkeiten(ziel.breite);
  const summe = wert(bits);
  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>ZAHL {nr + 1}/12</span><span>{ziel.breite} BIT{ziel.hex ? " · HEX" : ""}</span><span>ZEIT {Math.ceil(rest)} s</span></div>
      <div className={`hx-zeit ${rest < 30 ? "gefahr" : ""}`}><i style={{ width: `${(rest / ZEIT) * 100}%` }} /></div>
      <div className={`hx-box p-4 flex flex-col items-center gap-1 ${blitz ? "hx-treffer" : ""}`}>
        <span className="hx-mono text-xs opacity-70">ZIEL</span>
        <span className="hx-mono text-5xl font-black hx-glow">{ziel.hex ? hex(ziel.zahl) : ziel.zahl}</span>
        {ziel.hex && <span className="text-xs opacity-75">Hex: jede Ziffer steht für 4 Bits. 0–9 wie gewohnt, A=10 … F=15. Linke Ziffer → linke vier Schalter.</span>}
      </div>
      <div className="flex gap-2 flex-wrap justify-center">
        {bits.map((b, i) => (
          <button key={i} onClick={() => schalte(i)} disabled={!!erg} className={`hx-feld w-16 h-24 flex-col gap-1 ${b ? "an" : ""} ${ziel.hex && i === 4 ? "ml-3" : ""}`} aria-label={`Bit mit Wert ${w[i]}, ${b ? "an" : "aus"}`} aria-pressed={b}>
            <span className="text-2xl">{b ? "1" : "0"}</span>
            <span className="text-xs opacity-80">{w[i]}</span>
          </button>
        ))}
      </div>
      <p className="hx-mono text-center text-sm">
        {w.filter((_, i) => bits[i]).join(" + ") || "0"} = <span className="hx-glow font-black">{summe}</span>
        <span className="opacity-60"> · binär {binaer(summe, ziel.breite)}{ziel.breite === 8 ? ` · hex ${hex(summe)}` : ""}</span>
      </p>
      <p className="text-xs opacity-70 text-center">Tasten 1 bis {ziel.breite} schalten die Bits von links nach rechts. Die Zeit startet mit dem ersten Schalter.</p>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">Ein Rechner kennt nur an und aus. Mit 8 Bits (einem Byte) lassen sich 256 Zahlen darstellen, 0 bis 255 – in Hex genau zwei Ziffern.</p>} />}
    </div>
  );
}
