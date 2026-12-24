import { describe, expect, it } from "vitest";
import { ARTEN, bewegung, dauer, druck, EINATMEN, fluss, jeMinute, RESTLUFT, stroemung, volumen, zug, type Art } from "@/lib/anatomie/lunge/atmen";

const ARTENLISTE = Object.keys(ARTEN) as Art[];
const zeiten = (art: Art) => Array.from({ length: 400 }, (_, i) => (i / 400) * dauer(art) * 2);

describe("Atemzug", () => {
  it.each(ARTENLISTE)("%s: stetig, periodisch, Dauer aus der Zahl der Züge", art => {
    expect(dauer(art)).toBeCloseTo(60 / ARTEN[art].zuege);
    for (const t of zeiten(art)) {
      expect(Math.abs(zug(t + dauer(art) / 1000, art) - zug(t, art))).toBeLessThan(0.02);
      expect(zug(t + dauer(art), art)).toBeCloseTo(zug(t, art));
      expect(volumen(t, art)).toBeGreaterThan(RESTLUFT);
    }
    expect(zug(0, art)).toBeCloseTo(0);
    expect(zug(EINATMEN * dauer(art), art)).toBeCloseTo(1);
  });

  it("bewegt 0,5, 2,5 und 2 Liter", () => {
    expect(ARTENLISTE.map(a => volumen(EINATMEN * dauer(a), a) - volumen(0, a))).toEqual([0.5, 2.5, 2].map(v => expect.closeTo(v)));
    expect(jeMinute("ruhe")).toBeCloseTo(6);
    expect(jeMinute("sprint")).toBeCloseTo(70);
  });

  it("hat innen weniger Druck beim Einatmen, mehr beim Ausatmen, null am Umkehrpunkt", () => {
    expect(druck(0.2 * dauer("ruhe"), "ruhe")).toBeLessThan(-0.8);
    expect(druck(0.2 * dauer("ruhe"), "ruhe")).toBeGreaterThan(-2);
    expect(druck(0.7 * dauer("ruhe"), "ruhe")).toBeGreaterThan(0.5);
    for (const t of [0, EINATMEN * dauer("ruhe"), dauer("ruhe")]) expect(Math.abs(druck(t, "ruhe"))).toBeLessThan(0.01);
    expect([stroemung(-1), stroemung(1), stroemung(0)]).toEqual(["ein", "aus", "still"]);
  });

  it("der Fluss ist die Änderung des Volumens", () => {
    for (const art of ARTENLISTE) for (const t of zeiten(art).slice(1, 40)) {
      expect(fluss(t, art)).toBeCloseTo((volumen(t + 1e-5, art) - volumen(t - 1e-5, art)) / 2e-5, 2);
    }
  });

  it("Zwerchfell allein hebt keine Rippen", () => {
    expect(bewegung(1, "zwerchfell")).toEqual({ z: 1, r: 0.3 });
    expect(bewegung(1, "rippen")).toEqual({ z: 0.3, r: 1 });
    expect(volumen(EINATMEN * dauer("ruhe"), "ruhe", "zwerchfell")).toBeLessThan(volumen(EINATMEN * dauer("ruhe"), "ruhe"));
  });
});
