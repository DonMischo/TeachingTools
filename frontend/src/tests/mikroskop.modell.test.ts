// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  atmung, atome, brutto, engpass, gasstrom, kompensation, lageText, neuerHaushalt, oeffnung, rate, schritt,
  symbolWert, STAERKE_MAX, STANDARD, type EreignisArt, type Haushalt, type Umwelt,
} from "@/lib/mikroskop/modell";

/** Aus der ursprünglichen Funktion in lib/baum/photo.ts berechnet, vor dem Umzug. */
const REFERENZ: [number, number, number, boolean, number][] = [
  [0, 420, 22, false, -1.4933078614961457], [0, 100, 10, false, -0.65], [0, 1200, 30, false, -2.6],
  [0, 420, 25, false, -1.8384776310850237], [0, 420, 42, false, -5.973231445984583], [0, 800, 0, false, -0.325],
  [30, 420, 22, false, -0.08098728367643471], [30, 100, 10, false, 0.29055238523382954],
  [30, 1200, 30, false, -1.1827277793299102], [30, 420, 25, false, -0.42178152812725567],
  [30, 420, 42, false, -5.612579422087285], [30, 800, 0, false, 0.06685853008308396],
  [200, 420, 22, false, 5.3564197190071745], [200, 100, 10, false, 0.8198662109406775],
  [200, 1200, 30, false, 4.3930581470139245], [200, 420, 25, false, 5.137720568909697],
  [200, 420, 42, false, -5.606436338516681], [200, 800, 0, false, 0.07642573763352406],
  [800, 420, 22, false, 10.352284704018292], [800, 100, 10, false, 0.8215121570473211],
  [800, 1200, 30, false, 9.876938726065292], [800, 420, 25, false, 10.562210831046478],
  [800, 420, 42, false, -5.606436338516151], [800, 800, 0, false, 0.07642573763961669],
  [2000, 420, 22, false, 10.828802935986081], [2000, 100, 10, false, 0.8215121570496243],
  [2000, 1200, 30, false, 10.487766783017786], [2000, 420, 25, false, 11.155590158207422],
  [2000, 420, 42, false, -5.606436338516151], [2000, 800, 0, false, 0.07642573763961669],
  [0, 420, 22, true, -0.4594793419988141], [100, 420, 22, true, 2.9440570915751088],
  [600, 420, 22, true, 4.27882717340179], [1500, 420, 22, true, 4.2812143279665875],
];

