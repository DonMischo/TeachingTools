import { describe, expect, it } from "vitest";
import { hochskalieren, scale2x } from "@/components/ruhesafari/stile/pixel/scale2x";

const bild = (zeilen: string[]) => {
  const h = zeilen.length;
  const b = zeilen[0].length;
  return { b, h, px: Uint32Array.from(zeilen.join("").split("").map(c => (c === "#" ? 1 : 0))) };
};
const text = (px: Uint32Array, b: number) =>
  Array.from({ length: px.length / b }, (_, y) => [...px.slice(y * b, (y + 1) * b)].map(v => (v ? "#" : ".")).join(""));

describe("Ruhe-Safari: Scale2x", () => {
  it("verdoppelt Flächen ohne Änderung", () => {
    const { b, h, px } = bild(["##", "##"]);
    expect(text(scale2x(px, b, h), b * 2)).toEqual(["####", "####", "####", "####"]);
  });

  it("glättet eine Treppe (Diagonale)", () => {
    const { b, h, px } = bild(["#..", "##.", "###"]);
    expect(text(scale2x(px, b, h), b * 2)).toEqual([
      "##....",
      "###...",
      "###...",
      "#####.",
      "######",
      "######",
    ]);
  });

  it("erfindet keine neuen Farben und skaliert 4-fach", () => {
    const quelle = Uint32Array.from([7, 9, 9, 7]);
    const vier = hochskalieren(quelle, 2, 2, 4);
    expect(vier.length).toBe(64);
    expect(new Set(vier)).toEqual(new Set([7, 9]));
    expect(hochskalieren(quelle, 2, 2, 1)).toBe(quelle);
  });
});
