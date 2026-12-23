import { describe, expect, it } from "vitest";
import { zufallsquelle } from "@/lib/bausteine/zufall";
import { JAGD, spannweite } from "@/lib/auslese/werte";
import { alleErwischt, jagdplan, neueJagd, tippe, vorbei, weiter, type Ausschnitt, type Jagd } from "@/lib/auslese/jagd";

const groessen = Array.from({ length: 12 }, (_, i) => i / 11);

describe("Jagdplan", () => {
  for (const buehne of [{ breite: 960, hoehe: 600 }, { breite: 343, hoehe: 457 }]) {
    it(`verteilt die Falter auf ${buehne.breite}×${buehne.hoehe}`, () => {
      const mass = Math.sqrt(buehne.breite * buehne.hoehe);
      for (let seed = 1; seed <= 50; seed++) {
        const plan = jagdplan(groessen, 4, buehne, zufallsquelle(seed));
        expect(plan).toHaveLength(12);
        const blicke = groessen.map(() => 0);
        plan.forEach((a, nr) => {
          expect(a.plaetze).toHaveLength(JAGD.jeAusschnitt);
          expect(new Set(a.plaetze.map(p => p.falter)).size).toBe(a.plaetze.length);
          expect(a.lage).toBeGreaterThanOrEqual(0);
          expect(a.lage).toBeLessThanOrEqual(1);
          if (nr) expect(Math.abs(a.lage - plan[nr - 1].lage)).toBeGreaterThanOrEqual(0.25);
          a.plaetze.forEach((p, i) => {
            blicke[p.falter]++;
            const w = spannweite(groessen[p.falter]) * mass;
            expect(Math.abs(p.winkel)).toBeLessThanOrEqual(0.9);
            expect(p.x * buehne.breite).toBeGreaterThanOrEqual(w / 2);
            expect((1 - p.x) * buehne.breite).toBeGreaterThanOrEqual(w / 2);
            expect(p.y * buehne.hoehe).toBeGreaterThanOrEqual(w / 2);
            expect((1 - p.y) * buehne.hoehe).toBeGreaterThanOrEqual(w / 2);
            for (const q of a.plaetze.slice(0, i)) {
              const paar = (w + spannweite(groessen[q.falter]) * mass) / 2;
              const d = Math.hypot((p.x - q.x) * buehne.breite, (p.y - q.y) * buehne.hoehe);
              expect(d).toBeGreaterThanOrEqual(paar);
            }
          });
        });
        expect(blicke).toEqual(groessen.map(() => 4));
      }
    });
  }
});

const buehne = { breite: 1000, hoehe: 1000 };
const platz = (falter: number, x: number, y: number) => ({ falter, x, y, winkel: 0 });
const plan: Ausschnitt[] = [
  { lage: 0, plaetze: [platz(0, 0.2, 0.2), platz(1, 0.25, 0.2), platz(2, 0.8, 0.8)] },
  { lage: 0.5, plaetze: [platz(0, 0.5, 0.5)] },
];
const g = [0.5, 0.5, 0.5];
const tipp = (j: Jagd, x: number, y: number, t: number, min = 0) => tippe(j, x, y, t, g, buehne, min);

describe("Tippen", () => {
  const neu = neueJagd(plan, 3);

  it("trifft den nächsten und zählt ihn nur einmal", () => {
    const a = tipp(neu, 235, 200, 0);
    expect(a.ergebnis).toBe("treffer");
    expect(a.falter).toBe(1);
    expect(a.jagd.funde).toEqual([0, 1, 0]);
    expect(neu.funde).toEqual([0, 0, 0]);
    expect(neu.erwischt).toEqual([]);
    const b = tipp(a.jagd, 250, 200, 100);
    expect(b.falter).toBe(0);
    expect(tipp(b.jagd, 250, 200, 200).ergebnis).toBe("daneben");
  });

  it("nimmt den Mindestradius für Finger und verfehlt außerhalb", () => {
    expect(tipp(neu, 800, 900, 0).ergebnis).toBe("daneben");
    expect(tipp(neu, 800, 900, 0, 120).ergebnis).toBe("treffer");
  });

  it("sperrt nach drei schnellen Fehlgriffen und gibt wieder frei", () => {
    let j = neu;
    for (const t of [0, 100, 200]) j = tipp(j, 500, 500, t).jagd;
    expect(j.gesperrtBis).toBe(200 + JAGD.sperreMs);
    const g1 = tipp(j, 800, 800, 300);
    expect(g1.ergebnis).toBe("gesperrt");
    expect(g1.jagd).toEqual(j);
    expect(tipp(j, 800, 800, 200 + JAGD.sperreMs).ergebnis).toBe("treffer");
  });

  it("sperrt nicht bei verstreuten Fehlgriffen", () => {
    let j = neu;
    for (const t of [0, JAGD.fehlgriffMs, 2 * JAGD.fehlgriffMs]) j = tipp(j, 500, 500, t).jagd;
    expect(j.gesperrtBis).toBe(0);
  });

  it("vergisst Fehlgriffe nach einem Treffer", () => {
    let j = neu;
    for (const t of [0, 100]) j = tipp(j, 500, 500, t).jagd;
    j = tipp(j, 800, 800, 200).jagd;
    j = tipp(j, 500, 500, 300).jagd;
    expect(j.gesperrtBis).toBe(0);
    expect(j.fehlzeiten).toEqual([300]);
  });

  it("geht Ausschnitt für Ausschnitt durch und rechnet die Quote", () => {
    let j = neu;
    for (const [x, y] of [[200, 200], [250, 200], [800, 800]]) {
      expect(alleErwischt(j)).toBe(false);
      j = tipp(j, x, y, 0).jagd;
    }
    expect(alleErwischt(j)).toBe(true);
    j = weiter(j);
    expect([j.nr, j.erwischt, vorbei(j)]).toEqual([1, [], false]);
    j = tipp(j, 500, 500, 0).jagd;
    expect(vorbei(weiter(j))).toBe(true);
  });
});
