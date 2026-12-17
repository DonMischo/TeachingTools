import { describe, expect, it } from "vitest";
import { bereichUmformen, DREHEN_LINKS, DREHEN_RECHTS, inhaltsRahmen, skalierenAuf, SPIEGELN_H, SPIEGELN_V } from "@/lib/pixel/umformen";

const W = 10, H = 10;
const zelle = (punkte: [number, number, number][]) => { const z = new Uint8Array(W * H); for (const [x, y, v] of punkte) z[y * W + x] = v; return z; };
const bei = (z: Uint8Array, x: number, y: number) => z[y * W + x];

describe("Pixel-Studio: Spiegeln und Transformieren", () => {
  it("Spiegeln in der Auswahl lässt den Rest stehen", () => {
    const z = zelle([[1, 1, 5], [5, 5, 7]]);
    bereichUmformen(z, W, H, { x: 4, y: 4, w: 4, h: 2 }, SPIEGELN_H);
    expect(bei(z, 1, 1)).toBe(5);
    expect(bei(z, 5, 5)).toBe(0);
    expect(bei(z, 6, 5)).toBe(7); // 4 + 3 − (5 − 4)
  });

  it("Spiegeln oben/unten und die Maske wird mitgespiegelt", () => {
    const z = zelle([[2, 2, 3]]);
    const maske = new Uint8Array([1, 0, 0, 0]);
    const a = bereichUmformen(z, W, H, { x: 2, y: 2, w: 2, h: 2, maske }, SPIEGELN_V);
    expect(bei(z, 2, 3)).toBe(3);
    expect(bei(z, 2, 2)).toBe(0);
    expect(a).toMatchObject({ x: 2, y: 3, w: 1, h: 1 }); // die Auswahl wandert mit dem Pixel
  });

  it("90° drehen: aus 4×2 wird 2×4 um dieselbe Mitte, im Uhrzeigersinn", () => {
    const z = zelle([[2, 4, 1], [3, 4, 2], [4, 4, 3], [5, 4, 4]]);
    const a = bereichUmformen(z, W, H, { x: 2, y: 4, w: 4, h: 2 }, DREHEN_RECHTS);
    expect(a).toMatchObject({ w: 2, h: 4 });
    // Mitte (4, 5) → neuer Bereich x 3…4, y 3…6; die Zeile 1 2 3 4 steht nun von oben nach unten rechts
    expect([bei(z, 4, 3), bei(z, 4, 4), bei(z, 4, 5), bei(z, 4, 6)]).toEqual([1, 2, 3, 4]);
    expect(bei(z, 2, 4)).toBe(0);
  });

  it("links und rechts drehen heben sich auf", () => {
    const z = zelle([[2, 4, 1], [3, 4, 2], [4, 4, 3]]), vorher = z.slice();
    const r = { x: 2, y: 3, w: 3, h: 3 };
    bereichUmformen(z, W, H, r, DREHEN_RECHTS);
    bereichUmformen(z, W, H, r, DREHEN_LINKS);
    expect(z).toEqual(vorher);
  });

  it("Skalieren vergrößert ohne neue Farben, die Mitte bleibt, am Rand wird abgeschnitten", () => {
    const z = zelle([[4, 4, 2], [5, 4, 3], [4, 5, 2], [5, 5, 3]]);
    const a = bereichUmformen(z, W, H, { x: 4, y: 4, w: 2, h: 2 }, skalierenAuf(4, 4));
    expect(a).toMatchObject({ x: 3, y: 3, w: 4, h: 4 });
    expect([...new Set(z)].sort()).toEqual([0, 2, 3]);
    expect(bei(z, 3, 3)).toBe(2); expect(bei(z, 6, 6)).toBe(3);
    const rand = zelle([[8, 8, 1], [9, 8, 1], [8, 9, 1], [9, 9, 1]]);
    expect(bereichUmformen(rand, W, H, { x: 8, y: 8, w: 2, h: 2 }, skalierenAuf(6, 6))?.w).toBe(4); // x 6…11 → bis 9 abgeschnitten
  });

  it("Inhaltsrahmen umfasst mehrere Zellen, leer = null", () => {
    expect(inhaltsRahmen([zelle([[2, 3, 1]]), zelle([[6, 8, 1]])], W, H)).toEqual({ x: 2, y: 3, w: 5, h: 6 });
    expect(inhaltsRahmen([zelle([])], W, H)).toBeNull();
  });
});
