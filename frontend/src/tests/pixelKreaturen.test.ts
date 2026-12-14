import { describe, expect, it } from "vitest";
import { KREATUREN, KREATUR_SPALTEN, KREATUR_ZEILEN, kreaturProjekt, zeilenVon, ZEILEN_MS } from "@/lib/pixel/kreaturen";

describe("Pixel-Studio: Kreaturen-Bögen", () => {
  it("Liste: eindeutige ids, keine ausgelassenen Wesen", () => {
    const ids = KREATUREN.map(k => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const weg of ["aswang", "strigoi", "chupacabra", "vampir", "succubus", "incubus", "lilith"]) expect(ids).not.toContain(weg);
    for (const k of KREATUREN) {
      expect(k.name.length, k.id).toBeGreaterThan(1);
      expect(k.info.length, k.id).toBeGreaterThan(10);
      expect(k.fuss).toBeLessThan(64);
    }
  });

  it("baut aus einem Bogen acht Bilder je Zeile mit einem Tag je Zeile und genau seinen Farben", () => {
    const B = 512;
    const H = 320;
    const rgba = new Uint8ClampedArray(B * H * 4);
    const setze = (x: number, y: number, r: number, g: number, b: number) => { const i = (y * B + x) * 4; rgba.set([r, g, b, 255], i); };
    setze(0, 0, 255, 0, 0);        // Bild 0
    setze(64 + 5, 7, 0, 255, 0);   // Bild 1
    setze(448 + 63, 256 + 63, 255, 0, 0); // Bild 39 (letztes der fünften Zeile), gleiche Farbe wie Bild 0
    const p = kreaturProjekt("Test", rgba);
    expect(KREATUR_SPALTEN).toBe(8);
    expect(p.bilder).toHaveLength(40);
    expect(p.palette).toEqual(["#ff0000", "#00ff00"]);
    expect(p.tags.map(t => t.name)).toEqual(KREATUR_ZEILEN);
    expect(p.tags[3]).toMatchObject({ von: 24, bis: 31 });
    expect(p.bilder[8].dauer).toBe(ZEILEN_MS[1]);
    const z = Object.values(p.zellen)[0];
    expect(z[0][0]).toBe(1);
    expect(z[1][7 * 64 + 5]).toBe(2);
    expect(z[39][63 * 64 + 63]).toBe(1);
    expect(z[2].every(v => v === 0)).toBe(true);
  });

  it("lässt Zeilen weg, die ein Wesen nicht hat, und nennt die zweite Bewegung beim Namen", () => {
    const rgba = new Uint8ClampedArray(512 * 320 * 4);
    const goblin = KREATUREN.find(k => k.id === "goblin")!;
    expect(zeilenVon(goblin)).toEqual([0, 1, 2, 4]);
    const p = kreaturProjekt("Goblin", rgba, 512, zeilenVon(goblin), goblin.zweit);
    expect(p.bilder).toHaveLength(32);
    expect(p.tags.map(t => t.name)).toEqual(["ruhig", "bewegen", "aktion", "rennen"]);
    expect(p.tags[3]).toMatchObject({ von: 24, bis: 31 });
    expect(zeilenVon(KREATUREN.find(k => k.id === "wichtel")!)).toEqual([0, 1, 2, 3]);
  });
});
