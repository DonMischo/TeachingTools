import { describe, expect, it } from "vitest";
import { drehen90 } from "@/lib/pixel/werkzeuge";
import { ansichtenDrehen, drehen3d, drehenTeil, scale2x, verformen, STANDARD_VERFORMEN } from "@/lib/pixel/verformen";
import { bewegungsBild, STANDARD_BEWEGUNG } from "@/lib/pixel/animation";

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
  it("kippen um x staucht die Höhe, nicht die Breite", () => {
    const q = t(10, 6, (x, y) => (x + y) % 3);
    const a = verformen(q, { ...STANDARD_VERFORMEN, kippX: 40 });
    expect(a.w).toBeGreaterThanOrEqual(10);
    expect(a.h).toBeLessThanOrEqual(8);
  });
  it("um x und y in einem Schritt: beide Richtungen gestaucht, nur alte Farben", () => {
    const q = t(20, 20, (x, y) => 1 + ((x + y) % 2));
    const a = verformen(q, { ...STANDARD_VERFORMEN, wert: 50, kippX: 50 });
    // schräg von zwei Seiten: die Fläche schrumpft (etwa cos 50° · cos 50°), auch wenn eine Zeile breiter werden kann
    expect(a.teil.filter(Boolean).length).toBeLessThan(300);
    expect(new Set(a.teil)).toEqual(new Set([0, 1, 2]));
  });
  it("in der Ebene um 90° gleicht dem Drehen um 90°", () => {
    const d = drehen3d(L, 0, 0, 90), r = drehenTeil(L, 90);
    const belegt = (x: { teil: Uint8Array }) => [...x.teil].filter(Boolean).sort();
    expect(belegt(d)).toEqual(belegt(r));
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

describe("Bewegungen aus Verformungen", () => {
  const w = 16, h = 16, z = new Uint8Array(w * h);
  for (let y = 4; y < 14; y++) for (let x = 5; x < 11; x++) z[y * w + x] = y < 8 ? 2 : 1;
  const bild = (art: "portal" | "kreiseln" | "wiegen", k: number, n = 8) => bewegungsBild(z, w, h, { ...STANDARD_BEWEGUNG, art, bilder: n, weite: 3, winkel: 360 }, k);

  it("Portal verzerrt, ohne neue Farben", () => {
    const b = bild("portal", 2);
    expect([...b]).not.toEqual([...z]);
    expect(new Set(b)).toEqual(new Set([0, 1, 2]));
  });
  it("3D-Drehen: Bild 0 unverändert, bei 90° fast nichts mehr zu sehen", () => {
    expect([...bild("kreiseln", 0)]).toEqual([...z]);
    const viertel = bild("kreiseln", 2), voll = z.filter(Boolean).length;
    expect(viertel.filter(Boolean).length).toBeLessThan(voll / 4);
  });
  it("Wiegen: unten fest, oben ausgelenkt", () => {
    const b = bild("wiegen", 2);
    const zeile = (c: Uint8Array, y: number) => [...c.subarray(y * w, (y + 1) * w)];
    expect(zeile(b, 13)).toEqual(zeile(z, 13));
    expect(zeile(b, 4)).not.toEqual(zeile(z, 4));
  });
});

describe("3D annehmen", () => {
  const kreis = t(15, 15, (x, y) => ((x - 7) ** 2 + (y - 7) ** 2 <= 49 ? 1 + (x < 7 ? 1 : 0) : 0));
  const quadrat = t(10, 10, (x, y) => (x === 0 || y === 0 || x === 9 || y === 9 ? 1 : 2));
  const flaeche = (x: { teil: Uint8Array }) => x.teil.filter(Boolean).length;

  it("gewölbt: der Kreis bleibt beim Drehen um 90° rund (Kugel), flach wird er ein Strich", () => {
    const kugel = drehen3d(kreis, 90, 0, 0, "gewoelbt"), blatt = drehen3d(kreis, 80);
    expect(flaeche(kugel)).toBeGreaterThan(flaeche(kreis) * 0.8);
    expect(flaeche(blatt)).toBeLessThan(flaeche(kreis) * 0.3);
  });
  it("Block: das Quadrat zeigt von der Seite eine volle Würfelseite in der Randfarbe", () => {
    const w = drehen3d(quadrat, 90, 0, 0, "block");
    expect(flaeche(w)).toBeGreaterThan(80);
    expect(new Set([...w.teil].filter(Boolean))).toEqual(new Set([1]));
  });
  it("auto: rechteckig → Block, rund → gewölbt", () => {
    expect([...drehen3d(quadrat, 40, 20, 0, "auto").teil]).toEqual([...drehen3d(quadrat, 40, 20, 0, "block").teil]);
    expect([...drehen3d(kreis, 40, 20, 0, "auto").teil]).toEqual([...drehen3d(kreis, 40, 20, 0, "gewoelbt").teil]);
  });
});

describe("Vorder- und Seitenbild", () => {
  // vorn: Figur 4 breit (Farbe 1, Gesicht 3 in der Mitte); Seite: 3 tief (Farbe 2, Nase 4 links)
  const vorn = t(7, 8, (x, y) => (x >= 1 && x <= 4 && y >= 1 && y <= 6 ? (y === 2 && (x === 2 || x === 3) ? 3 : 1) : 0));
  const seite = t(7, 8, (x, y) => (x <= 2 && y >= 1 && y <= 6 ? (y === 2 && x === 0 ? 4 : 2) : 0));

  it("0° zeigt genau das Vorderbild", () => {
    const d = ansichtenDrehen(vorn, seite, 0);
    expect([d.w, d.h]).toEqual([7, 8]);
    expect([...d.teil]).toEqual([...vorn.teil]);
  });
  it("90° um y zeigt genau das Seitenbild (ohne leere Spalten)", () => {
    const d = ansichtenDrehen(vorn, seite, 90);
    expect([d.w, d.h]).toEqual([3, 8]);
    const erwartet = Array.from({ length: 8 * 3 }, (_, i) => seite.teil[Math.floor(i / 3) * 7 + (i % 3)]);
    expect([...d.teil]).toEqual(erwartet);
  });
  it("45° dazwischen: beide Ansichten sichtbar, keine neuen Farben", () => {
    const d = ansichtenDrehen(vorn, seite, 45), farben = new Set(d.teil);
    expect(farben.has(1) || farben.has(3)).toBe(true);
    expect(farben.has(2) || farben.has(4)).toBe(true);
    expect([...farben].every(f => [0, 1, 2, 3, 4].includes(f))).toBe(true);
  });
  it("ohne Seitenbild-Inhalt wie flach", () => {
    const leer = t(7, 8, () => 0);
    expect([...ansichtenDrehen(vorn, leer, 30).teil]).toEqual([...drehen3d(vorn, 30).teil]);
  });
});
