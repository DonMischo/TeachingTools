/**
 * Sonne und Mond vom Erdboden aus. Geprüft wird gegen die Rechenbeispiele in
 * Meeus und gegen veröffentlichte Zeiten (Mondphasen, Sonnenwenden).
 */
import { describe, expect, it } from "vitest";
import { julianischerTag } from "@/lib/sonnensystem/bahnen";
import {
  ERFURT, ORTE, beleuchtet, blick, himmelsrichtung, kurz, mond, naechstePhase, phase, schiefe, sonne, tageslauf, phasenwinkel, zumWinkel,
} from "@/lib/sonnensystem/himmel";

const jd = (iso: string) => julianischerTag(new Date(iso));
const minuten = (a: number, b: number) => Math.abs(a - b) * 1440;
const ort = (id: string) => ORTE.find(o => o.id === id)!;

describe("Orte von Sonne und Mond", () => {
  it("trifft das Mondbeispiel aus Meeus (12. April 1992, 0 h)", () => {
    // dynamische Zeit im Buch: 69 s abziehen, weil die Funktion sie dazurechnet
    const m = mond(2_448_724.5 - 69 / 86_400);
    expect(m.laenge).toBeCloseTo(133.1627, 1);
    expect(Math.abs(m.laenge - 133.162655)).toBeLessThan(0.02);
    expect(Math.abs(m.breite + 3.229126)).toBeLessThan(0.02);
    expect(Math.abs(m.km - 368_409.7)).toBeLessThan(60);
  });

  it("trifft das Sonnenbeispiel aus Meeus (13. Oktober 1992, 0 h)", () => {
    const s = sonne(2_448_908.5 - 69 / 86_400);
    expect(Math.abs(s.laenge - 199.90895)).toBeLessThan(0.006);
    expect(s.km / 149_597_870.7).toBeCloseTo(0.99766, 4);
    expect(schiefe(2_448_908.5)).toBeCloseTo(23.4402, 3);
  });

  it.each([
    ["2026-03-20T14:46:00Z", 0], ["2026-06-21T08:24:00Z", 90], ["2026-09-23T00:05:00Z", 180], ["2026-12-21T20:50:00Z", 270],
  ])("kennt die Jahreszeitenanfänge 2026: %s", (zeit, laenge) => {
    // 0,01° sind eine Viertelstunde Sonnenlauf
    expect(Math.abs(kurz(sonne(jd(zeit)).laenge - laenge))).toBeLessThan(0.012);
  });
});

describe("Mondphasen", () => {
  it.each([
    ["Neumond", 0, "2024-04-01T00:00Z", "2024-04-08T18:21Z"],
    ["Vollmond", 180, "2026-02-20T00:00Z", "2026-03-03T11:38Z"],
    ["Neumond", 0, "2026-08-01T00:00Z", "2026-08-12T17:37Z"],
    ["Vollmond", 180, "2028-12-20T00:00Z", "2028-12-31T16:48Z"],
  ])("%s: auf eine Viertelstunde genau", (_n, winkel, ab, soll) => {
    expect(minuten(naechstePhase(jd(ab), winkel), jd(soll))).toBeLessThan(15);
  });

  it("findet immer den nächsten Termin, nie einen vergangenen", () => {
    let t = jd("2026-01-01T00:00Z");
    for (let i = 0; i < 40; i++) {
      const n = naechstePhase(t, (i % 4) * 90);
      expect(n).toBeGreaterThan(t);
      expect(n - t).toBeLessThan(30.5);
      t += 5;
    }
  });

  it("findet beim Ziehen den nächstgelegenen Zeitpunkt, vor oder zurück", () => {
    const t = jd("2026-05-10T12:00Z"), w = phasenwinkel(t);
    for (const schritt of [-120, -20, 3, 90, 170]) {
      const n = zumWinkel(t, w + schritt);
      expect(Math.abs(kurz(phasenwinkel(n) - w - schritt))).toBeLessThan(0.01);
      expect(Math.sign(n - t)).toBe(Math.sign(schritt));
      expect(Math.abs(n - t)).toBeLessThan(16);
    }
  });

  it("benennt die acht Phasen und den beleuchteten Anteil", () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315, 355].map(w => phase(w).id))
      .toEqual(["neu", "sichel-zu", "viertel-1", "drei-zu", "voll", "drei-ab", "viertel-3", "sichel-ab", "neu"]);
    expect(beleuchtet(0)).toBeCloseTo(0);
    expect(beleuchtet(90)).toBeCloseTo(0.5);
    expect(beleuchtet(180)).toBeCloseTo(1);
  });
});

describe("Am Himmel über Erfurt", () => {
  it("lässt die Sonne im Sommer 16½ und im Winter 8 Stunden scheinen", () => {
    // Mitternacht Ortszeit: MESZ = UT + 2, MEZ = UT + 1
    const sommer = tageslauf(sonne, ERFURT, jd("2026-06-20T22:00Z"));
    const winter = tageslauf(sonne, ERFURT, jd("2026-12-20T23:00Z"));
    expect((sommer.unter! - sommer.auf!) * 24).toBeCloseTo(16.5, 0);
    expect((winter.unter! - winter.auf!) * 24).toBeCloseTo(7.9, 0);
    expect(sommer.oben.hoehe).toBeCloseTo(90 - 50.98 + 23.44, 0);
    expect(winter.oben.hoehe).toBeCloseTo(90 - 50.98 - 23.44, 0);
    expect(himmelsrichtung(sommer.oben.azimut)).toBe("Süden");
  });

  it("zeigt den Vollmond, wenn die Sonne untergeht, und umgekehrt", () => {
    const voll = naechstePhase(jd("2026-03-01T00:00Z"), 180);
    const beginn = Math.floor(voll - 0.5) + 0.5;
    const s = tageslauf(sonne, ERFURT, beginn), m = tageslauf(mond, ERFURT, beginn);
    expect(Math.abs(m.auf! - s.unter!) * 24).toBeLessThan(1.2);
  });

  it("lässt den Mond jeden Tag später aufgehen", () => {
    const a = tageslauf(mond, ERFURT, jd("2026-03-01T23:00Z")).auf!, b = tageslauf(mond, ERFURT, jd("2026-03-02T23:00Z")).auf!;
    expect((b - a - 1) * 1440).toBeGreaterThan(20);
    expect((b - a - 1) * 1440).toBeLessThan(90);
  });

  it("kennt Mitternachtssonne und Polarnacht in Tromsø und den Norden in Kapstadt", () => {
    expect(tageslauf(sonne, ort("tromso"), jd("2026-06-20T22:00Z")).immer).toBe("oben");
    expect(tageslauf(sonne, ort("tromso"), jd("2026-12-20T23:00Z")).immer).toBe("unten");
    expect(himmelsrichtung(tageslauf(sonne, ort("kapstadt"), jd("2026-06-20T22:00Z")).oben.azimut)).toBe("Norden");
  });

  it("stellt die Mittagssonne in Erfurt nach Süden", () => {
    // wahrer Mittag in Erfurt: rund 13:18 MESZ im Juni
    const b = blick(sonne(jd("2026-06-21T11:18Z")), ERFURT, jd("2026-06-21T11:18Z"));
    expect(Math.abs(b.azimut - 180)).toBeLessThan(2);
  });
});
