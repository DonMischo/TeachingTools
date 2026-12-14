"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { amZiel, bewege, erzeuge, punkteLab, RADIUS, STUFEN } from "@/lib/hacking/labyrinth";
import { markiere } from "@/lib/hacking/fortschritt";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const RICHTUNG: Record<string, [number, number]> = {
  ArrowUp: [0, -1], w: [0, -1], W: [0, -1], ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
};

export default function Labyrinth({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const st = STUFEN[stufe];
  const lab = useMemo(() => erzeuge(zufall(seed + stufe * 23), st.w, st.h), [seed, stufe, st]);
  const [rest, setRest] = useState(st.zeit);
  const [gesammelt, setGesammelt] = useState<number[]>([]);
  const [punkte, setPunkte] = useState(0);
  const [allesGesammelt, setAllesGesammelt] = useState(true);
  const { erg, melde } = useEnde(onEnde);
  const kugel = useRef<SVGCircleElement>(null);
  const spur = useRef<SVGPolylineElement>(null);
  const pos = useRef<[number, number]>([0.5, 0.5]);
  const gedrueckt = useRef(new Set<string>());
  const z = useRef({ rest: st.zeit, gesammelt: [] as number[], fertig: false });

  useEffect(() => {
    pos.current = [0.5, 0.5];
    z.current = { rest: st.zeit, gesammelt: [], fertig: false };
    setRest(st.zeit); setGesammelt([]);
    const punkteSpur: string[] = [];
    let letzt = performance.now(), id = 0, tick = 0;
    const bild = (t: number) => {
      const dt = Math.min(0.05, (t - letzt) / 1000);
      letzt = t;
      if (z.current.fertig) return;
      let dx = 0, dy = 0;
      for (const k of gedrueckt.current) { const r = RICHTUNG[k]; if (r) { dx += r[0]; dy += r[1]; } }
      pos.current = bewege(pos.current, dx, dy, dt, lab);
      const [x, y] = pos.current;
      kugel.current?.setAttribute("cx", x.toFixed(3)); kugel.current?.setAttribute("cy", y.toFixed(3));
      if ((tick++ & 3) === 0 && (dx || dy)) { punkteSpur.push(`${x.toFixed(2)},${y.toFixed(2)}`); if (punkteSpur.length > 60) punkteSpur.shift(); spur.current?.setAttribute("points", punkteSpur.join(" ")); }
      lab.kristalle.forEach(([kx, ky], i) => {
        if (!z.current.gesammelt.includes(i) && Math.hypot(kx - x, ky - y) < 0.4) { z.current.gesammelt = [...z.current.gesammelt, i]; setGesammelt(z.current.gesammelt); }
      });
      z.current.rest = Math.max(0, z.current.rest - dt);
      if ((tick & 7) === 0) setRest(z.current.rest);
      if (amZiel(pos.current, lab)) { z.current.fertig = true; setRest(z.current.rest); zielRef.current(); return; }
      if (z.current.rest <= 0) { z.current.fertig = true; setRest(0); return; }
      id = requestAnimationFrame(bild);
    };
    id = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(id);
  }, [lab, st]);

  // Ziel erreicht: die Bildschleife ruft immer die aktuelle Auswertung (mit frischem Stand) auf
  const zielRef = useRef<() => void>(() => {});
  useEffect(() => {
    zielRef.current = () => {
      const k = z.current.gesammelt.length;
      const p = punkte + punkteLab(stufe, z.current.rest, k);
      const alle = allesGesammelt && k === lab.kristalle.length;
      setPunkte(p);
      if (stufe === STUFEN.length - 1) { if (alle) markiere("labyrinth-kristalle"); melde(true, p, "Alle drei Labyrinthe durchquert."); return; }
      setAllesGesammelt(alle);
      setStufe(stufe + 1);
    };
  });
  useEffect(() => { if (rest <= 0 && !erg) melde(false, 0, `Die Zeit ist um – Labyrinth ${stufe + 1} nicht geschafft.`); }, [rest, erg, melde, stufe]);

  useEffect(() => {
    const runter = (e: KeyboardEvent) => { if (RICHTUNG[e.key]) { e.preventDefault(); gedrueckt.current.add(e.key); } };
    const hoch = (e: KeyboardEvent) => { gedrueckt.current.delete(e.key); };
    const weg = () => gedrueckt.current.clear();
    window.addEventListener("keydown", runter); window.addEventListener("keyup", hoch); window.addEventListener("blur", weg);
    return () => { window.removeEventListener("keydown", runter); window.removeEventListener("keyup", hoch); window.removeEventListener("blur", weg); };
  }, []);

  const knopf = (k: string, t: string) => (
    <button className="hx-btn px-5 py-3 select-none touch-none" aria-label={t}
      onPointerDown={() => gedrueckt.current.add(k)} onPointerUp={() => gedrueckt.current.delete(k)} onPointerLeave={() => gedrueckt.current.delete(k)} onPointerCancel={() => gedrueckt.current.delete(k)}>{t}</button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>LABYRINTH {stufe + 1}/3 ({st.w}×{st.h})</span><span>ZEIT {Math.ceil(rest)} s</span><span>KRISTALLE {gesammelt.length}/{lab.kristalle.length}</span><span>PUNKTE {punkte}</span></div>
      <div className={`hx-zeit ${rest < 15 ? "gefahr" : ""}`}><i style={{ width: `${(rest / st.zeit) * 100}%` }} /></div>
      <svg viewBox={`-0.3 -0.3 ${st.w + 0.6} ${st.h + 0.6}`} className="w-full max-w-3xl hx-box" role="img" aria-label="Labyrinth: Impuls links oben, Ausgang rechts unten">
        <rect x={st.w - 1} y={st.h - 1} width={1} height={1} fill="#7dff9a" opacity={0.25} className="hx-blink" />
        <text x={st.w - 0.5} y={st.h - 0.38} textAnchor="middle" fontSize={0.45}>⏏</text>
        {lab.waende.map((w, i) => <rect key={i} x={w.x} y={w.y} width={w.b} height={w.h} fill="var(--hx)" opacity={0.85} rx={0.04} />)}
        {lab.kristalle.map(([x, y], i) => !gesammelt.includes(i) && <text key={i} x={x} y={y + 0.15} textAnchor="middle" fontSize={0.42} className="hx-blink">💎</text>)}
        <polyline ref={spur} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={0.06} strokeLinecap="round" strokeLinejoin="round" />
        <circle ref={kugel} cx={0.5} cy={0.5} r={RADIUS} fill="#fff" stroke="var(--hx)" strokeWidth={0.06} />
      </svg>
      <div className="flex flex-col items-center gap-1 sm:hidden" aria-label="Steuerkreuz">
        {knopf("ArrowUp", "↑")}
        <div className="flex gap-1">{knopf("ArrowLeft", "←")}{knopf("ArrowDown", "↓")}{knopf("ArrowRight", "→")}</div>
      </div>
      <p className="text-xs opacity-75">Pfeiltasten oder WASD halten. Diagonal geht auch, wenn du zwei Tasten drückst.</p>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} extra={<p className="text-sm opacity-85">Dieses Labyrinth hat genau einen Weg zwischen je zwei Feldern – ein Rechner baut es mit Tiefensuche: so lange in zufällige Richtungen graben, bis es nicht weitergeht, dann zurück zur letzten Abzweigung.</p>} />}
    </div>
  );
}
