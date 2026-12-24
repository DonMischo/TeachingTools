/** Hörmodell, Klangstück und Auswertung der Stimme. */
import { describe, expect, it } from "vitest";
import {
  druckverstaerkung, erlaubteZeit, huelle, hzAmOrt, impulse, laufzeit, ort, schaden, schall, staerke, welle, zeitText,
} from "@/lib/anatomie/ohr/hoeren";
import { anregung, staerksteHz, STUECK, tonPegel } from "@/lib/anatomie/ohr/klang";

const gipfel = (a: ArrayLike<number>) => Array.from(a).reduce((beste, v, i, alle) => (v > alle[beste] ? i : beste), 0);

describe("Ort in der Schnecke", () => {
  it("fällt stetig mit der Tonhöhe und bleibt im Hörbereich", () => {
    let zuvor = 2;
    for (let hz = 20; hz <= 20000; hz *= 1.1) {
      const s = ort(hz);
      expect(s).toBeLessThan(zuvor);
      expect(hzAmOrt(s) / hz).toBeCloseTo(1, 2);
      zuvor = s;
    }
    expect(ort(20000)).toBeLessThan(0.02);
    expect(ort(20)).toBeGreaterThan(0.98);
    expect(ort(5)).toBe(ort(20));
    expect(hzAmOrt(-1)).toBe(20000);
    expect(hzAmOrt(2)).toBe(20);
  });
});

describe("Wanderwelle", () => {
  const n = 500;
  it("hat den Gipfel am Ort des Tons, flach davor und steil dahinter", () => {
    const h = huelle([{ hz: 1000, db: 60 }], n);
    const g = gipfel(h);
    expect(g / (n - 1)).toBeCloseTo(ort(1000), 2);
    expect(h[g - 40]).toBeGreaterThan(h[g + 40] * 3);
  });
  it("zwei Töne geben zwei Gipfel", () => {
    const h = huelle([{ hz: 300, db: 60 }, { hz: 4000, db: 60 }], n);
    for (const hz of [300, 4000]) {
      const i = Math.round(ort(hz) * (n - 1));
      expect(h[i]).toBeCloseTo(0.5, 2);
    }
    expect(h[Math.round(((ort(300) + ort(4000)) / 2) * (n - 1))]).toBeLessThan(0.3);
  });
  it("wächst mit der Lautstärke", () => {
    expect(staerke(20)).toBeCloseTo(0.08, 1);
    expect(staerke(60)).toBeCloseTo(0.5);
    expect(staerke(100)).toBeCloseTo(1);
    for (let db = 0; db < 110; db += 5) expect(staerke(db + 5)).toBeGreaterThanOrEqual(staerke(db));
  });
  it("läuft zur Spitze: derselbe Zustand liegt kurz darauf weiter hinten", () => {
    const ton = { hz: 1000, db: 80 }, g = Math.round(ort(1000) * (n - 1));
    const jetzt = welle([ton], n, 0), dann = welle([ton], n, 0.0001);
    const h = huelle([ton], n);
    const phasenbild = (w: Float32Array) => Array.from(w, (v, i) => v / (h[i] || 1));
    const nullstelle = (w: number[], ab: number) => { let i = ab; while (i < n - 1 && !(w[i] < 0 && w[i + 1] >= 0)) i++; return i; };
    const vorher = nullstelle(phasenbild(jetzt), g - 80);
    expect(nullstelle(phasenbild(dann), vorher - 3)).toBeGreaterThan(vorher);
    expect(Math.max(...Array.from(jetzt, Math.abs))).toBeLessThanOrEqual(1);
  });
  it("der Schall bleibt zwischen −1 und 1", () => {
    for (let t = 0; t < 0.01; t += 0.0003) expect(Math.abs(schall([{ hz: 440, db: 110 }, { hz: 700, db: 110 }], t))).toBeLessThanOrEqual(1);
    expect(schall([], 1)).toBe(0);
  });
});

describe("Mittelohr, Nerv, Richtung, Lärm", () => {
  it("verstärkt den Druck etwa 22-fach", () => {
    const d = druckverstaerkung();
    expect(d.faktor).toBeCloseTo(22.3, 1);
    expect(d.db).toBeCloseTo(27, 0);
    expect(d.ohneDb).toBeCloseTo(30);
  });
  it("die Nervenfaser feuert zwischen etwa 50 und 250 mal je Sekunde", () => {
    expect(impulse(0)).toBeCloseTo(50, -1);
    expect(impulse(120)).toBeCloseTo(250, -1);
    for (let db = 0; db < 120; db += 10) expect(impulse(db + 10)).toBeGreaterThan(impulse(db));
  });
  it("Laufzeit: vorn und hinten gleichzeitig, höchstens 0,7 ms", () => {
    expect(laufzeit(0)).toBe(0);
    expect(laufzeit(180)).toBeCloseTo(0, 9);
    expect(laufzeit(90) * 1000).toBeCloseTo(0.66, 2);
    expect(laufzeit(-90)).toBeCloseTo(-laufzeit(90), 9);
    expect(laufzeit(270)).toBeCloseTo(laufzeit(-90), 9);
    expect(laufzeit(150)).toBeCloseTo(laufzeit(30), 9);
    for (let w = -360; w <= 360; w += 5) expect(Math.abs(laufzeit(w))).toBeLessThanOrEqual(0.0007);
  });
  it("erlaubte Zeit halbiert sich je 3 dB", () => {
    expect(erlaubteZeit(85)).toBe(480);
    expect(erlaubteZeit(88)).toBe(240);
    expect(erlaubteZeit(100)).toBe(15);
    expect(zeitText(erlaubteZeit(100))).toBe("15 Minuten");
    expect(zeitText(erlaubteZeit(85))).toBe("8 Stunden");
    expect(schaden(100, 15)).toBe(0);
    expect(schaden(100, 120)).toBeGreaterThan(schaden(100, 60));
    expect(schaden(120, 100000)).toBe(1);
  });
});

describe("Ton und Stimme", () => {
  it("der Ausgang bleibt leise, hohe Töne noch leiser", () => {
    expect(2 * tonPegel({ hz: 440, db: 200 })).toBeLessThanOrEqual(1);
    expect(tonPegel({ hz: 5000, db: 80 })).toBeLessThan(tonPegel({ hz: 440, db: 80 }));
  });
  it("das Klangstück liegt zwischen 500 Hz und 8 kHz", () => {
    for (const n of STUECK) {
      expect(n.hz).toBeGreaterThanOrEqual(500);
      expect(n.bis ?? n.hz).toBeLessThanOrEqual(8000);
    }
  });
  it("die Anregung liegt am Ort der Frequenz, Rauschboden zählt nicht", () => {
    const rate = 48000, s = new Uint8Array(2048).fill(30), n = 320;
    expect(Math.max(...anregung(s, rate, n))).toBe(0);
    expect(staerksteHz(s, rate)).toBeNull();
    const k = Math.round(1000 / (rate / 4096));
    s[k] = 220;
    const a = anregung(s, rate, n);
    expect(gipfel(a) / (n - 1)).toBeCloseTo(ort(1000), 1);
    expect(a[gipfel(a)]).toBeGreaterThan(0.5);
    expect(staerksteHz(s, rate)! / 1000).toBeCloseTo(1, 1);
    const db = new Float32Array(2048).fill(-100);
    db[k] = -30;
    expect(Math.max(...anregung(db, rate, n))).toBeGreaterThan(0.8);
  });
});
