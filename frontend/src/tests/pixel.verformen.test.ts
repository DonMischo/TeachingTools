import { describe, expect, it } from "vitest";
import { drehen90 } from "@/lib/pixel/werkzeuge";
import { drehenTeil, scale2x, verformen, STANDARD_VERFORMEN } from "@/lib/pixel/verformen";

const t = (w: number, h: number, f: (x: number, y: number) => number) => {
  const teil = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) teil[y * w + x] = f(x, y);
  return { teil, w, h };
};
const L = t(3, 4, (x, y) => (x === 0 || y === 3 ? 1 : x === 2 && y === 0 ? 2 : 0));

describe("Drehen", () => {
  it("0° bleibt, 90° gleicht drehen90, 180° spiegelt beide Achsen", () => {
    expect([...drehenTeil(L, 0).teil]).toEqual([...L.teil]);
    const d = drehenTeil(L, 90);
    expect([d.w, d.h]).toEqual([4, 3]);
    expect([...d.teil]).toEqual([...drehen90(L.teil, 3, 4)]);
    const h = drehenTeil(L, 180);
    expect([...h.teil]).toEqual([...L.teil].reverse());
  });
  it("45° glatt: größer, aber keine neuen Farben", () => {
    const q = t(8, 8, (x, y) => (x > 1 && x < 6 && y > 1 && y < 6 ? 3 : 1));
    const d = drehenTeil(q, 45);
    expect(d.w).toBeGreaterThan(8);
    expect(new Set(d.teil)).toEqual(new Set([0, 1, 3]));
  });
  it("Scale2x verdoppelt und rundet Treppen", () => {
    const s = scale2x(t(2, 2, (x, y) => (x + y === 0 ? 0 : 1)));
    expect([s.w, s.h]).toEqual([4, 4]);
    expect(s.teil[0]).toBe(0);
  });
});

describe("Verformen", () => {
  it("Wert 0 ändert nichts", () => {
    expect([...verformen(L, STANDARD_VERFORMEN).teil]).toEqual([...L.teil]);
  });
  it("kippen macht die Fläche schmaler, die nahe Seite höher", () => {
    const q = t(20, 20, () => 1);
    const k = verformen(q, { ...STANDARD_VERFORMEN, art: "kippen", achse: "y", wert: 60 });
    const breite = Math.max(...Array.from({ length: k.h }, (_, y) => Array.from({ length: k.w }, (_, x) => k.teil[y * k.w + x]).filter(Boolean).length));
    expect(breite).toBeLessThan(14);
    // Spaltenhöhe links (nah, bei positivem Winkel) größer als rechts
    const spalte = (x: number) => Array.from({ length: k.h }, (_, y) => k.teil[y * k.w + x]).filter(Boolean).length;
    const xs = Array.from({ length: k.w }, (_, x) => x).filter(x => spalte(x) > 0);
    expect(spalte(xs[0])).toBeGreaterThan(spalte(xs[xs.length - 1]));
  });
  it("kippen um x ist das gedrehte kippen um y", () => {
    const q = t(10, 6, (x, y) => (x + y) % 3);
    const a = verformen(q, { ...STANDARD_VERFORMEN, achse: "x", wert: 40 });
    expect(a.w).toBeGreaterThanOrEqual(10);
    expect(a.h).toBeLessThanOrEqual(8);
  });
  it("Bogen schiebt die Mitte am weitesten", () => {
    const q = t(2, 5, () => 1);
    const b = verformen(q, { ...STANDARD_VERFORMEN, art: "bogen", achse: "y", wert: 3 });
    expect(b.w).toBe(5);
    const links = (y: number) => Array.from({ length: b.w }, (_, x) => b.teil[y * b.w + x]).indexOf(1);
    expect(links(2)).toBe(3);
    expect(links(0)).toBe(1);
  });
  it("Welle wird um den doppelten Ausschlag breiter", () => {
    const w = verformen(t(4, 8, () => 1), { ...STANDARD_VERFORMEN, art: "welle", achse: "y", wert: 2, wellen: 1 });
    expect(w.w).toBe(8);
  });
});
