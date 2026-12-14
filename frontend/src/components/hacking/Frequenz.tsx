"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { eingerastet, F_MAX, F_MIN, HALTEN, naehe, punkteSignal, signale, welle, zweitBereich, ZEIT } from "@/lib/hacking/frequenz";
import { markiere } from "@/lib/hacking/fortschritt";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const B = 600, H = 200;
const pfad = (fn: (x: number) => number) => Array.from({ length: 241 }, (_, i) => { const x = i / 240; return `${i ? "L" : "M"}${(x * B).toFixed(1)},${(H / 2 - fn(x) * (H / 2 - 12)).toFixed(1)}`; }).join(" ");

export default function Frequenz({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const liste = useMemo(() => signale(zufall(seed)), [seed]);
  const rauschen = useMemo(() => { const r = zufall(seed + 7); return Array.from({ length: 241 }, () => r() * 2 - 1); }, [seed]);
  const [stufe, setStufe] = useState(0);
  const s = liste[stufe];
  const [lo, hi] = zweitBereich(s.art);
  const [f, setF] = useState(4.5);
  const [z, setZ] = useState((lo + hi) / 2);
  const [halt, setHalt] = useState(0);
  const [start, setStart] = useState(() => performance.now());
  const [jetzt, setJetzt] = useState(() => performance.now());
  const [punkte, setPunkte] = useState(0);
  const { erg, melde } = useEnde(onEnde);
  const rest = Math.max(0, ZEIT - (jetzt - start) / 1000);
  const n = naehe(s, f, z);
  const drin = eingerastet(s, f, z);
  const letzt = useRef(performance.now());

  useEffect(() => {
    if (erg) return;
    const t = setInterval(() => {
      const t2 = performance.now(), dt = (t2 - letzt.current) / 1000;
      letzt.current = t2;
      setJetzt(t2);
      setHalt(h => (drin ? h + dt : 0));
    }, 100);
    return () => clearInterval(t);
  }, [drin, erg]);

  useEffect(() => {
    if (erg) return;
    if (halt >= HALTEN) {
      const p = punkte + punkteSignal(stufe, rest);
      setPunkte(p);
      if (stufe === liste.length - 1) {
        if (ZEIT - rest < 15) markiere("frequenz-flink");
        melde(true, p, "Alle drei Signale eingefangen.");
        return;
      }
      const ns = stufe + 1, [l2, h2] = zweitBereich(liste[ns].art);
      setStufe(ns); setHalt(0); setF(4.5); setZ((l2 + h2) / 2);
      const t = performance.now(); setStart(t); setJetzt(t);
    } else if (rest <= 0) melde(false, 0, `Signal ${stufe + 1} verloren – die Zeit ist um.`);
  }, [halt, rest, erg, melde, punkte, stufe, liste]);

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const sf = e.shiftKey ? 0.5 : 0.05, sz = (hi - lo) / (e.shiftKey ? 10 : 100);
      if (e.key === "ArrowLeft") { e.preventDefault(); setF(v => Math.max(F_MIN, v - sf)); }
      else if (e.key === "ArrowRight") { e.preventDefault(); setF(v => Math.min(F_MAX, v + sf)); }
      else if (e.key === "ArrowDown") { e.preventDefault(); setZ(v => Math.max(lo, v - sz)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setZ(v => Math.min(hi, v + sz)); }
    };
    window.addEventListener("keydown", t);
    return () => window.removeEventListener("keydown", t);
  });

  const ziel = pfad(x => welle(s.f, s.zweit, s.art, x) + (s.rauschen ? rauschen[Math.round(x * 240)] * s.rauschen : 0));
  const meins = pfad(x => welle(f, z, s.art, x));
  const zweitName = s.art === "amplitude" ? "Amplitude (Höhe)" : "Phase (Verschiebung)";

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>SIGNAL {stufe + 1}/3</span><span>ZEIT {Math.ceil(rest)} s</span><span>PUNKTE {punkte}</span></div>
      <div className={`hx-zeit ${rest < 12 ? "gefahr" : ""}`}><i style={{ width: `${(rest / ZEIT) * 100}%` }} /></div>
      <svg viewBox={`0 0 ${B} ${H}`} className="w-full max-w-3xl hx-box" role="img" aria-label={`Zielwelle und deine Welle, Übereinstimmung ${Math.round(n * 100)} Prozent`}>
        {[0.25, 0.5, 0.75].map(y => <line key={y} x1={0} x2={B} y1={H * y} y2={H * y} stroke="#12424a" />)}
        <path d={ziel} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={2} strokeDasharray={s.rauschen ? undefined : "6 5"} />
        <path d={meins} fill="none" stroke={drin ? "#7dff9a" : "var(--hx)"} strokeWidth={3} filter="url(#hx-glow-f)" />
        <defs><filter id="hx-glow-f"><feGaussianBlur stdDeviation="2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
      </svg>
      <div className="flex items-center gap-3 max-w-3xl">
        <span className="hx-mono text-xs w-28">SIGNALSTÄRKE</span>
        <div className="hx-zeit flex-1 h-3"><i style={{ width: `${n * 100}%`, background: drin ? "#7dff9a" : undefined }} /></div>
        <span className="hx-mono text-xs w-20">{drin ? `HALTEN ${Math.min(HALTEN, halt).toFixed(1)} s` : `${Math.round(n * 100)} %`}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 max-w-3xl">
        <label className="hx-box p-3 flex flex-col gap-1 text-sm">Frequenz: {f.toFixed(2)} Schwingungen (← →)
          <input type="range" min={F_MIN} max={F_MAX} step={0.05} value={f} onChange={e => setF(Number(e.target.value))} disabled={!!erg} />
        </label>
        <label className="hx-box p-3 flex flex-col gap-1 text-sm">{zweitName}: {s.art === "amplitude" ? z.toFixed(2) : `${Math.round((z * 180) / Math.PI)}°`} (↑ ↓)
          <input type="range" min={lo} max={hi} step={(hi - lo) / 200} value={z} onChange={e => setZ(Number(e.target.value))} disabled={!!erg} />
        </label>
      </div>
      <p className="text-xs opacity-75 max-w-3xl">{s.art === "amplitude" ? "Die Frequenz sagt, wie oft die Welle schwingt; die Amplitude, wie hoch sie ausschlägt." : s.rauschen ? "Rauschen verdeckt das Signal – achte auf die Signalstärke statt auf jede Zacke." : "Die Phase verschiebt die Welle nach links oder rechts, ohne sie zu verändern."} Umschalt + Pfeil macht große Schritte.</p>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">Funk, WLAN und Bluetooth arbeiten genau so: Ein Empfänger stellt sich auf die Frequenz des Senders ein. Die Soundkarte macht aus solchen Wellen Zahlen – das nennt man Abtasten.</p>} />}
    </div>
  );
}
