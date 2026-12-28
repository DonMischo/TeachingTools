"use client";
/** Gemeinsames der Versuchs-Szenen: Zeitverlauf, Steuerknöpfe, Bühne, Blasen, Flamme, Schwaden, Thermometer. */
import { useEffect, useRef, useState, type ReactNode, type SVGProps } from "react";
import { GlasDefs, Labortisch } from "../Glas";
import { useTakt } from "../useTakt";

export type SzeneProps = {
  variante: string; auswahl: string;
  /** Vorhersage ist gemacht, der Versuch darf starten */
  bereit: boolean;
  /** Versuch ist durchgelaufen; `richtig` überschreibt die richtige Antwort (ausgeloste Gläser) */
  onFertig: (richtig?: number) => void;
};

export const klemme = (x: number) => Math.max(0, Math.min(1, x));
/** 0 … 1 zwischen den Zeitpunkten a und b */
export const phase = (t: number, a: number, b: number) => klemme((t - a) / (b - a));

export function useVerlauf(dauer: number, onEnde?: () => void) {
  const [t, setT] = useState(0);
  const [an, setAn] = useState(false);
  useTakt(dt => setT(x => Math.min(dauer, x + dt)), an && t < dauer);
  const ende = t >= dauer;
  const ruf = useRef(onEnde);
  useEffect(() => { ruf.current = onEnde; });
  useEffect(() => { if (ende) ruf.current?.(); }, [ende]);
  return {
    t, ende, gestartet: an || t > 0,
    start: () => { setT(0); setAn(true); },
    ueberspringen: () => { setAn(false); setT(dauer); },
    zurueck: () => { setAn(false); setT(0); },
  };
}
export type Verlauf = ReturnType<typeof useVerlauf>;

export function Steuerung({ v, bereit, children }: { v: Verlauf; bereit: boolean; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn-primary" disabled={!bereit} onClick={v.start}>
        {v.gestartet ? "↻ Noch einmal" : "▶ Versuch starten"}
      </button>
      <button type="button" className="btn-secondary" disabled={!bereit || v.ende} onClick={v.ueberspringen}>Überspringen</button>
      {children}
      {!bereit && <span className="text-sm text-muted">Gib zuerst deine Vorhersage ab.</span>}
    </div>
  );
}

export function Buehne({ name, h = 270, tisch = 232, children, ...rest }: { name: string; h?: number; tisch?: number; children: ReactNode } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox={`0 0 360 ${h}`} role="img" aria-label={name} className="block w-full max-w-2xl rounded-xl self-center" {...rest}>
      <GlasDefs />
      <defs>
        <radialGradient id="sb-dunst">
          <stop offset="0" stopColor="#fff" stopOpacity={0.95} />
          <stop offset="0.6" stopColor="#f2f6fa" stopOpacity={0.45} />
          <stop offset="1" stopColor="#f2f6fa" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="sb-glut">
          <stop offset="0" stopColor="#fff6c8" stopOpacity={0.95} />
          <stop offset="0.4" stopColor="#ffb02e" stopOpacity={0.55} />
          <stop offset="1" stopColor="#ff6a00" stopOpacity={0} />
        </radialGradient>
      </defs>
      <Labortisch b={360} h={h} tisch={tisch} />
      {children}
    </svg>
  );
}

const bruch = (x: number) => x - Math.floor(x);

/** Blasen, die beim Steigen wachsen; `menge` 0 … 1 blendet sie ein. */
export function Blasen({ t, x, b, unten, oben, zahl, tempo = 0.8, menge = 1 }: {
  t: number; x: number; b: number; unten: number; oben: number; zahl: number; tempo?: number; menge?: number;
}) {
  if (menge <= 0) return null;
  return (
    <g aria-hidden opacity={menge}>
      {Array.from({ length: zahl }, (_, i) => {
        const s = bruch(t * tempo * (0.8 + bruch(i * 0.37) * 0.5) + i * 0.618);
        const cx = x + (bruch(i * 0.755) - 0.5) * b + Math.sin(s * 9 + i) * 1.6;
        const r = 0.8 + s * 2.6 * (0.6 + bruch(i * 0.29));
        return <circle key={i} cx={cx} cy={unten - (unten - oben) * s} r={r} fill="#ffffff" fillOpacity={0.35} stroke="#5f8ea6" strokeWidth={0.7} />;
      })}
    </g>
  );
}

