"use client";
/** Spiel »Staudamm«: Aus der Zuflussrate abschätzen, wann die bestellte Menge dazugekommen ist. */
import { useState } from "react";
import Plot, { FARBE } from "@/components/bausteine/oberstufe/Plot";
import { usePfad } from "@/components/bausteine/oberstufe/Lernpfad";
import { useTakt } from "@/components/bausteine/useTakt";
import { dammPunkte, runden, type Zufluss } from "@/lib/analysis/spiele";
import { Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";
import { z } from "@/lib/bausteine/zahlen";

const ENDE = 10, TEMPO = 0.9;
export default function Staudamm() {
  const { spielEnde, best } = usePfad();
  const [r, setR] = useState<Zufluss[] | null>(null), [i, setI] = useState(0), [t, setT] = useState(0), [phase, setPhase] = useState<"bereit" | "laeuft" | "zu">("bereit"), [punkte, setPunkte] = useState<number[]>([]);
  const zu = (jetzt: number) => {
    if (!r || phase !== "laeuft") return;
    const p = [...punkte, dammPunkte(r[i].R(jetzt), r[i].ziel)];
    setPunkte(p); setPhase("zu");
    if (i === r.length - 1) { const s = p.reduce((a, b) => a + b, 0); spielEnde("staudamm", s, `Staudamm: ${s} Punkte`); }
  };
  useTakt(dt => { const n = Math.min(ENDE, t + dt * TEMPO); setT(n); if (n >= ENDE) zu(n); }, phase === "laeuft");
  const neu = () => { setR(runden(new Wuerfel(Math.floor(Math.random() * 1e9)))); setI(0); setT(0); setPunkte([]); setPhase("bereit"); };
  const summe = punkte.reduce((a, b) => a + b, 0);
  if (!r) return <div className="flex flex-col items-start gap-3"><p className="text-sm">Fünf Runden. Über dem See liegt Nebel, den Wasserstand siehst du nicht. Du siehst nur die Kurve der Zuflussrate. Ein Kästchen mit Breite 1 und Höhe 1 ist eine Einheit Wasser. Überleg in Ruhe, wann du das Tor schließen musst, und starte dann.</p><button type="button" className="btn-primary" onClick={neu}>Schicht beginnen</button></div>;
  const s = r[i], ist = s.R(t), offen = phase !== "zu", fertig = !offen && i === r.length - 1;
  const hoch = (v: number) => 176 - 118 * Math.max(-0.06, Math.min(1.12, v / (s.ziel * 1.35)));
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-bold"><span>Runde {i + 1} von 5: {s.name}</span><span className="text-accent">Bestellt: {z(s.ziel, 1)} Einheiten</span><span className="tabular-nums">{summe} Punkte</span></div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Plot label="Zuflussrate" hoehe={300} x={[0, ENDE]} y={[-5, 6]} xName="t" yName="Zufluss" kurven={[{ f: s.r, farbe: FARBE.blau, breite: 4 }]} flaechen={offen ? [] : [{ f: x => Math.max(0, s.r(x)), a: 0, b: t }, { f: x => Math.min(0, s.r(x)), a: 0, b: t, farbe: FARBE.minus }]}>
        {ax => <line x1={ax.sx(t)} x2={ax.sx(t)} y1={0} y2={ax.H} stroke={FARBE.gelb} strokeWidth={3} />}
      </Plot>
      <svg viewBox="0 0 400 240" role="img" aria-label={offen ? "Stausee im Nebel" : `Stausee mit ${z(ist, 1)} Einheiten`} className="w-full rounded-xl">
        <defs><linearGradient id="sd-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7dd3fc" /><stop offset="1" stopColor="#fde7c7" /></linearGradient><linearGradient id="sd-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#38bdf8" /><stop offset="1" stopColor="#075985" /></linearGradient><filter id="sd-n"><feGaussianBlur stdDeviation="14" /></filter></defs>
        <rect width="400" height="240" fill="url(#sd-h)" /><circle cx="330" cy="44" r="18" fill="#fff7d6" />
        <path d="M0 110L50 50L95 96L150 30L215 105L270 62L330 112L400 76V240H0Z" fill="#94a9b8" /><path d="M150 30l-18 21 12-4 8 8 9-9 8 4z M50 50l-13 15 10-3 8 6 8-6z" fill="#fff" /><path d="M0 140L70 96L140 146L210 118L280 150V240H0Z" fill="#5f8a6a" />
        <path d="M0 150Q60 186 120 188H292V240H0Z" fill="#6b5844" />
        <path d={`M0 ${offen ? 120 : hoch(ist)}H292V186H120Q60 186 0 150Z`} fill="url(#sd-w)" style={{ transition: offen ? undefined : "d 1.2s ease-out" }} />
        <path d="M284 42H312L346 240H284Z" fill="#cbd5e1" /><path d="M284 42H312L316 62H284Z" fill="#94a3b8" /><path d="M290 80H319M290 120H326M290 160H333M290 200H340" stroke="#94a3b8" strokeWidth="2" />
        {phase === "laeuft" && s.r(t) < 0 && <path d="M322 150Q352 158 362 240H340Z" fill="#e0f2fe" />}
        {!offen && <><path d={`M0 ${hoch(s.ziel)}H284`} stroke="#dc2626" strokeWidth="3" strokeDasharray="8 5" /><text x="8" y={hoch(s.ziel) - 6} fontSize="13" fontWeight="800" fill="#991b1b">bestellt</text></>}
        {offen && <g filter="url(#sd-n)" fill="#f1f5f9"><ellipse cx="80" cy="150" rx="130" ry="46" /><ellipse cx="210" cy="140" rx="110" ry="52" opacity=".95" /><ellipse cx="140" cy="185" rx="180" ry="40" /></g>}
      </svg>
    </div>
    {phase === "bereit" && <button type="button" className="btn-primary self-center" onClick={() => setPhase("laeuft")}>Tor auf, Uhr läuft</button>}
    {phase === "laeuft" && <button type="button" className="btn-primary self-center px-10 py-4 text-xl" onPointerDown={() => zu(t)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") zu(t); }}>🚧 Tor zu!</button>}
    {!offen && <div role="status" className="flex flex-wrap items-center gap-3"><p><b>{z(ist, 1)} statt {z(s.ziel, 1)} Einheiten: {punkte[i]} von 20 Punkten.</b> {s.satz}</p>
      {fertig ? <><b className="text-accent">Schicht zu Ende: {summe} von 100. Bestwert: {Math.max(best.staudamm ?? 0, summe)}</b><button type="button" className="btn-primary" onClick={neu}>Neue Schicht</button></> : <button type="button" className="btn-primary" onClick={() => { setI(i + 1); setT(0); setPhase("bereit"); }}>Nächste Runde</button>}</div>}
  </div>;
}
