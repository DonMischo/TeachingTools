"use client";
/** Gemeinsames der Modellversuche: Zeitverlauf, Bühne mit Labortisch, Kurve, Thermometer, Schrift. */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTakt } from "../useTakt";

export type SzeneProps = {
  /** »Versuch starten« ist gedrückt */
  an: boolean;
  /** Versuch ist zu Ende gelaufen */
  onFertig: () => void;
};

export const klemme = (x: number) => Math.max(0, Math.min(1, x));
export const ruhig = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Ruft `ruf` auf, sobald `wahr` gilt. */
export function useWenn(wahr: boolean, ruf: () => void) {
  const jetzt = useRef(ruf);
  useEffect(() => { jetzt.current = ruf; });
  useEffect(() => { if (wahr) jetzt.current(); }, [wahr]);
}

/** Sekunden seit dem Start bis höchstens `dauer`; bei wenig Bewegung gleich am Ende. */
export function useZeit(dauer: number, an: boolean, onEnde: () => void) {
  const [t, setT] = useState(0);
  useTakt(dt => { const d = ruhig() ? dauer : dt; setT(x => Math.min(dauer, x + d)); }, an && t < dauer);
  const ende = an && t >= dauer;
  useWenn(ende, onEnde);
  return { t, ende, neu: () => setT(0) };
}

export function Buehne({ name, h, tisch, children }: { name: string; h: number; tisch?: number; children: ReactNode }) {
  const id = useId();
  return (
    <svg viewBox={`0 0 360 ${h}`} role="img" aria-label={name} data-lexi="szene" className="block w-full max-w-2xl self-center rounded-xl">
      <defs>
        <radialGradient id={`${id}w`} cx="0.5" cy="0.2" r="0.9">
          <stop offset="0" stopColor="#31465c" />
          <stop offset="1" stopColor="#0e1620" />
        </radialGradient>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a6240" />
          <stop offset="1" stopColor="#3d2a1b" />
        </linearGradient>
      </defs>
      <rect width={360} height={h} fill={`url(#${id}w)`} />
      {tisch !== undefined && (
        <g aria-hidden>
          <rect y={tisch} width={360} height={h - tisch} fill={`url(#${id}t)`} />
          <rect y={tisch} width={360} height={2} fill="#d3a97d" opacity={0.7} />
        </g>
      )}
      {children}
    </svg>
  );
}

export const Schrift = ({ x, y, children, groesse = 10, farbe = "#eef4fa", anker = "middle" }: {
  x: number; y: number; children: ReactNode; groesse?: number; farbe?: string; anker?: "start" | "middle" | "end";
}) => <text x={x} y={y} textAnchor={anker} fontSize={groesse} fontWeight={700} fill={farbe}>{children}</text>;

/** Kleines Diagramm; die Punkte liegen in 0 … 1. */
export function Kurve({ x, y, b, h, titel, linien }: {
  x: number; y: number; b: number; h: number; titel: string; linien: { farbe: string; punkte: [number, number][] }[];
}) {
  const ort = (p: [number, number]) => `${x + 5 + klemme(p[0]) * (b - 10)},${y + h - 5 - klemme(p[1]) * (h - 20)}`;
  return (
    <g aria-hidden>
      <rect x={x} y={y} width={b} height={h} rx={5} fill="#08101a" opacity={0.75} stroke="#6b829a" />
      <Schrift x={x + b / 2} y={y + 10} groesse={8} farbe="#b9cbdc">{titel}</Schrift>
      <path d={`M ${x + 5} ${y + 14} V ${y + h - 5} H ${x + b - 5}`} fill="none" stroke="#6b829a" strokeWidth={0.8} />
      {linien.map(l => <polyline key={l.farbe} points={l.punkte.map(ort).join(" ")} fill="none" stroke={l.farbe} strokeWidth={2} strokeLinejoin="round" />)}
    </g>
  );
}

export function Thermometer({ x, y, h, warm }: { x: number; y: number; h: number; warm: number }) {
  const saeule = (h - 8) * klemme(warm);
  return (
    <g aria-hidden>
      <rect x={x - 3.5} y={y} width={7} height={h} rx={3.5} fill="#f7fbff" stroke="#7f98a6" />
      <rect x={x - 1.5} y={y + h - 3 - saeule} width={3} height={saeule} fill="#e0323a" />
      <circle cx={x} cy={y + h} r={6} fill="#e0323a" stroke="#f7fbff" />
    </g>
  );
}

export function Lampe({ x, y, an }: { x: number; y: number; an: boolean }) {
  return (
    <g aria-hidden>
      <rect x={x - 2} y={0} width={4} height={y} fill="#59636e" />
      <path d={`M ${x - 9} ${y} L ${x + 9} ${y} L ${x + 22} ${y + 22} L ${x - 22} ${y + 22} Z`} fill="#9aa7b4" />
      <path d={`M ${x - 7} ${y + 2} L ${x - 17} ${y + 19}`} stroke="#e8eef4" strokeWidth={2} opacity={0.7} />
      <ellipse cx={x} cy={y + 22} rx={20} ry={5} fill={an ? "#fff3b0" : "#4a5560"} />
    </g>
  );
}
