/**
 * Finsternisse: der Kalender gegen die veröffentlichten Termine der NASA,
 * der Blick vom Ort gegen bekannte Totalitäten, die Regie gegen sich selbst.
 */
import { describe, expect, it } from "vitest";
import { julianischerTag } from "@/lib/sonnensystem/bahnen";
import { ERFURT, type Ort } from "@/lib/sonnensystem/himmel";
import {
  REGIE_START, amOrt, bedeckung, echterWinkel, finsternisse, jedenMonat, regieBild, termine, type Finsternis,
} from "@/lib/sonnensystem/finsternis";

const jd = (iso: string) => julianischerTag(new Date(iso));
const MUENCHEN: Ort = { id: "m", name: "München", breite: 48.14, laenge: 11.58 };
const DALLAS: Ort = { id: "d", name: "Dallas", breite: 32.78, laenge: -96.8 };

// Höhepunkt in Weltzeit
const NASA: [string, Finsternis["was"], Finsternis["art"]][] = [
  ["2026-02-17T12:12Z", "sonne", "ringfoermig"], ["2026-03-03T11:34Z", "mond", "total"],
  ["2026-08-12T17:46Z", "sonne", "total"], ["2026-08-28T04:13Z", "mond", "partiell"],
  ["2027-02-06T16:00Z", "sonne", "ringfoermig"], ["2027-02-20T23:13Z", "mond", "halbschatten"],
  ["2027-08-02T10:07Z", "sonne", "total"], ["2027-08-17T07:14Z", "mond", "halbschatten"],
  ["2028-01-12T04:13Z", "mond", "partiell"], ["2028-01-26T15:08Z", "sonne", "ringfoermig"],
  ["2028-07-06T18:20Z", "mond", "partiell"], ["2028-07-22T02:56Z", "sonne", "total"],
  ["2028-12-31T16:52Z", "mond", "total"], ["2029-01-14T17:13Z", "sonne", "partiell"],
  ["2029-06-12T04:05Z", "sonne", "partiell"], ["2029-06-26T03:22Z", "mond", "total"],
  ["2029-07-11T15:36Z", "sonne", "partiell"], ["2029-12-05T15:03Z", "sonne", "partiell"],
  ["2029-12-20T22:42Z", "mond", "total"],
];

describe("Finsterniskalender", () => {
  const liste = finsternisse(jd("2026-01-01T00:00Z"), jd("2030-01-01T00:00Z"));

  it("findet 2026 bis 2029 genau die Finsternisse der NASA", () => {
    // Der 18. Juli 2027 streift den Halbschatten nur (Größe 0,001): das darf so oder so ausgehen.
    const ohneStreifer = liste.filter(f => Math.abs(f.jd - jd("2027-07-18T16:03Z")) > 1);
    expect(ohneStreifer.map(f => `${f.was} ${f.art}`)).toEqual(NASA.map(([, w, a]) => `${w} ${a}`));
    ohneStreifer.forEach((f, i) => expect(Math.abs(f.jd - jd(NASA[i][0])) * 1440, NASA[i][0]).toBeLessThan(6));
  });

  it("zeigt München am 11. August 1999 die totale Finsternis, Erfurt nur fast", () => {
    const [f] = finsternisse(jd("1999-08-01T00:00Z"), jd("1999-08-20T00:00Z"));
    const m = amOrt(f, MUENCHEN)!;
    expect(m.anteil).toBe(1);
    expect(Math.abs(m.jd - jd("1999-08-11T10:38Z")) * 1440).toBeLessThan(4);
    const e = amOrt(f, ERFURT)!;
    expect(e.anteil).toBeGreaterThan(0.85);
    expect(e.anteil).toBeLessThan(1);
  });

  it("zeigt Dallas die totale Finsternis vom 8. April 2024, Erfurt nichts", () => {
    const [f] = finsternisse(jd("2024-04-05T00:00Z"), jd("2024-04-15T00:00Z"));
    expect(amOrt(f, DALLAS)!.anteil).toBe(1);
    expect(amOrt(f, ERFURT)).toBeNull();
  });

  it("zählt im Jahr 12 oder 13 Neumonde, aber nur bei wenigen eine Finsternis", () => {
    const t = termine(jd("2026-01-01T00:00Z"), jd("2027-01-01T00:00Z"));
    const neu = t.filter(x => x.was === "neu");
    expect(neu.length).toBeGreaterThanOrEqual(12);
    expect(neu.filter(x => x.finsternis)).toHaveLength(2);
    // Finsternisse nur dicht an der Erdbahnebene
    for (const x of t) if (x.finsternis) expect(Math.abs(x.breite)).toBeLessThan(1.7); 
  });
});

describe("Verdeckte Fläche", () => {
  it("rechnet Rand, Mitte und Ring richtig", () => {
    expect(bedeckung(2, 1, 1)).toBe(0);
    expect(bedeckung(0, 1, 1.02)).toBe(1);
    expect(bedeckung(0, 1, 0.9)).toBeCloseTo(0.81);
    expect(bedeckung(1, 1, 1)).toBeCloseTo(0.391, 3);
  });
});

describe("Finsternis-Regie", () => {
  const r = (x: Partial<typeof REGIE_START>) => regieBild({ ...REGIE_START, ...x });

  it("macht aus Neumond nur in der Nähe der Knoten eine Finsternis", () => {
    expect(r({ mond: 0, knoten: 90 }).sonne.art).toBe("keine");
    expect(r({ mond: 0, knoten: 0, fern: 0 }).sonne.art).toBe("total");
    expect(r({ mond: 0, knoten: 0, fern: 1 }).sonne.art).toBe("ringfoermig");
    expect(r({ mond: 0, knoten: 14, fern: 0.3 }).sonne.art).toBe("partiell");
  });

  it("macht aus Vollmond eine Mondfinsternis — mit denselben Knoten", () => {
    expect(r({ mond: 180, knoten: 90 }).mond.art).toBe("keine");
    expect(r({ mond: 180, knoten: 180 }).mond.art).toBe("total");
    expect(r({ mond: 180, knoten: 0 }).mond.art).toBe("total");
    expect(r({ mond: 180, knoten: 8 }).mond.art).toBe("partiell");
  });

  it("gäbe es bei ungekippter Bahn jeden Monat eine Finsternis, mit 5,1° nicht", () => {
    expect(jedenMonat(0)).toBe(true);
    expect(jedenMonat(1)).toBe(true);
    expect(jedenMonat(5.1)).toBe(false);
  });

  it("dreht am Bühnenwinkel ohne Sprung und ohne Rücklauf", () => {
    let vor = -Infinity;
    for (let w = 0; w <= 360; w++) { const e = echterWinkel(w); expect(e).toBeGreaterThan(vor); vor = e; }
    expect(echterWinkel(90)).toBeCloseTo(90);
    expect(echterWinkel(180)).toBeCloseTo(180);
    expect(echterWinkel(5)).toBeCloseTo(1, 1);
  });
});
