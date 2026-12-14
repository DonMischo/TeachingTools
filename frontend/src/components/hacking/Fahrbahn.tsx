"use client";
/**
 * Fahrwerk des Daten-Käfers: fährt auf einem Netz aus waagerechten und senkrechten Bahnen
 * (Platine oder Raum eines Bauteils). Pfeiltasten/WASD lenken, ein Klick auf ein Ziel fährt dorthin,
 * E oder Enter betritt, was am Haltepunkt liegt. Bewegung, Kamera und Parallaxe laufen direkt am DOM,
 * damit React nicht in jedem Bild neu rechnet.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { kamera, nachbarIn, richtungVon, weg, weglaenge, type Netz, type Richtung } from "@/lib/hacking/platine";

const TEMPO = 470;          // Einheiten pro Sekunde
const WINKEL: Record<Richtung, number> = { hoch: 0, rechts: 90, runter: 180, links: 270 };
const GEGEN: Record<Richtung, Richtung> = { hoch: "runter", runter: "hoch", links: "rechts", rechts: "links" };

export function Kaefer() {
  return (
    <g filter="url(#hx-bloom)">
      <circle r={34} fill="#19f0e6" opacity={0.1} className="hx-blink" />
      {[-1, 1].map(s => [-9, 2, 13].map((y, n) => (
        <path key={`${s}${n}`} d={`M${s * 8},${y} l${s * 14},${n === 1 ? 4 : n === 0 ? -9 : 9} l${s * 7},${n === 1 ? 0 : n === 0 ? -5 : 5}`} stroke="#19f0e6" strokeWidth={2.4} fill="none" strokeLinecap="round" className="hx-bein" style={{ animationDelay: `${(n + (s > 0 ? 1 : 0)) * -0.12}s` }} />
      )))}
      <ellipse cx={0} cy={3} rx={12} ry={17} fill="#06242b" stroke="#19f0e6" strokeWidth={2.6} />
      <circle cx={0} cy={-15} r={8} fill="#06242b" stroke="#19f0e6" strokeWidth={2.4} />
      <circle cx={-3.4} cy={-17} r={2.2} fill="#ff3b5c" /><circle cx={3.4} cy={-17} r={2.2} fill="#ff3b5c" />
      <path d="M-3,-22 l-6,-10 M3,-22 l6,-10" stroke="#19f0e6" strokeWidth={2} strokeLinecap="round" />
      <path d="M-6 0h12M-6 8h12" stroke="#19f0e6" opacity={0.6} strokeWidth={1.6} />
      <circle cx={0} cy={4} r={4} fill="#e9ffff" className="hx-blink" />
    </g>
  );
}

export type FahrbahnProps = {
  netz: Netz; breite: number; hoehe: number;
  /** Bildausschnitt der Kamera (Weltkoordinaten) und Luft über den Rand hinaus */
  vb: number; vh: number; luft: number;
  start: string;
  label: string;
  tiefe?: ReactNode;
  brett: ReactNode;
  ziele: (fahre: (id: string) => void, halt: string | null) => ReactNode;
  vorne?: ReactNode;
  /** Punkte für die kleine Übersichtskarte (ohne: keine Karte) */
  mini?: { x: number; y: number; farbe: string }[];
  info: (halt: string | null) => ReactNode;
  betretbar: (id: string) => boolean;
  onBetreten: (id: string) => void;
  /** Meldet jeden neuen Haltepunkt (null = unterwegs). */
  onHalt?: (id: string | null) => void;
};

