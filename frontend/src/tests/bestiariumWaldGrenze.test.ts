import { describe, expect, it } from "vitest";
import { grenzeDunkel } from "@/components/bestiarium/umlandBild";

/**
 * Die Grenze zwischen hellem und dunklem Wald rechnen zwei Stellen: karte_malen.py (grenze_dunkel, das fertige Kernbild) und
 * umlandBild.ts (grenzeDunkel, das Umland zur Laufzeit). Nur wenn beide Bit für Bit gleich rechnen, läuft die Grenze über den Kernrand
 * ohne Sprung weiter. Die Werte unten kommen aus karte_malen.py; ändert sich eine Seite, muss die andere mit.
 */
describe("Grenze des Alten Waldes", () => {
  it("rechnet wie karte_malen.py (Stichproben, auch außerhalb des Kerns)", () => {
    const python: [number, number, boolean][] = [
      [48, 0, true], [30, 5, false], [31, -7, true], [29, 13, true], [32, 40, true], [28, -20, false], [33, 55, true], [30, 22, true],
    ];
    for (const [gx, gy, dunkel] of python) expect(grenzeDunkel("forest", 30, gx, gy), `Ecke ${gx},${gy}`).toBe(dunkel);
  });
  it("rechnet wie karte_malen.py (alle Ecken eines großen Ausschnitts)", () => {
    let n = 0;
    for (let gy = -25; gy < 70; gy++) for (let gx = -5; gx < 62; gx++) if (grenzeDunkel("forest", 30, gx, gy)) n++;
    expect(n).toBe(2979);
  });
  it("schlängelt sich: keine gerade Spalte, höchstens drei Felder neben `ab`", () => {
    const spalte = (gy: number) => { let gx = 20; while (!grenzeDunkel("forest", 30, gx, gy)) gx++; return gx; };
    const lauf = Array.from({ length: 40 }, (_, gy) => spalte(gy));
    expect(new Set(lauf).size).toBeGreaterThan(3);
    for (const gx of lauf) expect(Math.abs(gx - 30)).toBeLessThanOrEqual(4);
  });
});