/** Weiche, wirbelnde Schwaden um (x, y). */
export function Schwaden({ t, x, y, breite, hoehe, menge, zahl = 16, farbe }: {
  t: number; x: number; y: number; breite: number; hoehe: number; menge: number; zahl?: number; farbe?: string;
}) {
  if (menge <= 0) return null;
  return (
    <g aria-hidden>
      {Array.from({ length: zahl }, (_, i) => {
        const s = bruch(t * 0.22 * (0.7 + bruch(i * 0.41)) + i * 0.618);
        const w = t * (0.8 + bruch(i * 0.23)) * (i % 2 ? 1 : -1) + i * 2.4;
        const cx = x + (bruch(i * 0.755) - 0.5) * breite + Math.cos(w) * 7 * s;
        const cy = y - s * hoehe + Math.sin(w) * 5;
        const r = 7 + s * 13 + bruch(i * 0.31) * 5;
        const deckt = menge * Math.sin(Math.PI * s) * 0.85;
        return farbe
          ? <circle key={i} cx={cx} cy={cy} r={r * 0.7} fill={farbe} opacity={deckt * 0.3} />
          : <circle key={i} cx={cx} cy={cy} r={r} fill="url(#sb-dunst)" opacity={deckt} />;
      })}
    </g>
  );
}

/** Flamme mit innerem Kegel; (x, y) ist ihr Fuß. */
export function Flamme({ t, x, y, h, blau = false }: { t: number; x: number; y: number; h: number; blau?: boolean }) {
  const f = 1 + 0.08 * Math.sin(t * 17) + 0.05 * Math.sin(t * 29);
  const form = (hoch: number, b: number) => `M ${x} ${y} C ${x - b} ${y - hoch * 0.15} ${x - b * 0.6} ${y - hoch * 0.55} ${x + Math.sin(t * 11) * b * 0.25} ${y - hoch * f} C ${x + b * 0.6} ${y - hoch * 0.55} ${x + b} ${y - hoch * 0.15} ${x} ${y} Z`;
  return (
    <g aria-hidden>
      <circle cx={x} cy={y - h * 0.45} r={h * 1.2} fill={blau ? "#3f7bff" : "#ffa321"} opacity={0.16} />
      <path d={form(h, h * 0.34)} fill={blau ? "#4f8dff" : "#ff9a1f"} opacity={0.85} />
      <path d={form(h * 0.55, h * 0.17)} fill={blau ? "#d7e8ff" : "#fff1a8"} />
    </g>
  );
}

export function Thermometer({ x, y, h, warm }: { x: number; y: number; h: number; warm: number }) {
  const saeule = (h - 12) * (0.2 + 0.75 * klemme(warm));
  return (
    <g aria-hidden>
      <rect x={x - 3.5} y={y} width={7} height={h} rx={3.5} fill="#fff" stroke="#7f98a6" />
      <rect x={x - 1.5} y={y + h - 4 - saeule} width={3} height={saeule} fill="#d8262f" />
      <circle cx={x} cy={y + h} r={6} fill="#d8262f" stroke="#7f98a6" />
    </g>
  );
}

export const Schrift = ({ x, y, children, groesse = 11, farbe = "#1d2b33" }: { x: number; y: number; children: ReactNode; groesse?: number; farbe?: string }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={groesse} fontWeight={800} fill={farbe}>{children}</text>
);
