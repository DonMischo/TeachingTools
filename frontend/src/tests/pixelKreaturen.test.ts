import { describe, expect, it } from "vitest";
import { KREATUREN, KREATUR_ZEILEN, kreaturProjekt } from "@/lib/pixel/kreaturen";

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

  it("baut aus einem Bogen 16 Bilder mit vier Tags und genau seinen Farben", () => {
    const B = 256;
    const rgba = new Uint8ClampedArray(B * B * 4);
    const setze = (x: number, y: number, r: number, g: number, b: number) => { const i = (y * B + x) * 4; rgba.set([r, g, b, 255], i); };
    setze(0, 0, 255, 0, 0);        // Bild 0
    setze(64 + 5, 7, 0, 255, 0);   // Bild 1
    setze(192 + 63, 192 + 63, 255, 0, 0); // Bild 15, gleiche Farbe wie Bild 0
    const p = kreaturProjekt("Test", rgba);
    expect(p.bilder).toHaveLength(16);
    expect(p.palette).toEqual(["#ff0000", "#00ff00"]);
    expect(p.tags.map(t => t.name)).toEqual(KREATUR_ZEILEN);
    expect(p.tags[3]).toMatchObject({ von: 12, bis: 15 });
    const z = Object.values(p.zellen)[0];
    expect(z[0][0]).toBe(1);
    expect(z[1][7 * 64 + 5]).toBe(2);
    expect(z[15][63 * 64 + 63]).toBe(1);
    expect(z[2].every(v => v === 0)).toBe(true);
  });
});
