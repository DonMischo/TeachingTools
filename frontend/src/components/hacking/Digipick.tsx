"use client";
import { useEffect, useMemo, useState } from "react";
import { erzeuge, lagen, N, passt, punkteSchloss, RINGE, ZEIT, type Pick } from "@/lib/hacking/digipick";
import { markiere } from "@/lib/hacking/fortschritt";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const C = 170; // Mittelpunkt
const radius = (k: number, ringe: number) => 150 - k * (110 / ringe);
const punkt = (r: number, i: number) => { const w = (i / N) * Math.PI * 2 - Math.PI / 2; return [C + r * Math.cos(w), C + r * Math.sin(w)]; };

function PickBild({ p, gross = false }: { p: Pick; gross?: boolean }) {
  const s = gross ? 44 : 30;
  return (
    <svg viewBox="-34 -34 68 68" width={s} height={s} aria-hidden>
      <circle r={22} fill="none" stroke="currentColor" opacity={0.35} />
      {p.zaehne.map(z => { const w = (z / N) * Math.PI * 2 - Math.PI / 2; return <line key={z} x1={Math.cos(w) * 12} y1={Math.sin(w) * 12} x2={Math.cos(w) * 28} y2={Math.sin(w) * 28} stroke="currentColor" strokeWidth={5} strokeLinecap="round" />; })}
      <circle r={6} fill="currentColor" />
    </svg>
  );
}

