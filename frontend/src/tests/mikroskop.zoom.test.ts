// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  anker, breiteBei, laenge, massstab, sichtBei, stationBei, stelleFuer, B_MAX, B_MIN, STATIONEN, Z_SCHNITT,
} from "@/lib/mikroskop/zoom";

describe("Zoom", () => {
  it("wird von außen nach innen streng schmaler und lässt sich umkehren", () => {
    expect(breiteBei(0)).toBeCloseTo(B_MAX, 10);
    expect(breiteBei(1) / B_MIN).toBeCloseTo(1, 10);
    for (let i = 1; i <= 200; i++) {
      expect(breiteBei(i / 200)).toBeLessThan(breiteBei((i - 1) / 200));
      expect(stelleFuer(breiteBei(i / 200))).toBeCloseTo(i / 200, 10);
    }
    expect(breiteBei(Z_SCHNITT)).toBeCloseTo(.08, 10);
  });

  it("zeigt bei der Breite einer Station genau ihren Rahmen", () => {
    for (const s of STATIONEN) {
      const v = sichtBei(s.b);
      expect(v.b).toBe(s.b);
      expect((v.x - s.x) / s.b).toBeCloseTo(0, 10);
      expect((v.y - s.y) / s.b).toBeCloseTo(0, 10);
    }
  });

  it("springt an keiner Station", () => {
    for (const s of STATIONEN) {
      const aussen = sichtBei(s.b * (1 + 1e-9)), innen = sichtBei(s.b * (1 - 1e-9));
      expect((aussen.x - innen.x) / s.b).toBeCloseTo(0, 6);
      expect((aussen.y - innen.y) / s.b).toBeCloseTo(0, 6);
    }
  });

  it("hat jeden inneren Rahmen ganz im äußeren", () => {
    for (let i = 0; i < STATIONEN.length - 1; i++) {
      const a = anker(i);
      for (const mitte of [a.x, a.y]) {
        expect(mitte - a.b / 2).toBeGreaterThanOrEqual(0);
        expect(mitte + a.b / 2).toBeLessThanOrEqual(1);
      }
    }
  });

  it("springt nur zu Stationen mit Knopf", () => {
    expect(stationBei(2.5e-3).id).not.toBe("schnitt");
    expect(stationBei(12).id).toBe("baum");
    expect(stationBei(70e-6).id).toBe("zelle");
  });

  it("wählt runde Maßstäbe ohne große Sprünge", () => {
    let vorher: { m: number; px: number } | null = null;
    for (let i = 0; i <= 2000; i++) {
      const s = massstab(breiteBei(i / 2000), 375);
      const ziffer = s.m / Math.pow(10, Math.floor(Math.log10(s.m) + 1e-9));
      expect([1, 2, 5]).toContain(Math.round(ziffer * 1e6) / 1e6);
      expect(s.px).toBeLessThanOrEqual(120 * (1 + 1e-6));
      if (vorher) {
        expect(s.m).toBeLessThanOrEqual(vorher.m);
        expect(Math.max(s.px / vorher.px, vorher.px / s.px)).toBeLessThanOrEqual(2.5 * (1 + 1e-6));
      }
      vorher = s;
    }
  });

  it("schreibt Längen deutsch", () => {
    expect([12, 2, .6, .5, .0025, 250e-6, 1e-4, 2e-7].map(laenge))
      .toEqual(["12 m", "2 m", "60 cm", "50 cm", "2,5 mm", "250 µm", "100 µm", "200 nm"]);
  });
});