/** Fester Zufall (mulberry32), damit Fehler wiederholbar sind. */
function zufall(saat: number) {
  return () => {
    saat = (saat + 0x6d2b79f5) | 0;
    let t = Math.imul(saat ^ (saat >>> 15), 1 | saat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function laufe(h: Haushalt, u: Umwelt, sekunden: number) {
  const zahl: Partial<Record<EreignisArt, number>> = {};
  for (let i = 0; i < sekunden * 10; i++) {
    const r = schritt(h, u, .1);
    h = r.h;
    for (const e of r.ereignisse) zahl[e] = (zahl[e] ?? 0) + 1;
  }
  return { h, zahl };
}

const HELL: Umwelt = { ...STANDARD };
const DUNKEL: Umwelt = { ...STANDARD, licht: 0 };

describe("Rate", () => {
  it("rechnet wie vor dem Umzug", () => {
    for (const [I, co2, T, schatten, soll] of REFERENZ) expect(rate(I, co2, T, schatten)).toBeCloseTo(soll, 10);
  });

  it("brutto ist Netto plus Atmung und nie negativ", () => {
    expect(brutto(HELL)).toBeCloseTo(rate(800, 420, 22) + atmung(22), 10);
    expect(brutto(DUNKEL)).toBe(0);
  });

  it("findet den Kompensationspunkt", () => {
    const k = kompensation(420, 22)!;
    expect(rate(k, 420, 22)).toBeCloseTo(0, 6);
    expect(kompensation(420, 42)).toBeNull();
  });

  it("öffnet die Spalte mit dem Licht und schließt sie bei Hitze", () => {
    expect(oeffnung(DUNKEL)).toBeCloseTo(.08, 10);
    let vorher = 0;
    for (let licht = 0; licht <= 2000; licht += 10) {
      const o = oeffnung({ ...STANDARD, licht });
      expect(o).toBeGreaterThanOrEqual(vorher);
      expect(o).toBeLessThanOrEqual(1);
      vorher = o;
    }
    expect(oeffnung({ ...STANDARD, licht: 500 })).toBeGreaterThan(.9);
    expect(oeffnung({ ...STANDARD, co2: 1200 })).toBeLessThan(oeffnung(STANDARD));
    expect(oeffnung({ ...STANDARD, temp: 44 })).toBeLessThan(.1);
  });
});

describe("Haushalt", () => {
  it("verliert bei zufälligen Reglern nie ein Atom", () => {
    for (let lauf = 0; lauf < 200; lauf++) {
      const r = zufall(lauf + 1);
      const regler = (): Umwelt => ({ licht: r() < .3 ? 0 : r() * 2000, co2: 100 + r() * 1100, temp: r() * 45 });
      let h = neuerHaushalt(), u = regler(), fix = 0, zerlegt = 0, veratmet = 0, fertig = 0;
      const soll = JSON.stringify(atome(h));
      for (let i = 0; i < 400; i++) {
        if (r() < .05) u = regler();
        const s = schritt(h, u, r() * .4);
        h = s.h;
        for (const e of s.ereignisse) {
          if (e === "fixiert") fix++;
          if (e === "zuckerZerlegt") zerlegt++;
          if (e === "veratmet") veratmet++;
          if (e === "zuckerFertig") fertig++;
        }
        // Jeder Zucker besteht aus sechs Bausteinen, die fixiert wurden oder aus zerlegtem Zucker stammen.
        const stimmt = JSON.stringify(atome(h)) === soll && h.staerke <= STAERKE_MAX
          && [h.co2, h.wasser, h.o2, h.baustein, h.zucker, h.staerke].every(x => Number.isInteger(x) && x >= 0)
          && h.baustein === fix + 6 * zerlegt - veratmet - 6 * fertig;
        // 80 000 Schritte: expect() nur im Fehlerfall, sonst dauert der Test unter Last zu lange
        if (!stimmt) expect({ lauf, i, h, atome: atome(h) }).toBe(soll);
      }
    }
  });

  it("baut Zucker erst nach sechs Fixierungen", () => {
    let h = neuerHaushalt(), fix = 0, fertig = 0;
    for (let i = 0; i < 2000; i++) {
      const s = schritt(h, HELL, .1);
      h = s.h;
      for (const e of s.ereignisse) {
        if (e === "fixiert") fix++;
        if (e === "zuckerFertig") { fertig++; expect(fix).toBeGreaterThanOrEqual(6 * fertig); }
      }
    }
    expect(fertig).toBeGreaterThan(10);
  });

  it("speichert im Licht Stärke und gibt Zucker ab", () => {
    const { h, zahl } = laufe(neuerHaushalt(), HELL, 300);
    expect(h.staerke).toBe(STAERKE_MAX);
    expect(zahl.staerkeAuf).toBeGreaterThan(0);
    expect(zahl.zuckerRaus).toBeGreaterThan(0);
    expect(h.netto.o2).toBeLessThan(0);
    expect(h.netto.co2).toBeGreaterThan(0);
  });

  it("dreht im Dunkeln den Gasstrom um, auch ohne Stärke", () => {
    const warm = laufe(neuerHaushalt(), HELL, 60).h;
    const nacht = laufe(warm, DUNKEL, 60);
    expect(nacht.h.netto.o2).toBeGreaterThan(warm.netto.o2);
    expect(nacht.h.netto.co2).toBeLessThan(warm.netto.co2);
    expect(nacht.h.staerke).toBeLessThan(warm.staerke);
    const spaet = laufe(nacht.h, DUNKEL, 2000).h;
    expect(spaet.staerke).toBe(0);
    const danach = laufe(spaet, DUNKEL, 60);
    expect(danach.zahl.zuckerRein).toBeGreaterThan(0);
    expect(danach.h.netto.o2).toBeGreaterThan(spaet.netto.o2);
    expect(danach.h.netto.co2).toBeLessThan(spaet.netto.co2);
  });

  it("dreht die Richtung am Kompensationspunkt", () => {
    const k = kompensation(420, 22)!;
    for (const [licht, richtung] of [[k * 3, 1], [k / 3, -1]]) {
      const { h } = laufe(neuerHaushalt(), { ...STANDARD, licht }, 600);
      expect(Math.sign(h.netto.co2)).toBe(richtung);
      expect(Math.sign(h.netto.o2)).toBe(-richtung);
    }
  });

  it("ändert den alten Stand nicht und begrenzt den Zeitschritt", () => {
    const h = neuerHaushalt();
    const lang = schritt(h, HELL, 100);
    expect(h).toEqual(neuerHaushalt());
    expect(lang).toEqual(schritt(h, HELL, .25));
  });
});

describe("Texte und Zahlen für die Oberfläche", () => {
  it("nennt die Lage", () => {
    expect(gasstrom(HELL)).toBe(rate(800, 420, 22));
    expect(lageText(HELL)).toContain("Zucker im Plus");
    expect(lageText({ ...STANDARD, licht: kompensation(420, 22)! })).toContain("Gleichstand");
    expect(lageText(DUNKEL)).toContain("Atmung überwiegt");
  });

  it("nennt den Engpass", () => {
    expect(engpass(DUNKEL)).toBe("licht");
    expect(engpass({ licht: 100, co2: 420, temp: 22 })).toBe("licht");
    expect(engpass({ licht: 2000, co2: 150, temp: 24 })).toBe("co2");
    expect(engpass({ licht: 1500, co2: 1200, temp: 5 })).toBe("temp");
    expect(engpass({ licht: 800, co2: 420, temp: 44 })).toBe("temp");
  });

  it("rechnet ein Zeichen in Moleküle um", () => {
    expect(symbolWert(1) / 3.6132e21).toBeCloseTo(1, 4);
  });
});
