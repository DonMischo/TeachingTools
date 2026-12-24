// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  GEWEBE_TEIL, ZIEL_CHLOROPLAST, erzeugeGewebe, zeichneGewebe, zeichneSpalt, type GewebeWahl,
} from "@/lib/mikroskop/gewebe";
import { randOben, randUnten } from "@/lib/mikroskop/gewebeForm";
import { BREIT, HOCH, Stift, neuesBild, type SichtUm } from "@/lib/mikroskop/raster";

const gewebe = erzeugeGewebe(1);
function zeichne(sicht: SichtUm = { x: 0, y: 0, b: 250 }, wahl?: GewebeWahl) {
  const bild = neuesBild();
  const stift = new Stift(bild, sicht);
  zeichneGewebe(stift, gewebe, wahl);
  return { bild, stift };
}
const { bild, stift } = zeichne();
const anzahl = (teil: Uint8Array, nr: number) => teil.filter((t) => t === nr).length;

describe("Gewebe", () => {
  it("entsteht immer gleich, auch ohne Chloroplasten", () => {
    const zweites = neuesBild();
    zeichneGewebe(new Stift(zweites, { x: 0, y: 0, b: 250 }), erzeugeGewebe(1));
    expect(zweites).toEqual(bild);
    expect(zeichne(undefined, { chloroplasten: false }).bild).toEqual(zeichne(undefined, { chloroplasten: false }).bild);
  });

  it("lässt sich ohne Spalt zeichnen und ergänzen", () => {
    const ohne = zeichne(undefined, { spalt: false });
    zeichneSpalt(ohne.stift, gewebe, 0.7);
    expect(ohne.bild).toEqual(bild);
  });

  it("zeigt jeden Teil mit mindestens 12 Pixeln", () => {
    const rippe = zeichne({ x: -900, y: 170, b: 700 }).bild;
    for (const [name, nr] of Object.entries(GEWEBE_TEIL)) {
      expect(nr, name).toBeGreaterThan(0);
      expect(anzahl(name === "mr" ? rippe.teil : bild.teil, nr), name).toBeGreaterThanOrEqual(12);
    }
  });

  it("nutzt mindestens 24 Farben der Palette", () => {
    const farben = new Set(bild.farbe);
    expect(farben.size).toBeGreaterThanOrEqual(24);
    expect(Math.max(...farben)).toBeLessThan(32);
  });

  it("hat im Schwammgewebe etwa 45 % Luft", () => {
    let luft = 0, alle = 0;
    for (let sy = 0; sy < HOCH; sy++) {
      const y = stift.yUm(sy);
      if (y < -5 || y > 46) continue;
      for (let sx = 0; sx < BREIT; sx++) {
        alle++;
        const t = bild.teil[sy * BREIT + sx];
        if (t === GEWEBE_TEIL.ic) luft++;
      }
    }
    expect(luft / alle).toBeGreaterThan(0.36);
    expect(luft / alle).toBeLessThan(0.5);
  });

  it("markiert Luft nur innerhalb des Blatts", () => {
    for (const sicht of [{ x: 0, y: 0, b: 250 }, { x: -420, y: 60, b: 2500 }]) {
      const r = zeichne(sicht);
      for (let i = 0; i < r.bild.teil.length; i++) {
        if (r.bild.teil[i] !== GEWEBE_TEIL.ic) continue;
        const x = r.stift.xUm(i % BREIT), y = r.stift.yUm(Math.floor(i / BREIT));
        expect(y >= randOben(x) && y <= randUnten(x), `${x} ${y}`).toBe(true);
      }
    }
  });

  it("hat die Zielzelle mit dem Ziel-Chloroplasten an der festen Stelle", () => {
    const zelle = gewebe.palisaden.find((z) => z.cx === 8);
    expect(zelle).toMatchObject({ breite: 14.5, oben: -46, unten: -6 });
    expect(gewebe.chloroplasten).toContainEqual(
      expect.objectContaining({ zelle: zelle?.id, winkel: 0, ...ZIEL_CHLOROPLAST }),
    );
    expect(bild.teil[stift.sy(-25.5) * BREIT + stift.sx(8)]).toBe(GEWEBE_TEIL.pal);
  });

  it("lässt die Palisaden an die obere Oberhaut stoßen", () => {
    for (const z of gewebe.palisaden) {
      const deck = gewebe.oben.find((d) => z.cx >= d.x0 && z.cx < d.x1);
      if (deck) expect(Math.abs(z.oben - deck.unten(z.cx))).toBeLessThan(1.2);
    }
  });

  it("legt die Zellkerne ganz in ihre Zelle", () => {
    for (const z of [...gewebe.oben, ...gewebe.unten, ...gewebe.palisaden]) {
      if (!z.kern) continue;
      const { x, y, a, b } = z.kern;
      for (const [px, py] of [[x - a, y], [x + a, y], [x, y - b], [x, y + b]]) expect(z.sdf(px, py)).toBeLessThan(0);
    }
  });
});
