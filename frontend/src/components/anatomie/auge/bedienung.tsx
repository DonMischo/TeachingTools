"use client";
/** Kleine Bedienteile der Auge-Blätter: Regler mit Ablesung, Umschalt-Chips, Ablesefeld, Zahlformat. */
import type { ReactNode } from "react";

export const zahl = (n: number, stellen = 1) => n.toFixed(stellen).replace(".", ",");
export const dpt = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${zahl(Math.abs(n), 2)} dpt`;
export const meter = (m: number) => (!isFinite(m) ? "sehr weit weg" : m < 1 ? `${Math.round(m * 100)} cm` : `${zahl(m)} m`);

export function Schieber({ name, anzeige, wert, setze, min, max, step = 1 }: {
  name: string; anzeige: string; wert: number; setze: (n: number) => void; min: number; max: number; step?: number;
}) {
  return (
    <label className="flex flex-col">
      <span className="text-sm text-muted">{name}: <strong className="text-fg">{anzeige}</strong></span>
      <input type="range" aria-label={name} aria-valuetext={anzeige} min={min} max={max} step={step} value={wert}
        onChange={e => setze(Number(e.target.value))} className="w-full h-10 accent-accent" />
    </label>
  );
}

export function Chips<T extends string>({ wahl, gewaehlt, setze }: {
  wahl: readonly (readonly [T, ReactNode])[]; gewaehlt: T | null; setze: (w: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {wahl.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={id === gewaehlt} onClick={() => setze(id)}
          className={`chip min-h-10 ${id === gewaehlt ? "chip-on" : ""}`}>{text}</button>
      ))}
    </div>
  );
}

export function Werte({ werte }: { werte: [string, string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
      {werte.map(([k, v]) => (
        <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>
      ))}
    </dl>
  );
}

/** Was die Lupe im Bild zeigt, in Worten. */
export function LupenText({ wo }: { wo: "scharf" | "vor der Netzhaut" | "hinter der Netzhaut" }) {
  return (
    <p className={`text-sm font-bold ${wo === "scharf" ? "text-ok" : "text-warn"}`}>
      🔍 Lupe: Der scharfe Punkt liegt {wo === "scharf" ? "genau auf der Netzhaut" : wo}.
    </p>
  );
}

/** Bild links, Bedienung rechts; schmal alles untereinander. */
export function Blatt({ bild, children }: { bild: ReactNode; children: ReactNode }) {
  return (
    <div className="card p-3 sm:p-4 grid gap-4 items-start lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="min-w-0 space-y-3">{bild}</div>
      <div className="min-w-0 space-y-3">{children}</div>
    </div>
  );
}
