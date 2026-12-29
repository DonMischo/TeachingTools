"use client";
/** Spiel »Galton-Wette«: Chips so auf die Fächer verteilen, wie die Kugeln fallen werden. */
import { useRef, useState } from "react";
import { usePfad } from "@/components/bausteine/oberstufe/Lernpfad";
import { flaeche, useTakt } from "@/components/bausteine/useTakt";
import { BRETTER, CHIPS, deckung, galtonPunkte, KUGELN, RUNDEN } from "@/lib/stochastik-sek2/spiele";
import { pmf } from "@/lib/stochastik-sek2/verteilung";
import { z } from "@/lib/bausteine/zahlen";

type Kugel = { weg: number[]; t: number; fach: number };
const TEMPO = 7, ABSTAND = 0.028;
const PLAN = 10;
export default function Galton() {
  const { spielEnde, best } = usePfad();
  const [nr, setNr] = useState(-1), [chips, setChips] = useState<number[]>([]), [phase, setPhase] = useState<"wette" | "faellt" | "fertig">("wette"), [punkte, setPunkte] = useState(0), [letzte, setLetzte] = useState(0);
  const bild = useRef<HTMLCanvasElement>(null), kugeln = useRef<Kugel[]>([]), zeit = useRef(0), fach = useRef<number[]>([]);
  const { n, p } = BRETTER[Math.max(0, nr)], uebrig = CHIPS - chips.reduce((a, b) => a + b, 0);
  useTakt(dt => {
    if (phase === "faellt") {
      zeit.current += dt;
      let da = 0;
      kugeln.current.forEach((k, i) => { const t = (zeit.current - i * ABSTAND) * TEMPO; if (k.t < n + 2 && t >= n + 2) fach.current[k.fach]++; k.t = t; if (t >= n + 2) da++; });
      if (da === KUGELN) {
        const q = galtonPunkte(deckung(chips, fach.current)), s = punkte + q; setLetzte(q); setPunkte(s); setPhase("fertig");
        if (nr === RUNDEN - 1) spielEnde("galton", s, `Galton-Wette: ${s} Punkte`);
      }
    }
    male();
  }, nr >= 0);
  const male = () => {
    const a = flaeche(bild.current); if (!a) return;
    const { g, b, h } = a, dx = b / (Math.max(n, PLAN) + 2), boden = h - 8, faecher = h * 0.42, dy = (h - faecher - 40) / (n + 1), X = (i: number, j: number) => b / 2 + (j - i / 2) * dx, Y = (i: number) => 34 + i * dy;
    const hg = g.createLinearGradient(0, 0, 0, h); hg.addColorStop(0, "#1b1440"); hg.addColorStop(1, "#0c0a1f"); g.fillStyle = hg; g.fillRect(0, 0, b, h);
    const oben = Math.max(0.05, ...chips.map(x => x / CHIPS), ...fach.current.map(x => x / KUGELN)) * 1.1, hoch = (v: number) => (v / oben) * (faecher - 26);
    for (let k = 0; k <= n; k++) {
      const x = X(n, k), w = dx * 0.8, c = chips[k] ?? 0, f = fach.current[k] ?? 0;
      g.fillStyle = "rgba(167,139,250,.12)"; g.fillRect(x - w / 2, boden - faecher + 10, w, faecher - 10);
      if (f) { const gr = g.createLinearGradient(0, boden - hoch(f / KUGELN), 0, boden); gr.addColorStop(0, "#fde68a"); gr.addColorStop(1, "#d97706"); g.fillStyle = gr; g.fillRect(x - w / 2, boden - hoch(f / KUGELN), w, hoch(f / KUGELN)); }
      if (c) { g.strokeStyle = "#a78bfa"; g.lineWidth = 3; g.strokeRect(x - w / 2, boden - hoch(c / CHIPS), w, hoch(c / CHIPS)); }
      if (phase === "fertig") { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, boden - hoch(pmf(n, p, k)), 4, 0, 7); g.fill(); }
      g.fillStyle = "#e9e5ff"; g.font = "700 13px system-ui"; g.textAlign = "center"; g.fillText(String(k), x, boden - 4);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { const x = X(i, j), y = Y(i); g.fillStyle = "rgba(196,181,253,.25)"; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.fillStyle = "#ddd6fe"; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill(); }
    if (phase !== "wette") for (const k of kugeln.current) {
      if (k.t < 0 || k.t >= n + 2) continue;
      const i = Math.min(n, Math.floor(k.t)), u = k.t - i, j = k.weg.slice(0, i).reduce((s, x) => s + x, 0), x0 = X(i, j), y0 = Y(i) - 8, x1 = i < n ? X(i + 1, j + k.weg[i]) : x0, y1 = i < n ? Y(i + 1) - 8 : boden - 20, v = i < n ? u : Math.min(1, u / 2 + (k.t - n > 1 ? 0.5 : 0));
      const x = x0 + (x1 - x0) * v, y = i < n ? y0 + (y1 - y0) * v * v - Math.sin(v * Math.PI) * 5 : y0 + (y1 - y0) * Math.min(1, ((k.t - n) / 2) ** 2);
      g.fillStyle = "#fbbf24"; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(x - 1.6, y - 1.8, 1.5, 0, 7); g.fill();
    }
  };
  const runde = (i: number) => { setNr(i); setChips(new Array(BRETTER[i].n + 1).fill(0)); fach.current = new Array(BRETTER[i].n + 1).fill(0); kugeln.current = []; setPhase("wette"); };
  const los = () => { fach.current = new Array(n + 1).fill(0); zeit.current = 0; kugeln.current = Array.from({ length: KUGELN }, () => { const weg = Array.from({ length: n }, () => (Math.random() < p ? 1 : 0)); return { weg, t: -1, fach: weg.reduce<number>((a, b) => a + b, 0) }; }); setPhase("faellt"); };
  if (nr < 0) return <div className="flex flex-col items-start gap-3"><p className="text-sm">An jedem Nagel springt die Kugel mit der Wahrscheinlichkeit p nach rechts. Leg deine Chips so, wie du die Verteilung erwartest. Je besser sich Wette und Kugeln decken, desto mehr Punkte: ab 60 % Deckung beginnt es, ab 90 % gibt es alle 20.</p><button type="button" className="btn-primary" onClick={() => { setPunkte(0); runde(0); }}>Zum Brett</button></div>;
  const setze = (k: number, d: number) => setChips(chips.map((x, i) => (i === k ? Math.max(0, x + d) : x)));
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap gap-x-5 font-bold"><span>Brett {nr + 1} von {RUNDEN}: n = {n}, p = {z(p)}</span><span>{punkte} Punkte</span><span className="text-accent">Noch {uebrig} Chips</span></div>
    <canvas ref={bild} role="img" aria-label={`Galtonbrett mit ${n} Reihen`} className="h-[min(56vh,440px)] w-full rounded-xl" />
    {phase === "wette" && <><div className="flex flex-wrap justify-center gap-2">{chips.map((c, k) => <div key={k} className="flex flex-col items-center gap-1 rounded-xl border border-line bg-page p-2"><span className="text-xs text-muted">Fach {k}</span><b className="tabular-nums">{c}</b><div className="flex gap-1"><button type="button" className="btn-secondary px-2 py-1" aria-label={`Chip von Fach ${k} nehmen`} disabled={!c} onClick={() => setze(k, -1)}>−</button><button type="button" className="btn-secondary px-2 py-1" aria-label={`Chip auf Fach ${k}`} disabled={!uebrig} onClick={() => setze(k, 1)}>+</button></div></div>)}</div>
      <button type="button" className="btn-primary self-center" disabled={uebrig > 0} onClick={los}>{uebrig ? `Erst alle Chips setzen (${uebrig} übrig)` : `${KUGELN} Kugeln fallen lassen`}</button></>}
    {phase === "fertig" && <div role="status" className="flex flex-wrap items-center gap-3"><p><b>{z(deckung(chips, fach.current) * 100, 0)} % Deckung: {letzte} von 20 Punkten.</b> Weiße Punkte: So sagt es die Formel von Bernoulli voraus.</p>
      {nr < RUNDEN - 1 ? <button type="button" className="btn-primary" onClick={() => runde(nr + 1)}>Nächstes Brett</button> : <><b className="text-accent">{punkte} von 100. Bestwert: {best.galton ?? punkte}</b><button type="button" className="btn-primary" onClick={() => { setPunkte(0); runde(0); }}>Noch einmal</button></>}</div>}
  </div>;
}
