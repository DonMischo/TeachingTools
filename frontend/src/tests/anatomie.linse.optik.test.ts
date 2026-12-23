/** Dünne Linse: alle Fälle gegen die Linsengleichung, Lichtfleck, Hauptstrahlen, und dass das Auge damit rechnet. */
import { describe, expect, it } from "vitest";
import * as auge from "@/lib/anatomie/auge/optik";
import { bildgroesse, bildweite, brechkraftFuer, fall, hauptstrahl, lichtfleck, type StrahlArt } from "@/lib/anatomie/linse/optik";

const f = 8, G = 7;
const ARTEN: StrahlArt[] = ["parallel", "mittelpunkt", "brennpunkt"];

describe("anatomie/linse/optik", () => {
  it.each([
    [24, "fern", 12, -0.5], [16, "doppelt", 16, -1], [10, "zwischen", 40, -4], [8, "brennpunkt", Infinity, -Infinity], [4, "lupe", -8, 2],
  ] as const)("g = %s cm bei f = 8 cm: Fall »%s«", (g, name, b, lage) => {
    expect(fall(g, f)).toBe(name);
    expect(bildweite(g, f)).toBeCloseTo(b, 9);
    // −B/G: negativ = umgekehrt, positiv = aufrecht
    expect(-bildgroesse(1, g, bildweite(g, f))).toBeCloseTo(lage, 9);
  });

  it("erfüllt 1/f = 1/g + 1/b für Sammel- und Zerstreuungslinsen", () => {
    for (const brenn of [-12, -5, 5, 8, 12]) for (let g = 3.3; g < 60; g += 1.7) {
      const b = bildweite(g, brenn);
      expect(1 / g + 1 / b).toBeCloseTo(1 / brenn, 9);
      expect(brechkraftFuer(g, b)).toBeCloseTo(1 / brenn, 9);
      if (brenn < 0) expect(b).toBeLessThan(0);
    }
    expect(bildweite(Infinity, f)).toBe(f);
    expect(fall(20, -8)).toBe("zerstreuung");
  });

  it("macht den Lichtfleck genau bei b zu null und davor und dahinter größer", () => {
    const b = bildweite(20, f);
    expect(lichtfleck(4, b, b)).toBe(0);
    expect(lichtfleck(4, b, b - 2)).toBeGreaterThan(lichtfleck(4, b, b - 1));
    expect(lichtfleck(4, b, b + 2)).toBeGreaterThan(lichtfleck(4, b, b + 1));
    // g = f: das Licht läuft parallel weiter, der Fleck bleibt so groß wie die Linse
    expect(lichtfleck(4, bildweite(f, f), 30)).toBe(4);
    // Lupe: hinter der Linse wird nichts scharf
    expect(lichtfleck(4, bildweite(4, f), 5)).toBeGreaterThan(4);
  });

  it("führt jeden Hauptstrahl durch den Bildpunkt (oder rückwärts zum virtuellen Bild)", () => {
    for (const brenn of [8, -8]) for (const g of [24, 16, 10, 4]) {
      const b = bildweite(g, brenn), B = -bildgroesse(G, g, b);
      for (const art of ARTEN) {
        const s = hauptstrahl(art, g, G, brenn)!;
        expect(s.linseY + s.nach * b).toBeCloseTo(B, 9);
      }
    }
  });

  it("lässt die Strahlen bei g = f parallel laufen", () => {
    expect(hauptstrahl("brennpunkt", f, G, f)).toBeNull();
    expect(hauptstrahl("parallel", f, G, f)!.nach).toBeCloseTo(hauptstrahl("mittelpunkt", f, G, f)!.nach, 12);
  });

  it("rechnet das Auge mit denselben Funktionen", () => {
    for (const a of [0.1, 0.25, 1, Infinity]) for (const brille of [-2, 0, 2]) {
      const v = bildweite(a, 1 / (auge.D0 + 3 + brille), 1.336) * 1000;
      expect(auge.bildweite(a, auge.D0 + 3, brille)).toBeCloseTo(v, 9);
      expect(auge.unschaerfe(a, auge.D0 + 3, brille, 24, 4)).toBeCloseTo(lichtfleck(4, v, auge.netzhautWeite(24)), 9);
    }
  });
});