export default function Digipick({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const schloss = useMemo(() => erzeuge(zufall(seed + stufe * 13), RINGE[stufe]), [seed, stufe]);
  const [stapel, setStapel] = useState<{ ring: number; pick: number; pos: number[] }[]>([]);
  const [wahl, setWahl] = useState<number | null>(null);
  const [dreh, setDreh] = useState(0);
  const [zurueck, setZurueck] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [start, setStart] = useState(() => performance.now());
  const [jetzt, setJetzt] = useState(() => performance.now());
  const { erg, melde } = useEnde(onEnde);
  const rest = Math.max(0, ZEIT - (jetzt - start) / 1000);
  const ringe = schloss.ringe;

  const belegt = (k: number) => stapel.filter(s => s.ring === k).flatMap(s => s.pos);
  const ring = ringe.findIndex((l, k) => belegt(k).length < l.length);
  const benutzt = new Set(stapel.map(s => s.pick));
  const gewaehlt = schloss.picks.find(p => p.id === wahl) ?? null;
  const vorschau = gewaehlt ? lagen(gewaehlt, dreh) : [];
  const ok = gewaehlt && ring >= 0 ? passt(ringe[ring], belegt(ring), vorschau) : false;

  useEffect(() => { if (erg) return; const t = setInterval(() => setJetzt(performance.now()), 250); return () => clearInterval(t); }, [erg]);
  useEffect(() => { if (rest <= 0 && !erg) melde(false, 0, `Die Zeit ist um – Schloss ${stufe + 1} hält.`); }, [rest, erg, melde, stufe]);

  const setze = () => {
    if (!gewaehlt || !ok || erg) return;
    const neu = [...stapel, { ring, pick: gewaehlt.id, pos: vorschau }];
    setStapel(neu); setWahl(null); setDreh(0);
    const fertig = ringe.every((l, k) => neu.filter(s => s.ring === k).flatMap(s => s.pos).length === l.length);
    if (!fertig) return;
    const p = punkte + punkteSchloss(stufe, rest, zurueck);
    setPunkte(p);
    if (zurueck === 0) markiere("digipick-sauber");
    if (stufe === RINGE.length - 1) { melde(true, p, "Alle drei Schlösser geöffnet."); return; }
    setStufe(stufe + 1); setStapel([]); setZurueck(0); const t = performance.now(); setStart(t); setJetzt(t);
  };
  const rueck = () => { if (!stapel.length || erg) return; setStapel(s => s.slice(0, -1)); setZurueck(z => z + 1); };

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowLeft" || e.key === "a") { e.preventDefault(); setDreh(d => (d + N - 1) % N); }
      else if (e.key === "ArrowRight" || e.key === "d") { e.preventDefault(); setDreh(d => (d + 1) % N); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setze(); }
      else if (e.key === "Backspace") { e.preventDefault(); rueck(); }
      else if (/^[1-9]$/.test(e.key)) { const frei = schloss.picks.filter(p => !benutzt.has(p.id)); const p = frei[Number(e.key) - 1]; if (p) { setWahl(p.id); setDreh(0); } }
    };
    window.addEventListener("keydown", t);
    return () => window.removeEventListener("keydown", t);
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>SCHLOSS {stufe + 1}/3 · {ringe.length} RINGE</span><span>ZEIT {Math.ceil(rest)} s</span><span>ZURÜCK {zurueck}</span><span>PUNKTE {punkte}</span></div>
      <div className={`hx-zeit ${rest < 25 ? "gefahr" : ""}`}><i style={{ width: `${(rest / ZEIT) * 100}%` }} /></div>
      <div className="flex flex-wrap gap-4 items-start">
        <svg viewBox="0 0 340 340" className="w-full max-w-[340px]" role="img" aria-label={`Schloss mit ${ringe.length} Ringen, aktiver Ring ${ring + 1}`}>
          <circle cx={C} cy={C} r={165} fill="#04141a" stroke="var(--hx)" strokeOpacity={0.4} />
          {ringe.map((l, k) => {
            const rr = radius(k, ringe.length), b = belegt(k), aktiv = k === ring;
            return (
              <g key={k}>
                <circle cx={C} cy={C} r={rr} fill="none" stroke={aktiv ? "var(--hx)" : "#2a5a60"} strokeWidth={aktiv ? 3 : 2} opacity={k < ring || ring < 0 ? 0.5 : 1} />
                {Array.from({ length: N }, (_, i) => {
                  const [x, y] = punkt(rr, i);
                  const luecke = l.includes(i), voll = b.includes(i), vor = aktiv && vorschau.includes(i);
                  return <circle key={i} cx={x} cy={y} r={luecke ? 7 : 2.5} fill={voll ? "var(--hx)" : vor ? (ok ? "#7dff9a" : "#ff5c7a") : luecke ? "#02080b" : "#2a5a60"} stroke={luecke ? (vor ? (ok ? "#7dff9a" : "#ff5c7a") : "var(--hx)") : "none"} strokeWidth={2} />;
                })}
                {aktiv && vorschau.map(i => { const [x, y] = punkt(rr + 14, i); return <circle key={`v${i}`} cx={x} cy={y} r={4} fill={ok ? "#7dff9a" : "#ff5c7a"} />; })}
              </g>
            );
          })}
          <circle cx={C} cy={C} r={24} fill="#06222a" stroke="var(--hx)" />
          <text x={C} y={C + 6} textAnchor="middle" fontSize={18}>{ring < 0 ? "🔓" : "🔒"}</text>
        </svg>
        <div className="flex flex-col gap-3 flex-1 min-w-56">
          <div className="hx-mono text-xs opacity-70">DIETRICHE (Taste 1–9 wählt, ← → dreht, Enter setzt ein, ⌫ nimmt zurück)</div>
          <div className="flex flex-wrap gap-2">
            {schloss.picks.filter(p => !benutzt.has(p.id)).map((p, i) => (
              <button key={p.id} className={`hx-feld w-14 h-14 ${wahl === p.id ? "an" : ""}`} onClick={() => { setWahl(p.id); setDreh(0); }} aria-label={`Dietrich ${i + 1} mit ${p.zaehne.length} Zähnen`} aria-pressed={wahl === p.id}>
                <PickBild p={p} />
              </button>
            ))}
          </div>
          <div className="flex gap-2 flex-wrap">
            <button className="hx-btn" onClick={() => setDreh(d => (d + N - 1) % N)} disabled={!gewaehlt}>⟲ Drehen</button>
            <button className="hx-btn" onClick={() => setDreh(d => (d + 1) % N)} disabled={!gewaehlt}>⟳ Drehen</button>
            <button className="hx-btn" onClick={setze} disabled={!ok}>⤓ Einsetzen</button>
            <button className="hx-btn" onClick={rueck} disabled={!stapel.length}>↶ Zurück</button>
          </div>
          <p className="text-xs opacity-80">{gewaehlt ? (ok ? "✔ Passt – alle Zähne treffen freie Lücken." : "✖ Passt so nicht: drehe weiter oder nimm einen anderen Dietrich.") : "Wähle einen Dietrich. Die großen dunklen Punkte im hellen Ring sind die Lücken."}</p>
        </div>
      </div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}

