import { describe, expect, it } from "vitest";
import { SICHT_B, SICHT_H, SZENEN, baueSzene, dunstAnteil, faktor, kachelStellen, mitLuft, versatz } from "@/lib/spielalgo/parallax";
import { heldBilder, kachelBilder, schiffBilder, KACHEL } from "@/lib/spielalgo/figuren";
import { hex, lies, mitDunst, neuesBild, setze, umriss, vergroessert } from "@/lib/spielalgo/pixelbild";

const deckend = (px: Uint8ClampedArray) => { let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 0) n++; return n; };

describe("Parallax: Rechnung", () => {
  it("Faktor = 1 ÷ Abstand; Himmel steht, Vordergrund ist schneller", () => {
    expect(faktor(1)).toBe(1);
    expect(faktor(4)).toBe(0.25);
    expect(faktor(Infinity)).toBe(0);
    expect(faktor(0.5)).toBe(2);
    expect(faktor(4, "gleich")).toBe(1);
    expect(faktor(4, "kulisse")).toBe(0);
    expect(faktor(0.5, "kulisse")).toBe(1);
    expect(faktor(Infinity, "verkehrt")).toBeGreaterThan(faktor(1, "verkehrt"));
  });

  it("Versatz bleibt in 0 … Breite, auch rückwärts", () => {
    expect(versatz(100, 0.5, 640)).toBe(50);
    expect(versatz(-100, 1, 640)).toBe(540);
    expect(versatz(1300, 1, 640)).toBe(20);
  });

  it("Kachelstellen füllen die ganze Sicht", () => {
    for (const kamera of [0, 37, 640, 999, -55]) {
      const xs = kachelStellen(kamera, 0.4, 240);
      expect(xs[0]).toBeLessThanOrEqual(0);
      expect(xs[xs.length - 1] + 240).toBeGreaterThanOrEqual(SICHT_B);
    }
  });

  it("Dunst: nur hinter der Figurebene, Himmel nie", () => {
    expect(dunstAnteil({ tiefe: 1 }, 1)).toBe(0);
    expect(dunstAnteil({ tiefe: 0.5 }, 1)).toBe(0);
    expect(dunstAnteil({ tiefe: 4 }, 1)).toBeCloseTo(0.75);
    expect(dunstAnteil({ tiefe: Infinity, himmel: true }, 1)).toBe(0);
  });
});

describe("Parallax: Szenen", () => {
  it.each(SZENEN.map(s => s.id))("%s: kachelbare Ebenen von fern nach nah, jede mit Inhalt", id => {
    const s = baueSzene(id, 320, 3);
    expect(s.ebenen.length).toBeGreaterThanOrEqual(5);
    const tiefen = s.ebenen.map(e => e.tiefe);
    expect([...tiefen].sort((a, b) => b - a)).toEqual(tiefen);
    if (s.figur === "laeufer") expect(tiefen).toContain(1); // die Figur läuft auf der Ebene mit Abstand 1
    expect(tiefen.some(t => t < 1)).toBe(true);
    for (const e of s.ebenen) {
      expect(e.bild.b).toBe(320);
      expect(e.bild.h).toBe(SICHT_H);
      expect(e.bild.umlauf).toBe(true);
      expect(deckend(e.bild.px)).toBeGreaterThan(30);
    }
    expect(s.ebenen[0].himmel).toBe(true);
    expect(deckend(s.ebenen[0].bild.px)).toBe(320 * SICHT_H);
  });

  it("gleicher Seed = gleiche Szene, anderer Seed = andere", () => {
    const a = baueSzene("dorf", 320, 4), b = baueSzene("dorf", 320, 4), c = baueSzene("dorf", 320, 5);
    expect(a.ebenen[4].bild.px).toEqual(b.ebenen[4].bild.px);
    expect(a.ebenen[4].bild.px).not.toEqual(c.ebenen[4].bild.px);
  });

  it("Luftperspektive färbt ferne Ebenen Richtung Dunst", () => {
    const s = baueSzene("dorf", 320, 1);
    const berge = s.ebenen.find(e => e.id === "berge")!;
    const mit = mitLuft(berge, s.dunst, 1);
    let i = 3; while (berge.bild.px[i] === 0) i += 4;
    const abstand = (px: Uint8ClampedArray) => Math.abs(px[i - 3] - s.dunst[0]) + Math.abs(px[i - 2] - s.dunst[1]) + Math.abs(px[i - 1] - s.dunst[2]);
    expect(abstand(mit.px)).toBeLessThan(abstand(berge.bild.px));
    expect(mitLuft(s.ebenen.find(e => e.tiefe === 1)!, s.dunst, 1).px).toEqual(s.ebenen.find(e => e.tiefe === 1)!.bild.px);
  });
});

describe("Pixelbild und Figuren", () => {
  it("umlaufendes Bild zeichnet über den Rand hinweg weiter", () => {
    const b = neuesBild(10, 2, true);
    setze(b, 12, 0, hex("#ff0000"));
    setze(b, -1, 1, hex("#00ff00"));
    expect(lies(b, 2, 0)[0]).toBe(255);
    expect(lies(b, 9, 1)[1]).toBe(255);
  });

  it("Umriss und Vergrößern", () => {
    const b = neuesBild(1, 1);
    setze(b, 0, 0, hex("#ffffff"));
    const u = umriss(b, hex("#000000"));
    expect([u.b, u.h]).toEqual([3, 3]);
    expect(lies(u, 1, 0)[3]).toBe(255);
    expect(lies(u, 0, 0)[3]).toBe(0); // ohne Ecken
    expect(vergroessert(u, 4).b).toBe(12);
    expect(mitDunst(u, hex("#ff0000"), 0)).toBe(u);
  });

  it("Held, Schiff und Kacheln haben feste Größen", () => {
    const h = heldBilder();
    expect([h.stehen.b, h.stehen.h]).toEqual([14, 20]);
    expect(h.laufen).toHaveLength(4);
    for (const b of [...h.laufen, h.springen, h.fallen]) expect([b.b, b.h]).toEqual([14, 20]);
    expect(schiffBilder()).toHaveLength(2);
    const k = kachelBilder();
    expect(k.gras.b).toBe(KACHEL);
    expect(deckend(k.stachel.px)).toBeGreaterThan(20);
    expect(lies(k.stachelOben, 0, 0)).toEqual(lies(k.stachel, 0, 15));
  });
});
