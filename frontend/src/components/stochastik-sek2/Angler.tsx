"use client";
/** Spiel »Intervall-Angler«: das schmalste Netz, das mindestens 95 % der Fische fängt. Jeder Fisch ist eine Versuchsreihe. */
import { useMemo, useState } from "react";
import { usePfad } from "@/components/bausteine/oberstufe/Lernpfad";
import { useTakt } from "@/components/bausteine/useTakt";
import { Wuerfel } from "@/lib/bausteine/oberstufe/aufgabe";
import { anglerPunkte, fang, RUNDEN, see, type See } from "@/lib/stochastik-sek2/spiele";
import { mu, sigma, ziehe } from "@/lib/stochastik-sek2/verteilung";
import { z } from "@/lib/bausteine/zahlen";

const W = 900, H = 330, FISCHE = 100;
const FARBEN = ["#fb923c", "#facc15", "#f472b6", "#a3e635", "#38bdf8"];
export default function Angler() {
  const { spielEnde, best } = usePfad();
  const [s, setS] = useState<See | null>(null), [nr, setNr] = useState(0), [a, setA] = useState(0), [b, setB] = useState(0), [fische, setFische] = useState<number[] | null>(null), [t, setT] = useState(0), [punkte, setPunkte] = useState(0);
  const lo = Math.min(a, b), hi = Math.max(a, b), da = !!fische && t >= 1;
  useTakt(dt => setT(x => Math.min(1, x + dt / 2.2)), !!fische && !da);
  // Die Achse zeigt absichtlich mehr als den Berg, damit sie die Lösung nicht verrät
  const [von, bis] = useMemo<[number, number]>(() => { if (!s) return [0, 1]; const m = mu(s.n, s.p), g = sigma(s.n, s.p); return [Math.max(0, Math.floor(m - 7 * g)), Math.min(s.n, Math.ceil(m + 8 * g))]; }, [s]);
  const X = (k: number) => 40 + ((k - von) / (bis - von)) * (W - 80), schritt = [1, 2, 5, 10, 20, 50].find(x => (bis - von) / x <= 14) ?? 100;
  const runde = (i: number) => { const n = see(new Wuerfel(Math.floor(Math.random() * 1e9)), i); setS(n); setNr(i); setFische(null); setT(0); const g = sigma(n.n, n.p), m = mu(n.n, n.p), l = Math.max(0, Math.floor(m - 7 * g)), r = Math.min(n.n, Math.ceil(m + 8 * g)); setA(Math.round(l + (r - l) * 0.2)); setB(Math.round(l + (r - l) * 0.4)); };
  if (!s) return <div className="flex flex-col items-start gap-3"><p className="text-sm">Jeder Fisch ist eine ganze Versuchsreihe und schwimmt dort, wo ihre Trefferzahl steht. Du kennst n und p. Spann das Netz so, dass mindestens 95 % aller Fische hineinschwimmen, aber nicht breiter als nötig. Rechnen lohnt sich.</p><button type="button" className="btn-primary" onClick={() => { setPunkte(0); runde(0); }}>In See stechen</button></div>;
  const f = fang(s, lo, hi), p = anglerPunkte(s, lo, hi), wirf = () => { const q = punkte + p; setFische(Array.from({ length: FISCHE }, () => ziehe(s.n, s.p))); setT(0); setPunkte(q); if (nr === RUNDEN - 1) spielEnde("angler", q, `Intervall-Angler: ${q} Punkte`); };
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap gap-x-5 font-bold"><span>Fahrt {nr + 1} von {RUNDEN}</span><span className="text-accent">n = {s.n}, p = {z(s.p)}</span><span>{da || !fische ? punkte : "…"} Punkte</span></div>
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl" role="img" aria-label={`See mit Netz von ${lo} bis ${hi}`}>
      <defs><linearGradient id="an-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fde4c8" /><stop offset="1" stopColor="#a7d8f0" /></linearGradient><linearGradient id="an-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#22a7c9" /><stop offset="1" stopColor="#0b3b63" /></linearGradient><pattern id="an-n" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H14M0 0V14" stroke="#fff7d6" strokeOpacity=".75" strokeWidth="1.6" /></pattern></defs>
      <rect width={W} height="80" fill="url(#an-h)" /><circle cx="780" cy="34" r="17" fill="#fff4cf" /><path d="M0 74Q120 40 230 70T470 62T700 72T900 58V90H0Z" fill="#7fa8a0" /><rect y="76" width={W} height={H - 76} fill="url(#an-w)" />
      <path d="M0 80q22 -7 45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0t45 0" fill="none" stroke="#dff6ff" strokeOpacity=".7" strokeWidth="2.5" />
      {[90, 260, 430, 640, 820].map((x, i) => <path key={x} d={`M${x} ${H - 34}q${i % 2 ? 14 : -14} -30 0 -56q${i % 2 ? -12 : 12} -22 2 -42`} fill="none" stroke="#2f8f6b" strokeOpacity=".55" strokeWidth="7" strokeLinecap="round" />)}
      {/* Boot über der Mitte des Netzes */}
      <g transform={`translate(${(X(lo) + X(hi)) / 2} 74)`}><path d="M-46 -6H46L34 12H-34Z" fill="#9a3412" /><path d="M-46 -6H46L43 0H-43Z" fill="#f8fafc" /><rect x="-12" y="-24" width="26" height="18" rx="3" fill="#f1f5f9" /><rect x="-7" y="-19" width="8" height="8" fill="#0891b2" /><path d="M20 -6V-48" stroke="#78350f" strokeWidth="3" /><path d="M20 -48L40 -39L20 -32Z" fill="#e11d48" /></g>
      <path d={`M${(X(lo) + X(hi)) / 2 - 36} 84L${X(lo - 0.5)} 118V${H - 40}H${X(hi + 0.5)}V118L${(X(lo) + X(hi)) / 2 + 36} 84Z`} fill="url(#an-n)" stroke="#fff7d6" strokeWidth="3" strokeLinejoin="round" />
      {fische?.map((k, i) => { const u = Math.min(1, Math.max(0, t * 1.5 - (i / FISCHE) * 0.5)), e = 1 - (1 - u) ** 3, rechts = i % 2 === 0, x0 = rechts ? -40 : W + 40, x = x0 + (X(k) - x0) * e, hoehe = 128 + ((i * 37) % 150), y = hoehe + Math.sin(u * 9 + i) * 5 * (1 - u), drin = k >= lo && k <= hi, weg = da && !drin; return <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${rechts ? 1 : -1} 1)`} opacity={weg ? 0.95 : 1}><path d="M-11 0L-21 -7V7Z" fill={weg ? "#94a3b8" : FARBEN[i % 5]} /><ellipse rx="13" ry="7.5" fill={weg ? "#94a3b8" : FARBEN[i % 5]} /><circle cx="7" cy="-1.5" r="1.8" fill="#0f172a" /></g>; })}
      <g fill="#fff" fontSize="14" fontWeight="700" textAnchor="middle"><path d={`M40 ${H - 26}H${W - 40}`} stroke="#fff" strokeOpacity=".7" strokeWidth="2" />{Array.from({ length: Math.floor((bis - Math.ceil(von / schritt) * schritt) / schritt) + 1 }, (_, i) => Math.ceil(von / schritt) * schritt + i * schritt).map(k => <g key={k}><path d={`M${X(k)} ${H - 30}v8`} stroke="#fff" strokeWidth="2" /><text x={X(k)} y={H - 7}>{k}</text></g>)}</g>
    </svg>
    {!fische && <><div className="flex flex-wrap items-end gap-4">{([["Netz von", a, setA], ["Netz bis", b, setB]] as const).map(([name, w, setze]) => <label key={name} className="flex min-w-48 flex-1 flex-col gap-1 text-sm font-bold"><span className="flex items-center justify-between">{name}<input className="input w-24" type="number" aria-label={`${name} (Zahl)`} min={0} max={s.n} value={w} onChange={e => setze(Math.max(0, Math.min(s.n, Math.round(Number(e.target.value) || 0))))} /></span><input type="range" aria-label={name} min={von} max={bis} value={w} onChange={e => setze(Number(e.target.value))} className="w-full accent-[var(--accent)]" /></label>)}</div>
      <button type="button" className="btn-primary self-center" onClick={wirf}>Netz auswerfen</button></>}
    {da && <div role="status" className="flex flex-wrap items-center gap-3"><p><b>{p} von 20 Punkten.</b> Dein Netz [{lo}; {hi}] fängt auf lange Sicht {z(f * 100, 1)} % (heute {fische.filter(k => k >= lo && k <= hi).length} von 100). {f < 0.95 ? "Zu schmal." : hi - lo > s.best[1] - s.best[0] ? "Sicher, aber breiter als nötig." : "Schmaler geht es nicht."} Bestes Netz: [{s.best[0]}; {s.best[1]}]. Die σ-Regel sagt: {z(mu(s.n, s.p) - 1.96 * sigma(s.n, s.p), 1)} bis {z(mu(s.n, s.p) + 1.96 * sigma(s.n, s.p), 1)}.</p>
      {nr < RUNDEN - 1 ? <button type="button" className="btn-primary" onClick={() => runde(nr + 1)}>Nächste Fahrt</button> : <><b className="text-accent">{punkte} von 100. Bestwert: {best.angler ?? punkte}</b><button type="button" className="btn-primary" onClick={() => { setPunkte(0); runde(0); }}>Noch einmal</button></>}</div>}
  </div>;
}
