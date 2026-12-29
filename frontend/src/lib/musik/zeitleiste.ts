/** Zeitachse der Epochen: Die Frühzeit ist gestaucht, damit die dichten Jahrhunderte Platz haben. */
import type { Epoche } from "./typen";

export const HEUTE = 2026;
const STUETZEN: [number, number][] = [[-43000, 0], [-7000, 0.045], [-3000, 0.14], [-500, 0.26], [500, 0.36], [1000, 0.45], [1400, 0.56], [1600, 0.65], [1800, 0.77], [1900, 0.86], [HEUTE, 1]];
export const STRICHE = [-7000, -3000, -500, 500, 1000, 1400, 1600, 1800, 1900];

export function platz(jahr: number): number {
  const j = Math.max(STUETZEN[0][0], Math.min(HEUTE, jahr)), i = Math.max(1, STUETZEN.findIndex(([a]) => a >= j));
  const [[a, x], [b, y]] = [STUETZEN[i - 1], STUETZEN[i]];
  return x + ((j - a) / (b - a)) * (y - x);
}
export function jahrBei(x: number): number {
  const p = Math.max(0, Math.min(1, x)), i = Math.max(1, STUETZEN.findIndex(([, y]) => y >= p));
  const [[a, u], [b, v]] = [STUETZEN[i - 1], STUETZEN[i]], j = a + ((p - u) / (v - u)) * (b - a);
  const runde = Math.abs(b - a) > 3000 ? 500 : b - a > 300 ? 10 : 1;
  return Math.round(j / runde) * runde;
}
export const laeuft = (e: Pick<Epoche, "von" | "bis">, jahr: number) => e.von <= jahr && jahr <= (e.bis ?? HEUTE);

/** Epochen einer Region auf möglichst wenige Zeilen verteilen, ohne Überlappung. */
export function zeilen(liste: Epoche[]): Epoche[][] {
  const aus: Epoche[][] = [];
  for (const e of [...liste].sort((a, b) => a.von - b.von)) {
    const z = aus.find(r => (r.at(-1)!.bis ?? HEUTE) <= e.von);
    if (z) z.push(e); else aus.push([e]);
  }
  return aus;
}
/** Die Station der Epoche, die dem Jahr am nächsten liegt. */
export const naechste = (e: Epoche, jahr: number) => [...e.stationen].sort((a, b) => Math.abs(a.jahr - jahr) - Math.abs(b.jahr - jahr))[0];