export default function Fahrbahn({ netz, breite, hoehe, vb, vh, luft, start, label, tiefe, brett, ziele, vorne, mini, info, betretbar, onBetreten, onHalt }: FahrbahnProps) {
  const startId = netz.knoten.has(start) ? start : netz.knoten.keys().next().value!;
  const svg = useRef<SVGSVGElement>(null);
  const bug = useRef<SVGGElement>(null);
  const bugDreh = useRef<SVGGElement>(null);
  const tiefeRef = useRef<SVGGElement>(null);
  const vorneRef = useRef<SVGGElement>(null);
  const routeLinie = useRef<SVGPolylineElement>(null);
  const miniBug = useRef<SVGCircleElement>(null);
  const miniKam = useRef<SVGRectElement>(null);
  const feld = useRef<HTMLDivElement>(null);
  const [halt, setHalt] = useState<string | null>(startId);
  const haltRef = useRef<string | null>(startId);

  const s = useRef({
    a: startId, b: null as string | null, t: 0, kopf: "runter" as Richtung, winkel: 180,
    route: [] as string[], gehalten: [] as Richtung[], cam: { x: 0, y: 0 },
  });

  const setzeHalt = useCallback((id: string | null) => { if (haltRef.current !== id) { haltRef.current = id; setHalt(id); } }, []);

  const fahre = useCallback((id: string) => {
    const z = s.current;
    z.gehalten = [];
    if (!z.b) {
      z.route = weg(netz, z.a, id);
      // Schon da: gleich betreten
      if (z.a === id && betretbar(id)) onBetreten(id);
    } else {
      const A = netz.knoten.get(z.a)!, B = netz.knoten.get(z.b)!;
      const L = Math.abs(A.x - B.x) + Math.abs(A.y - B.y);
      const vor = L * (1 - z.t) + weglaenge(netz, z.b, weg(netz, z.b, id));
      const zurueck = L * z.t + weglaenge(netz, z.a, weg(netz, z.a, id));
      if (zurueck < vor) { [z.a, z.b] = [z.b, z.a]; z.t = 1 - z.t; z.kopf = richtungVon(netz.knoten.get(z.a)!, netz.knoten.get(z.b!)!); }
      z.route = weg(netz, z.b!, id);
    }
    if (haltRef.current && z.route.length) setzeHalt(null);
  }, [netz, setzeHalt, betretbar, onBetreten]);

  useEffect(() => {
    const z = s.current;
    const k0 = netz.knoten.get(z.a)!;
    z.cam = kamera(k0, vb, vh, luft, breite, hoehe);
    let letzte = performance.now();
    let id = 0;
    const bild = (jetzt: number) => {
      const dt = Math.min(0.05, (jetzt - letzte) / 1000);
      letzte = jetzt;
      const halte = z.gehalten[z.gehalten.length - 1];
      if (z.b && !z.route.length && halte && halte === GEGEN[z.kopf]) { [z.a, z.b] = [z.b, z.a]; z.t = 1 - z.t; z.kopf = halte; }
      let rest = TEMPO * dt;
      let guard = 0;
      while (rest > 0 && guard++ < 20) {
        if (!z.b) {
          let ziel: string | null = null;
          if (z.route.length) ziel = z.route.shift()!;
          else if (halte) ziel = nachbarIn(netz, z.a, halte);
          if (!ziel) break;
          z.b = ziel; z.t = 0; z.kopf = richtungVon(netz.knoten.get(z.a)!, netz.knoten.get(ziel)!);
          setzeHalt(null);
        }
        const A = netz.knoten.get(z.a)!, B = netz.knoten.get(z.b)!;
        const L = Math.abs(A.x - B.x) + Math.abs(A.y - B.y);
        const bis = L * (1 - z.t);
        if (rest >= bis) { rest -= bis; z.a = z.b; z.b = null; z.t = 0; } else { z.t += rest / L; rest = 0; }
      }
      if (!z.b) {
        const weiter = z.route.length > 0 || (halte && nachbarIn(netz, z.a, halte));
        if (!weiter) setzeHalt(z.a);
      }
      const A = netz.knoten.get(z.a)!, B = z.b ? netz.knoten.get(z.b)! : A;
      const x = A.x + (B.x - A.x) * z.t, y = A.y + (B.y - A.y) * z.t;
      let d = WINKEL[z.kopf] - z.winkel;
      d = ((d + 540) % 360) - 180;
      z.winkel += d * Math.min(1, dt * 16);
      bug.current?.setAttribute("transform", `translate(${x.toFixed(1)},${y.toFixed(1)})`);
      bugDreh.current?.setAttribute("transform", `rotate(${z.winkel.toFixed(1)})`);
      const ziel = kamera({ x, y }, vb, vh, luft, breite, hoehe);
      const f = 1 - Math.exp(-dt * 5);
      z.cam.x += (ziel.x - z.cam.x) * f; z.cam.y += (ziel.y - z.cam.y) * f;
      svg.current?.setAttribute("viewBox", `${z.cam.x.toFixed(1)} ${z.cam.y.toFixed(1)} ${vb} ${vh}`);
      tiefeRef.current?.setAttribute("transform", `translate(${(z.cam.x * 0.45).toFixed(1)},${(z.cam.y * 0.45).toFixed(1)})`);
      vorneRef.current?.setAttribute("transform", `translate(${(-z.cam.x * 0.35).toFixed(1)},${(-z.cam.y * 0.35).toFixed(1)})`);
      if (routeLinie.current) {
        const pts = z.route.length || z.b ? [[x, y], ...(z.b ? [[B.x, B.y]] : []), ...z.route.map(r => { const q = netz.knoten.get(r)!; return [q.x, q.y]; })] : [];
        routeLinie.current.setAttribute("points", pts.map(p => p.join(",")).join(" "));
      }
      miniBug.current?.setAttribute("cx", x.toFixed(0)); miniBug.current?.setAttribute("cy", y.toFixed(0));
      miniKam.current?.setAttribute("x", z.cam.x.toFixed(0)); miniKam.current?.setAttribute("y", z.cam.y.toFixed(0));
      id = requestAnimationFrame(bild);
    };
    id = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(id);
  }, [netz, setzeHalt, vb, vh, luft, breite, hoehe]);

  useEffect(() => { feld.current?.focus({ preventScroll: true }); }, []);
  const haltMelden = useRef(onHalt);
  haltMelden.current = onHalt;
  useEffect(() => { haltMelden.current?.(halt); }, [halt]);

  const taste = (e: React.KeyboardEvent, runter: boolean) => {
    const m: Record<string, Richtung> = { ArrowUp: "hoch", w: "hoch", W: "hoch", ArrowDown: "runter", s: "runter", S: "runter", ArrowLeft: "links", a: "links", A: "links", ArrowRight: "rechts", d: "rechts", D: "rechts" };
    const r = m[e.key];
    if (r) {
      e.preventDefault();
      const z = s.current;
      if (runter) { if (!z.gehalten.includes(r)) { z.gehalten.push(r); z.route = []; if (!z.b) { const nb = nachbarIn(netz, z.a, r); if (nb) z.route = [nb]; } } } else z.gehalten = z.gehalten.filter(x => x !== r);
      return;
    }
    if (runter && (e.key === "Enter" || e.key === " " || e.key === "e" || e.key === "E") && haltRef.current && betretbar(haltRef.current) && e.target === e.currentTarget) {
      e.preventDefault();
      onBetreten(haltRef.current);
    }
  };
  const richtung = (r: Richtung) => { const z = s.current; z.route = []; z.gehalten = [r]; if (!z.b) { const nb = nachbarIn(netz, z.a, r); if (nb) z.route = [nb]; } setTimeout(() => { s.current.gehalten = s.current.gehalten.filter(x => x !== r); }, 260); };

  return (
    <div className="flex flex-col gap-3">
      <div ref={feld} tabIndex={0} className="hx-platine relative outline-none" onKeyDown={e => taste(e, true)} onKeyUp={e => taste(e, false)} aria-label={label}>
        <svg ref={svg} viewBox={`0 0 ${vb} ${vh}`} className="hx-netz" style={{ aspectRatio: `${vb} / ${vh}` }} role="group" aria-label={label} onMouseDown={() => feld.current?.focus({ preventScroll: true })}>
          <defs>
            <filter id="hx-bloom" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <filter id="hx-bloom-stark" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="8" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <linearGradient id="hx-pcb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#06303a" /><stop offset="0.5" stopColor="#05242c" /><stop offset="1" stopColor="#042027" /></linearGradient>
          </defs>
          {tiefe && <g ref={tiefeRef}>{tiefe}</g>}
          {brett}
          <polyline ref={routeLinie} fill="none" stroke="#ffffff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" className="hx-paket" opacity={0.85} filter="url(#hx-bloom)" />
          {ziele(fahre, halt)}
          <g ref={bug} pointerEvents="none"><g ref={bugDreh}><Kaefer /></g></g>
          {vorne && <g ref={vorneRef} pointerEvents="none">{vorne}</g>}
        </svg>
        <div className="hx-vignette" aria-hidden />
        {mini && (
          <svg className="hx-mini" viewBox={`0 0 ${breite} ${hoehe}`} aria-hidden>
            <rect x={0} y={0} width={breite} height={hoehe} rx={30} fill="#02161b" stroke="#19f0e6" strokeWidth={14} />
            {netz.kanten.map(k => { const p = netz.knoten.get(k.a)!, q = netz.knoten.get(k.b)!; return <line key={k.id} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={k.bus ? "#ffd166" : "#19f0e6"} strokeWidth={k.bus ? 10 : 14} opacity={0.5} />; })}
            {mini.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={40} fill={p.farbe} />)}
            <rect ref={miniKam} width={vb} height={vh} fill="none" stroke="#fff" strokeWidth={12} opacity={0.8} />
            <circle ref={miniBug} r={52} fill="#ff3b5c" stroke="#fff" strokeWidth={10} />
          </svg>
        )}
      </div>
      {info(halt)}
      <div className="flex gap-1 justify-center sm:hidden" role="group" aria-label="Steuerkreuz">
        {([["hoch", "↑"], ["links", "←"], ["runter", "↓"], ["rechts", "→"]] as [Richtung, string][]).map(([r, t]) => <button key={r} className="hx-btn px-5" onPointerDown={() => richtung(r)} aria-label={r}>{t}</button>)}
      </div>
    </div>
  );
}
