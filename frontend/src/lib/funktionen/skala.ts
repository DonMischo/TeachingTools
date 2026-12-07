/**
 * Achsenteilung fürs Koordinatensystem: linear, quadratisch oder logarithmisch
 * (»Funktionspapier«). Die quadratische Achse hat gleich große Schritte, die
 * mit den Quadratzahlen 1, 4, 9, 16 … beschriftet sind — auf quadratischer
 * y-Achse wird y = x² so zur Geraden. Einfach-logarithmisch wird y = b·aˣ zur
 * Geraden, doppelt-logarithmisch y = a·xⁿ.
 *
 * Der Ausschnitt (Viewport) steht in Bildkoordinaten: u = hin(wert). Zoomen und
 * Verschieben arbeiten dort weiter wie bisher; erst beim Zeichnen und
 * Beschriften wird zwischen Wert und Bildkoordinate umgerechnet.
 */
import { axisStep } from "@/lib/funktionen";

export type Skala = "linear" | "quadrat" | "log";

export const SKALEN: { id: Skala; label: string }[] = [
  { id: "linear", label: "linear" },
  { id: "quadrat", label: "quadratisch" },
  { id: "log", label: "logarithmisch" },
];

/** Wert → Bildkoordinate. NaN, wo es den Wert auf der Achse nicht gibt (log ≤ 0). */
export function hin(s: Skala, v: number): number {
  if (s === "quadrat") return Math.sign(v) * Math.sqrt(Math.abs(v));
  if (s === "log") return v > 0 ? Math.log10(v) : NaN;
  return v;
}

/** Bildkoordinate → Wert. */
export function zurueck(s: Skala, u: number): number {
  if (s === "quadrat") return Math.sign(u) * u * u;
  if (s === "log") return 10 ** u;
  return u;
}

/** Bereich [a, b] in Bildkoordinaten. Bei log ohne positive Werte: 0,01 … 10. */
export function bereich(s: Skala, a: number, b: number): [number, number] {
  if (s !== "log") return [hin(s, a), hin(s, b)];
  if (!(b > 0)) return [-2, 1];
  return [Math.log10(a > 0 ? a : b / 100), Math.log10(b)];
}

/**
 * Teilstriche als Werte (nicht Bildkoordinaten) für den Ausschnitt [u0, u1].
 * `raster` bekommt Linien, `zahlen` eine Beschriftung. `pxJeEinheit` (Pixel je
 * Bildeinheit) entscheidet auf log-Achsen über Zwischenlinien.
 */
export function teilung(s: Skala, u0: number, u1: number, pxJeEinheit: number):
  { raster: number[]; zahlen: number[] } {
  if (s === "log") {
    const raster: number[] = [], zahlen: number[] = [];
    // Wie viel Platz eine Dekade hat, entscheidet über Zwischenlinien und -zahlen.
    for (let k = Math.floor(u0); k <= Math.ceil(u1); k++) {
      for (let m = 1; m <= 9; m++) {
        const v = m * 10 ** k, u = Math.log10(v);
        if (u < u0 - 1e-9 || u > u1 + 1e-9) continue;
        if (m === 1 || pxJeEinheit >= 40) raster.push(v);
        if (m === 1 || (pxJeEinheit >= 120 && (m === 2 || m === 5))) zahlen.push(v);
      }
    }
    return { raster: raster.map(runde), zahlen: zahlen.map(runde) };
  }
  // Linear wie gewohnt; quadratisch dieselben gleichen Schritte, aber als
  // Quadrat beschriftet: Schritt 1, 2, 3 → 1, 4, 9.
  const schritt = axisStep(u1 - u0, true);
  const werte: number[] = [];
  for (let t = Math.ceil(u0 / schritt) * schritt; t <= u1 + 1e-9; t += schritt) werte.push(runde(zurueck(s, t)));
  return { raster: werte, zahlen: werte };
}

const runde = (v: number) => Number(v.toPrecision(10));
