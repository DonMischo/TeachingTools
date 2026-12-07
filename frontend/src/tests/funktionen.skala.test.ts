import { describe, expect, it } from "vitest";
import { bereich, hin, teilung, zurueck } from "@/lib/funktionen/skala";

describe("Achsenteilung", () => {
  it("rechnet hin und zurück", () => {
    for (const s of ["linear", "quadrat", "quadratGedehnt", "log"] as const) {
      for (const v of [0.5, 3, 40]) expect(zurueck(s, hin(s, v))).toBeCloseTo(v, 9);
    }
    expect(hin("quadrat", -9)).toBe(-3);
    expect(zurueck("quadrat", -3)).toBe(-9);
  });

  it("kennt auf log-Papier keine Werte ≤ 0", () => {
    expect(hin("log", 0)).toBeNaN();
    expect(hin("log", -1)).toBeNaN();
    // Bereich −5 … 5: unten geht es bei 5/100 los
    const [a, b] = bereich("log", -5, 5);
    expect(10 ** a).toBeCloseTo(0.05);
    expect(10 ** b).toBeCloseTo(5);
  });

  it("macht y = x² auf quadratischer y-Achse zur Geraden", () => {
    const u = [1, 2, 3].map(x => hin("quadrat", x * x));
    expect(u).toEqual([1, 2, 3]);
  });

  it("teilt log-Achsen in Dekaden", () => {
    const t = teilung("log", -1, 2, 190);   // 3 Dekaden auf ~570 px
    expect(t.zahlen).toEqual([0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100]);
    expect(t.raster).toContain(0.3);
    expect(teilung("log", -1, 5, 60).zahlen).toEqual([0.1, 1, 10, 100, 1000, 10000, 100000]);
  });

  it("teilt quadratische Achsen in gleiche Schritte mit Quadratzahlen", () => {
    const t = teilung("quadrat", -2, 4, 50);
    expect(t.zahlen).toEqual([-4, -1, 0, 1, 4, 9, 16]);
    expect(t.raster).toEqual(t.zahlen);
  });

  it("dehnt die zweite quadratische Achse: 1, 2, 3 bei 1, 4, 9", () => {
    expect([1, 2, 3].map(x => hin("quadratGedehnt", x))).toEqual([1, 4, 9]);
    expect(hin("quadratGedehnt", -3)).toBe(-9);
    // 0 … 100 in Bildkoordinaten = Werte 0 … 10, 4 px je Einheit
    const t = teilung("quadratGedehnt", 0, 100, 4);
    expect(t.raster).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(t.zahlen).toContain(10);
    expect(t.zahlen).not.toContain(1);   // 1 liegt nur 4 px neben der 0
  });
});
