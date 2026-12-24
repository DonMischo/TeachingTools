/** Die Pixelbilder zu »Nah und fern«: Strahlen treffen sich, das Bild steht kopf, Unschärfe. */
import { describe, expect, it } from "vitest";
import { D0, akkommodation } from "@/lib/anatomie/auge/optik";
import { AUGE_NORMAL } from "@/lib/anatomie/auge/schnitt";
import { gesehen, netzhautbild, strahlengang, zeichneSzene } from "@/lib/anatomie/auge/szene";
import type { PixelBild } from "@/lib/anatomie/typen";

const scharf = (a: number) => ({ abstandM: a, brechkraft: D0 + akkommodation(a, 24, 0), brille: 0, form: AUGE_NORMAL });

/** Mitte aller Punkte, die eine Bedingung erfüllen. */
function mitte(b: PixelBild, ok: (r: number, g: number, bl: number) => boolean): [number, number] {
  let x = 0, y = 0, n = 0;
  for (let i = 0; i < b.breite * b.hoehe; i++) {
    if (!ok(b.farben[i * 4], b.farben[i * 4 + 1], b.farben[i * 4 + 2])) continue;
    x += i % b.breite; y += Math.floor(i / b.breite); n++;
  }
  expect(n).toBeGreaterThan(0);
  return [x / n, y / n];
}
const flamme = (r: number, g: number, b: number) => r > 230 && g > 200 && b < 100;
const messing = (r: number, g: number, b: number) => [[248, 220, 120], [216, 172, 56], [176, 128, 31]].some(f => f[0] === r && f[1] === g && f[2] === b);

function kanten(b: PixelBild) {
  let n = 0;
  for (let y = 0; y < b.hoehe; y++) for (let x = 1; x < b.breite; x++) {
    const i = (y * b.breite + x) * 4;
    if (Math.abs(b.farben[i] - b.farben[i - 4]) + Math.abs(b.farben[i + 1] - b.farben[i - 3]) > 80) n++;
  }
  return n;
}

describe("Strahlengang", () => {
  it("bei scharfem Bild treffen sich die Strahlen auf der Netzhaut", () => {
    for (const a of [0.1, 0.5, 3, Infinity]) {
      const w = strahlengang(scharf(a));
      expect(w.strahlen).toHaveLength(6);
      for (const s of w.strahlen) {
        const [x, y] = s.punkte[s.punkte.length - 1];
        const f = w.scharf[s.von];
        expect(Math.hypot(x - f[0], y - f[1])).toBeLessThanOrEqual(1);
        expect(Math.abs(x - w.netzhaut(y))).toBeLessThanOrEqual(1);
        expect(s.gestrichelt).toEqual([]);
      }
      expect(w.scharf.spitze[1]).toBeGreaterThan(80);   // Spitze landet unten
      expect(w.scharf.fuss[1]).toBeLessThan(80);
    }
  });
  it("das gezeichnete Bild bleibt vor dem blinden Fleck: höchstens 2,6 mm neben der Mitte", () => {
    for (const a of [0.08, 0.1, 0.12, 0.25, 1, Infinity]) for (const laenge of [21, 24, 27]) for (const brechkraft of [D0, D0 + 12]) {
      const w = strahlengang({ abstandM: a, brechkraft, brille: 0, form: { ...AUGE_NORMAL, laenge } });
      for (const s of w.strahlen.filter((_, i) => i % 3 === 1))   // Mittelstrahlen
        expect(Math.abs(s.punkte[s.punkte.length - 1][1] - 80)).toBeLessThanOrEqual(2.6 * 4.6);
    }
  });
  it("unscharf: der Treffpunkt liegt davor oder dahinter", () => {
    const vor = strahlengang({ ...scharf(Infinity), brechkraft: D0 + 5 });
    expect(vor.scharf.spitze[0]).toBeLessThan(vor.netzhaut(vor.scharf.spitze[1]) - 4);
    const hinter = strahlengang({ ...scharf(0.1), brechkraft: D0 });
    expect(hinter.scharf.spitze[0]).toBeGreaterThan(hinter.netzhaut(hinter.scharf.spitze[1]) + 4);
    expect(hinter.strahlen[0].gestrichelt).toHaveLength(2);
  });
});

describe("Bilder", () => {
  it("auf der Netzhaut steht die Kerze kopf und seitenverkehrt, gesehen wird sie richtig", () => {
    const o = { abstandM: 0.25, unschaerfeMm: 0 };
    const n = netzhautbild(o), g = gesehen(o);
    expect([n.breite, n.hoehe, g.breite, g.hoehe]).toEqual([64, 64, 64, 64]);
    expect(mitte(g, flamme)[1]).toBeLessThan(28);
    expect(mitte(n, flamme)[1]).toBeGreaterThan(36);
    // der Ringgriff sitzt rechts, auf der Netzhaut also links
    // wie weit reicht der Halter links und rechts von der Flamme?
    const ausladung = (b: PixelBild) => {
      const achse = mitte(b, flamme)[0];
      const xs = [...Array(b.breite * b.hoehe).keys()].filter(k => messing(b.farben[k * 4], b.farben[k * 4 + 1], b.farben[k * 4 + 2])).map(k => k % b.breite);
      return { links: achse - Math.min(...xs), rechts: Math.max(...xs) - achse };
    };
    expect(ausladung(g).rechts).toBeGreaterThan(ausladung(g).links + 3);
    expect(ausladung(n).links).toBeGreaterThan(ausladung(n).rechts + 3);
  });
  it("mehr Unschärfe, weniger harte Kanten", () => {
    const k = [0, 0.2, 0.6].map(u => kanten(gesehen({ abstandM: 0.25, unschaerfeMm: u })));
    expect(k[1]).toBeLessThan(k[0]);
    expect(k[2]).toBeLessThan(k[1]);
  });
  it("gleiche Eingabe, gleiches Bild", () => {
    expect(zeichneSzene(scharf(0.3)).farben).toEqual(zeichneSzene(scharf(0.3)).farben);
    expect(netzhautbild({ abstandM: 1, unschaerfeMm: 0.3 }).farben).toEqual(netzhautbild({ abstandM: 1, unschaerfeMm: 0.3 }).farben);
    expect([zeichneSzene(scharf(1)).breite, zeichneSzene(scharf(1)).hoehe]).toEqual([320, 160]);
  });
});
