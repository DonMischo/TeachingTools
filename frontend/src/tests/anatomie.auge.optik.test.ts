/** Modelle zum arbeitenden Auge: Optik, Farbsehen, blinder Fleck. */
import { describe, expect, it } from "vitest";
import { AKK_MAX, D0, akkommodation, bildhoehe, bildweite, brechkraftNoetig, brilleNoetig, fehlsichtigkeit, fernpunkt, lage, nahpunkt, netzhautWeite, pupille, unschaerfe } from "@/lib/anatomie/auge/optik";
import { simuliere } from "@/lib/anatomie/auge/farbsehen";
import { augenabstand, gradVonFixierung } from "@/lib/anatomie/auge/blinderFleck";

/** Unschärfe, wenn das Auge selbst scharfstellt. */
const selbst = (a: number, laenge: number, brille: number) =>
  unschaerfe(a, D0 + akkommodation(a, laenge, brille), brille, laenge, 4);

describe("Optik", () => {
  it("die Linse bricht stärker, je näher der Gegenstand ist", () => {
    expect(brechkraftNoetig(0.25, 24, 0)).toBeGreaterThan(brechkraftNoetig(1, 24, 0));
    expect(brechkraftNoetig(0.25, 24, 0) - brechkraftNoetig(Infinity, 24, 0)).toBeCloseTo(4, 5);
    expect(D0).toBeCloseTo(59.9, 1);
    expect(akkommodation(0.01, 24, 0)).toBe(AKK_MAX);
  });
  it("ein normales Auge sieht von 1/12 m bis unendlich scharf", () => {
    expect(nahpunkt(24, 0)).toBeCloseTo(1 / 12, 3);
    expect(fernpunkt(24, 0)).toBe(Infinity);
    for (const a of [1 / 12, 0.25, 1, 10, Infinity])
      expect(lage(a, D0 + akkommodation(a, 24, 0), 0, 24)).toBe("scharf");
    expect(lage(0.06, D0 + AKK_MAX, 0, 24)).toBe("hinter der Netzhaut");
    expect(bildweite(Infinity, D0, 0)).toBeCloseTo(netzhautWeite(24), 5);
  });
  it("langes Auge: fern unscharf, mit der richtigen Zerstreuungslinse scharf", () => {
    const b = brilleNoetig(25.5);
    expect(b).toBe(-3.75);
    expect(fehlsichtigkeit(25.5)).toBe("kurzsichtig");
    expect(lage(Infinity, D0, 0, 25.5)).toBe("vor der Netzhaut");
    expect(selbst(Infinity, 25.5, 0)).toBeGreaterThan(0.1);
    expect(selbst(Infinity, 25.5, b)).toBeLessThan(0.03);
    expect(fernpunkt(25.5, 0)).toBeLessThan(0.3);
    expect(fernpunkt(25.5, b)).toBe(Infinity);
  });
  it("kurzes Auge: braucht Plus, sieht ohne nur mit Anstrengung scharf in die Ferne", () => {
    const b = brilleNoetig(22.8);
    expect(b).toBe(3.5);
    expect(fehlsichtigkeit(22.8)).toBe("weitsichtig");
    expect(lage(Infinity, D0, 0, 22.8)).toBe("hinter der Netzhaut");
    expect(akkommodation(Infinity, 22.8, 0)).toBeGreaterThan(3);
    expect(selbst(Infinity, 22.8, 0)).toBeLessThan(0.03);
    expect(akkommodation(Infinity, 22.8, b)).toBeLessThan(0.2);
    expect(lage(Infinity, D0, b, 22.8)).toBe("scharf");
  });
  it("das falsche Vorzeichen macht es schlimmer", () => {
    expect(selbst(Infinity, 25.5, 3.75)).toBeGreaterThan(selbst(Infinity, 25.5, 0));
    expect(unschaerfe(Infinity, D0, -3.5, 22.8, 4)).toBeGreaterThan(unschaerfe(Infinity, D0, 0, 22.8, 4));
  });
  it("Pupille: je heller, desto kleiner, zwischen 2 und 8 mm", () => {
    let vorher = 9;
    for (let e = -3; e <= 4; e += 0.5) {
      const d = pupille(10 ** e);
      expect(d).toBeLessThan(vorher);
      expect(d).toBeGreaterThanOrEqual(2);
      expect(d).toBeLessThanOrEqual(8);
      vorher = d;
    }
  });
  it("weiter weg heißt kleineres Bild", () => {
    expect(bildhoehe(0.1, 1)).toBeCloseTo(1.7, 5);
    expect(bildhoehe(0.1, 2)).toBeLessThan(bildhoehe(0.1, 1));
    expect(bildhoehe(0.1, Infinity)).toBe(0);
  });
});

describe("Farbsehen", () => {
  const px = (r: number, g: number, b: number, a = 255) => new Uint8ClampedArray([r, g, b, a]);
  const abstand = (a: Uint8ClampedArray, b: Uint8ClampedArray) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  it("Grau bleibt grau, Weiß bleibt weiß, Alpha bleibt", () => {
    for (const art of ["protan", "deutan", "tritan"] as const) {
      for (const w of [0, 128, 255]) {
        const r = simuliere(px(w, w, w, 77), art);
        for (let i = 0; i < 3; i++) expect(Math.abs(r[i] - w)).toBeLessThanOrEqual(1);
        expect(r[3]).toBe(77);
      }
    }
  });
  it("Rot und ein passendes Dunkelgrün rücken bei Grünschwäche zusammen", () => {
    const rot = px(200, 40, 40), gruen = px(80, 130, 40);
    expect(abstand(simuliere(rot, "deutan"), simuliere(gruen, "deutan"))).toBeLessThan(abstand(rot, gruen) / 4);
  });
});

describe("Blinder Fleck", () => {
  it("der Punkt verschwindet beim 3,6-fachen Abstand", () => {
    expect(augenabstand(10)).toBeCloseTo(36.06, 1);
    expect(gradVonFixierung(10, augenabstand(10))).toBeCloseTo(15.5, 5);
  });
});
