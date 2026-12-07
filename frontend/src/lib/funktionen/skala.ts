/**
 * Achsenteilung fürs Koordinatensystem: linear, quadratisch oder logarithmisch
 * (»Funktionspapier«). Quadratisch gibt es zweimal:
 *  - »quadrat«: gleich große Schritte, beschriftet mit 1, 4, 9, 16 … — auf
 *    dieser y-Achse wird y = x² zur Geraden.
 *  - »quadratGedehnt«: Werte 1, 2, 3 … im Abstand ihrer Quadrate (bei 1, 4, 9);
 *    auf dieser x-Achse wird y = x² zur Geraden.
 * Einfach-logarithmisch wird y = b·aˣ zur Geraden, doppelt-logarithmisch y = a·xⁿ.
 *
 * Der Ausschnitt (Viewport) steht in Bildkoordinaten: u = hin(wert). Zoomen und
 * Verschieben arbeiten dort weiter wie bisher; erst beim Zeichnen und
 * Beschriften wird zwischen Wert und Bildkoordinate umgerechnet.
 */
import { axisStep } from "@/lib/funktionen";

export type Skala = "linear" | "quadrat" | "quadratGedehnt" | "log";

export const SKALEN: { id: Skala; label: string }[] = [
  { id: "linear", label: "linear" },
  { id: "quadrat", label: "quadratisch (1, 4, 9 …)" },
  { id: "quadratGedehnt", label: "quadratisch (Abstand x²)" },
  { id: "log", label: "logarithmisch" },
];

/** Wert → Bildkoordinate. NaN, wo es den Wert auf der Achse nicht gibt (log ≤ 0). */
export function hin(s: Skala, v: number): number {
  if (s === "quadrat") return Math.sign(v) * Math.sqrt(Math.abs(v));
  if (s === "quadratGedehnt") return Math.sign(v) * v * v;
  if (s === "log") return v > 0 ? Math.log10(v) : NaN;
  return v;
}

/** Bildkoordinate → Wert. */
export function zurueck(s: Skala, u: number): number {
  if (s === "quadrat") return Math.sign(u) * u * u;
  if (s === "quadratGedehnt") return Math.sign(u) * Math.sqrt(Math.abs(u));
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
 * Bildeinheit) entscheidet auf log-Achsen über Zwischenlinien und hält auf der
 * gedehnten quadratischen Achse die Zahlen nahe 0 auseinander.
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
  if (s === "quadratGedehnt") {
    const a = zurueck(s, u0), b = zurueck(s, u1);
    const schritt = axisStep(b - a, true);
    const werte: number[] = [];
    for (let t = Math.ceil(a / schritt) * schritt; t <= b + 1e-9; t += schritt) werte.push(runde(t));
    // Nur beschriften, was mindestens 22 px vom Nachbarn weg ist — von außen
    // nach innen, damit die großen Werte gewinnen. Die 0 bleibt unbeschriftet,
    // hält aber ihren Platz frei (dort kreuzen die Achsen).
    const zahlen: number[] = [];
    const besetzt = a <= 0 && b >= 0 ? [0] : [];
    const aussen = werte.filter(t => t !== 0).sort((p, q) => Math.abs(q) - Math.abs(p));
    for (const t of aussen) {
      const px = hin(s, t) * pxJeEinheit;
      if (besetzt.every(z => Math.abs(hin(s, z) * pxJeEinheit - px) >= 22)) { besetzt.push(t); zahlen.push(t); }
    }
    return { raster: werte, zahlen: zahlen.sort((p, q) => p - q) };
  }
  // Linear wie gewohnt; quadratisch dieselben gleichen Schritte, aber als
  // Quadrat beschriftet: Schritt 1, 2, 3 → 1, 4, 9.
  const schritt = axisStep(u1 - u0, true);
  const werte: number[] = [];
  for (let t = Math.ceil(u0 / schritt) * schritt; t <= u1 + 1e-9; t += schritt) werte.push(runde(zurueck(s, t)));
  return { raster: werte, zahlen: werte };
}

const runde = (v: number) => Number(v.toPrecision(10));
