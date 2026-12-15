/**
 * Frequenz-Scanner (Vorbild: Sequenzer in Batman: Arkham): zwei Regler formen eine Sinuswelle,
 * die auf eine versteckte Zielwelle gelegt wird. Lehrt Frequenz, Amplitude und Phase.
 */
import { type Zufall } from "./zufall";

export type Art = "amplitude" | "phase";
export type Signal = { f: number; zweit: number; art: Art; rauschen: number };
export const F_MIN = 1, F_MAX = 8;
export const A_MIN = 0.2, A_MAX = 1;
export const P_MAX = Math.PI * 2;
export const ZEIT = 45;
export const HALTEN = 1.5;  // Sekunden auf dem Signal

export const zweitBereich = (art: Art): [number, number] => (art === "amplitude" ? [A_MIN, A_MAX] : [0, P_MAX]);

/** y-Wert der Welle an der Stelle x (0..1). Bei Phase-Signalen ist die Amplitude fest 0,8. */
export function welle(f: number, zweit: number, art: Art, x: number) {
  const a = art === "amplitude" ? zweit : 0.8, p = art === "phase" ? zweit : 0;
  return a * Math.sin(2 * Math.PI * f * x + p);
}

const rund = (x: number, s: number) => Math.round(x / s) * s;

export function signale(r: Zufall): Signal[] {
  const f = () => rund(2 + r() * 5, 0.1);
  return [
    { f: f(), zweit: rund(0.35 + r() * 0.6, 0.05), art: "amplitude", rauschen: 0 },
    { f: f(), zweit: rund(0.5 + r() * 5, 0.05), art: "phase", rauschen: 0 },
    { f: f(), zweit: rund(0.5 + r() * 5, 0.05), art: "phase", rauschen: 0.35 },
  ];
}

const phasenAbstand = (a: number, b: number) => { const d = Math.abs(a - b) % P_MAX; return Math.min(d, P_MAX - d); };

/** Nähe 0..1 aus beiden Reglern (1 = deckungsgleich). */
export function naehe(s: Signal, f: number, zweit: number): number {
  const df = Math.abs(f - s.f) / (F_MAX - F_MIN);
  const dz = s.art === "amplitude" ? Math.abs(zweit - s.zweit) / (A_MAX - A_MIN) : phasenAbstand(zweit, s.zweit) / Math.PI;
  return Math.max(0, 1 - 2.2 * (df + dz));
}

/** Eingerastet, wenn beide Regler nah genug sind. */
export function eingerastet(s: Signal, f: number, zweit: number): boolean {
  const okF = Math.abs(f - s.f) <= 0.15;
  const okZ = s.art === "amplitude" ? Math.abs(zweit - s.zweit) <= 0.06 : phasenAbstand(zweit, s.zweit) <= 0.22;
  return okF && okZ;
}

export const punkteSignal = (stufe: number, rest: number) => 60 + stufe * 20 + Math.round(rest) * 2;
