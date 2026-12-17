// @vitest-environment node
import { describe, expect, it } from "vitest";
import { FEIN, wegFeld } from "@/components/stadt/neu/strassen";

const n = 20;
const felder = (liste: [number, number][]) => { const s = new Uint8Array(n * n); for (const [i, j] of liste) s[j * n + i] = 1; return s; };
/** Abstand zur Straßenmitte an der Stelle (x, y) in Feldern */
const bei = (s: Uint8Array, x: number, y: number) => {
  const f = wegFeld(s, n)!;
  return f.daten[Math.floor((y - f.j0) * FEIN) * f.breite + Math.floor((x - f.i0) * FEIN)] / 255;
};

describe("Neuer Aufbau: Straßenbelag", () => {
  it("ohne Straßen gibt es kein Feld", () => expect(wegFeld(felder([]), n)).toBeNull());

  it("eine gerade Straße läuft ohne Lücken über die Feldgrenzen", () => {
    const s = felder([[4, 5], [5, 5], [6, 5], [7, 5]]);
    for (let x = 4.6; x < 7.4; x += 0.1) expect(bei(s, x, 5.5)).toBeLessThan(0.2);
    expect(bei(s, 5.5, 6.4)).toBeGreaterThan(0.6);
  });

  it("ein Knick wird ein Bogen: die äußere Ecke bleibt frei", () => {
    const s = felder([[4, 5], [5, 5], [5, 6]]);
    expect(bei(s, 5.95, 5.05)).toBeGreaterThan(0.47);
    expect(bei(s, 5.3, 5.7)).toBeLessThan(0.47);
  });

  it("vier Felder im Quadrat werden eine Fläche ohne Loch", () => {
    const s = felder([[4, 4], [5, 4], [4, 5], [5, 5]]);
    expect(bei(s, 5.05, 5.05)).toBeLessThan(0.1);
  });
});
