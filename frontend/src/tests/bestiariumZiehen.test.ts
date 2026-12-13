import { describe, expect, it } from "vitest";
import { KARTEN, type Klasse } from "@/lib/bestiarium/daten";
import {
  AUSBRUCH, FALL_HOEHE, KACHEL_SPALTEN, KACHEL_ZEILEN, PUNKTE, PUNKT_ABSTAND, SPRUENGE, STEIN_DAUER, STEIN_SPITZE,
  bogen, fallen, kachelWeg, kacheln, punktOrt, punktZeit, stein, wackeln, wackelWeite, ziehPlan,
} from "@/lib/bestiarium/ziehen";

describe("Nachziehen als Szene: Zeitplan", () => {
  it("jede Karte läuft ihre Takte der Reihe nach, die nächste baut sich, während die vorige zur Hand fährt", () => {
    const plan = ziehPlan([1, 3, 2]);
    for (const tk of plan.takte) {
      const folge = [tk.start, tk.wackeln, tk.drehen, tk.punkte, tk.flug, tk.fallen, tk.aufprall, tk.ende];
      expect([...folge].sort((a, b) => a - b)).toEqual(folge);
    }
    for (let i = 1; i < plan.takte.length; i++) {
      expect(plan.takte[i].start).toBeGreaterThan(plan.takte[i - 1].punkte);   // die Mitte gehört erst der vorigen Karte und ihren Punkten
      expect(plan.takte[i].start).toBeLessThan(plan.takte[i - 1].flug);
      expect(plan.takte[i].wackeln).toBeLessThan(plan.takte[i - 1].ende);     // eingerastet, während die vorige noch fällt
    }
    expect(plan.dauer).toBeGreaterThanOrEqual(plan.takte[2].ende);
  });

  it("mehr Sterne wackeln länger; viele Karten laufen schneller, damit die Szene kurz bleibt", () => {
    const [a] = ziehPlan([1]).takte, [b] = ziehPlan([3]).takte;
    expect(b.drehen - b.wackeln).toBeGreaterThan(a.drehen - a.wackeln);
    expect([1, 2, 3].map(wackelWeite)).toEqual([3, 6, 10]);
    expect(ziehPlan([2]).tempo).toBe(1);
    expect(ziehPlan([2, 2, 2, 2]).tempo).toBeGreaterThan(1);
    expect(ziehPlan([2, 2, 2, 2]).dauer).toBeLessThan(6.5);
    expect(ziehPlan(Array(12).fill(2)).tempo).toBeLessThanOrEqual(1.45);
    expect(ziehPlan([])).toEqual({ takte: [], tempo: 1, dauer: 0 });
  });
});

describe("Nachziehen als Szene: Takte", () => {
  it("20 Kacheln decken die Karte lückenlos ab und sind am Ende des Bauens alle eingerastet", () => {
    const ks = kacheln(112, 151);
    expect(ks).toHaveLength(KACHEL_SPALTEN * KACHEL_ZEILEN);
    expect(ks.reduce((n, k) => n + k.w * k.h, 0)).toBe(112 * 151);
    const plan = ziehPlan([2]).takte[0];
    expect(ks.every(k => kachelWeg(k, plan.wackeln - plan.start) === 1)).toBe(true);
    expect(ks.every(k => kachelWeg(k, 0) === 0)).toBe(true);
  });

  it("wackelt verdeckt höchstens so weit, wie die Sterne erlauben", () => {
    for (const s of [1, 2, 3]) {
      let max = 0;
      for (let t = 0; t < 0.6; t += 0.003) max = Math.max(max, Math.abs(wackeln(s, t).x));
      expect(max).toBeLessThanOrEqual(wackelWeite(s) + 1e-9);
      expect(max).toBeGreaterThan(wackelWeite(s) * 0.8);
    }
  });

  it("zehn Punkte, 0,025 s nacheinander, auf dem Bogen zwischen Mitte und Platz", () => {
    expect(PUNKTE).toBe(10);
    expect(punktZeit(1) - punktZeit(0)).toBeCloseTo(PUNKT_ABSTAND);
    expect(punktOrt(0)).toBeGreaterThan(0);
    expect(punktOrt(PUNKTE - 1)).toBeLessThan(1);
    const a = { x: 400, y: 300 }, b = { x: 200, y: 600 };
    expect(bogen(a, b, 0)).toEqual(a);
    expect(bogen(a, b, 1)).toEqual(b);
    expect(bogen(a, b, 0.1).y).toBeLessThan(a.y);  // der Bogen steigt erst an, dann fällt er zur Hand
  });

  it("fällt auf den Platz und springt 22 px, dann 7 px; drei Aufpralle", () => {
    expect(fallen(0).hoehe).toBe(FALL_HOEHE);
    let hoch1 = 0, hoch2 = 0, zuletzt = 0;
    for (let t = 0; t < 1; t += 0.001) {
      const f = fallen(t);
      expect(f.aufpralle).toBeGreaterThanOrEqual(zuletzt);
      zuletzt = f.aufpralle;
      if (f.aufpralle === 1) hoch1 = Math.max(hoch1, f.hoehe);
      if (f.aufpralle === 2) hoch2 = Math.max(hoch2, f.hoehe);
    }
    expect(hoch1).toBeCloseTo(SPRUENGE[0], 0);
    expect(hoch2).toBeCloseTo(SPRUENGE[1], 0);
    expect(fallen(1)).toMatchObject({ hoehe: 0, aufpralle: 3 });
  });

  it("der Sternstein springt auf 260 % und ist 0,5 s zu sehen", () => {
    let spitze = 0;
    for (let t = 0; t <= STEIN_DAUER; t += 0.005) spitze = Math.max(spitze, stein(t).skala);
    expect(spitze).toBeCloseTo(STEIN_SPITZE, 5);
    expect(stein(0.25).sicht).toBe(1);
    expect(stein(STEIN_DAUER + 0.01).sicht).toBe(0);
    expect(stein(STEIN_DAUER).skala).toBeCloseTo(1, 5);
  });

  it("jede Klasse hat ihren eigenen Ausbruch", () => {
    const klassen = [...new Set(KARTEN.map(k => k.klasse))] as Klasse[];
    expect(klassen.every(k => AUSBRUCH[k])).toBe(true);
    expect(new Set(Object.values(AUSBRUCH)).size).toBe(Object.keys(AUSBRUCH).length);
  });
});
