import { describe, expect, it } from "vitest";
import {
  farbenReduzieren, hintergrundEntfernen, importBauen, importVorschlag, medianCut, skalierenRgba, SHEET_TAGS, STANDARD_IMPORT,
  type Rgba,
} from "@/lib/pixel/importieren";

type Rgb = [number, number, number];
/** Bild aus einer Farbfunktion (null = durchsichtig) */
function bild(w: number, h: number, f: (x: number, y: number) => Rgb | null): Rgba {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = f(x, y), o = (y * w + x) * 4;
    if (c) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; }
  }
  return { d, w, h };
}
const alpha = (b: Rgba, x: number, y: number) => b.d[(y * b.w + x) * 4 + 3];
const WEISS: Rgb = [255, 255, 255], ROT: Rgb = [200, 20, 20], GRUEN: Rgb = [20, 200, 20];

describe("Import: Vorschlag", () => {
  it("1024×1024 gilt als 4×4-Sheet mit 256er Bildern", () => {
    const o = importVorschlag(1024, 1024);
    expect([o.spalten, o.zeilen, o.zielW, o.zielH, o.hg]).toEqual([4, 4, 256, 256, "rand"]);
  });
  it("kleines Bild bleibt ein Bild in Originalgröße", () => {
    const o = importVorschlag(32, 24);
    expect([o.spalten, o.zeilen, o.zielW, o.zielH, o.hg]).toEqual([1, 1, 32, 24, "aus"]);
  });
});

describe("Import: Hintergrund", () => {
  // weißer Grund, roter Ring, weißes Loch in der Mitte
  const ring = bild(6, 6, (x, y) => (x >= 1 && x <= 4 && y >= 1 && y <= 4 && (x === 1 || x === 4 || y === 1 || y === 4) ? ROT : WEISS));
  const o = { ...STANDARD_IMPORT, hg: "rand" as const, saum: 0 };

  it("Fluten vom Rand lässt eingeschlossenes Weiß stehen", () => {
    const b = hintergrundEntfernen(ring, o);
    expect(alpha(b, 0, 0)).toBe(0);
    expect(alpha(b, 1, 1)).toBe(255);
    expect(alpha(b, 2, 2)).toBe(255);
  });
  it("»eine Farbe überall« nimmt auch das Loch", () => {
    const b = hintergrundEntfernen(ring, { ...o, hg: "farbe" });
    expect(alpha(b, 2, 2)).toBe(0);
    expect(alpha(b, 1, 1)).toBe(255);
  });
  it("»hell« entfernt nur helles, ungesättigtes", () => {
    const b = hintergrundEntfernen(ring, { ...o, hg: "hell" });
    expect(alpha(b, 0, 0)).toBe(0);
    expect(alpha(b, 1, 1)).toBe(255);
  });
  it("je Feld eigene Randfarbe", () => {
    const zwei = bild(8, 4, (x, y) => (x === 1 && y === 1) || (x === 5 && y === 1) ? ROT : x < 4 ? WEISS : GRUEN);
    const b = hintergrundEntfernen(zwei, { ...o, spalten: 2, zeilen: 1 });
    expect(alpha(b, 0, 0)).toBe(0);
    expect(alpha(b, 7, 3)).toBe(0);
    expect(alpha(b, 5, 1)).toBe(255);
  });
  it("Saum nimmt hellrosa Kantenpixel mit", () => {
    const k = bild(5, 5, (x, y) => (x === 2 && y === 2 ? ROT : x >= 1 && x <= 3 && y >= 1 && y <= 3 ? [240, 170, 170] : WEISS));
    expect(alpha(hintergrundEntfernen(k, { ...o, saum: 0 }), 1, 1)).toBe(255);
    const b = hintergrundEntfernen(k, { ...o, saum: 1 });
    expect(alpha(b, 1, 1)).toBe(0);
    expect(alpha(b, 2, 2)).toBe(255);
  });
});

describe("Import: Farben", () => {
  it("wenige Farben bleiben exakt", () => {
    const b = bild(3, 1, x => [ROT, GRUEN, WEISS][x]);
    expect(farbenReduzieren([b], 8).sort()).toEqual([ROT, GRUEN, WEISS].sort());
  });
  it("Verlauf wird auf höchstens n Farben reduziert", () => {
    const b = bild(64, 4, x => [x * 4, 255 - x * 4, 128]);
    const pal = farbenReduzieren([b], 4);
    expect(pal.length).toBe(4);
  });
  it("Median-Cut trennt zwei Häufungen", () => {
    const px = new Uint8Array([0, 0, 0, 2, 2, 2, 250, 250, 250, 252, 252, 252]);
    const pal = medianCut(px, 2).map(c => Math.round(c[0])).sort((a, b) => a - b);
    expect(pal).toEqual([1, 251]);
  });
  it("Mittelwert beim Verkleinern", () => {
    const b = bild(2, 2, x => (x ? [200, 0, 0] : [0, 0, 100]));
    const s = skalierenRgba(b, 1, 1, "mittel");
    expect([...s.d]).toEqual([100, 0, 50, 255]);
  });
});

describe("Import: zusammen", () => {
  // 4×4-Sheet mit 2×2-Feldern auf weißem Grund, jedes Feld mit einem roten Punkt
  const sheet = (leerBei = -1) => bild(16, 16, (x, y) => {
    const feld = Math.floor(y / 4) * 4 + Math.floor(x / 4);
    return feld !== leerBei && x % 4 === 1 && y % 4 === 1 ? ROT : WEISS;
  });
  const o = { ...STANDARD_IMPORT, spalten: 4, zeilen: 4, zielW: 4, zielH: 4, hg: "rand" as const, saum: 0 };

  it("4×4 → 16 Bilder mit Tags je Zeile", () => {
    const { projekt: p } = importBauen(sheet(), o);
    expect(p.bilder.length).toBe(16);
    expect(p.tags.map(t => [t.name, t.von, t.bis])).toEqual(SHEET_TAGS.map((n, r) => [n, r * 4, r * 4 + 3]));
    expect(p.palette).toEqual(["#c81414"]);
    expect(p.zellen[p.ebenen[0].id][0][1 * 4 + 1]).toBe(1);
    expect(p.zellen[p.ebenen[0].id][0][0]).toBe(0);
  });
  it("leere Felder fallen weg, Tags rücken nach", () => {
    const { projekt: p, leer } = importBauen(sheet(5), o);
    expect(leer).toBe(1);
    expect(p.bilder.length).toBe(15);
    expect(p.tags[1]).toMatchObject({ von: 4, bis: 6 });
    expect(p.tags[3]).toMatchObject({ von: 11, bis: 14 });
  });
  it("erst reduzieren, dann auf die feste Palette abbilden", () => {
    const b = bild(2, 1, x => (x ? [200, 200, 200] : [40, 40, 40]));
    const { projekt: p } = importBauen(b, { ...STANDARD_IMPORT, zielW: 2, zielH: 1, palette: ["#000000", "#ffffff"] });
    expect(p.palette).toEqual(["#000000", "#ffffff"]);
    expect([...p.zellen[p.ebenen[0].id][0]]).toEqual([1, 2]);
  });
  it("Floyd-Steinberg mischt Grau aus Schwarz und Weiß", () => {
    const b = bild(8, 8, () => [128, 128, 128]);
    const { projekt: p } = importBauen(b, { ...STANDARD_IMPORT, zielW: 8, zielH: 8, palette: ["#000000", "#ffffff"], farben: 255, dither: "floyd" });
    const z = [...p.zellen[p.ebenen[0].id][0]];
    expect(z.filter(v => v === 1).length).toBeGreaterThan(20);
    expect(z.filter(v => v === 2).length).toBeGreaterThan(20);
  });
});

describe("Import in den Editor", () => {
  it("ersetzt ab dem aktuellen Bild, hängt Bilder an, übernimmt Farben und Tags", async () => {
    const { neuesProjekt } = await import("@/lib/pixel/dokument");
    const { bilderEinfuegen } = await import("@/lib/pixel/befehle");
    const p = neuesProjekt(4, 4, ["#000000"]), id = p.ebenen[0].id;
    const q = neuesProjekt(2, 2, ["#000000", "#ff0000"]), qid = q.ebenen[0].id;
    q.bilder = [{ dauer: 80 }, { dauer: 90 }];
    q.zellen[qid] = [new Uint8Array([1, 2, 0, 0]), new Uint8Array([2, 2, 2, 2])];
    q.tags = [{ name: "laufen", von: 0, bis: 1 }];
    expect(bilderEinfuegen(p, id, 0, q)).toBe(2);
    expect(p.palette).toEqual(["#000000", "#ff0000"]);
    expect(p.bilder.length).toBe(2);
    expect([...p.zellen[id][0].slice(0, 2)]).toEqual([1, 2]);
    expect(p.zellen[id][1][4 + 1]).toBe(2);
    expect(p.bilder[1].dauer).toBe(90);
    expect(p.tags).toEqual([{ name: "laufen", von: 0, bis: 1 }]);
  });
});

describe("Import: eingeschlossene Flächen", () => {
  const o = { ...STANDARD_IMPORT, hg: "rand" as const, saum: 0, spalten: 3, zeilen: 1, jeFeld: true };
  // drei 10×10-Felder: im mittleren schließen »Flügel« (rot) ein 4×4-Weiß ein, davor und danach ist es offen;
  // ein 1-Pixel-»Auge« (weiß in rotem Kopf, oben links) liegt in jedem Bild an derselben Stelle
  const sheet = bild(30, 10, (X, y) => {
    const k = Math.floor(X / 10), x = X % 10;
    if (x >= 1 && x <= 3 && y >= 1 && y <= 3) return x === 2 && y === 2 ? WEISS : ROT;
    const fluegel = x >= 4 && x <= 9 && y >= 4 && y <= 9 && (x === 4 || x === 9 || y === 4 || y === 9);
    if (k === 1 && fluegel) return ROT;
    if (k !== 1 && fluegel && y !== 9) return ROT; // unten offen
    return WEISS;
  });
  const loch = (b: Rgba) => alpha(b, 16, 6), auge = (b: Rgba, k: number) => alpha(b, k * 10 + 2, 2);

  it("ohne Regel bleibt das eingeschlossene Weiß", () => {
    expect(loch(hintergrundEntfernen(sheet, { ...o, lochFolge: false }))).toBe(255);
  });
  it("über die Folge: das Loch fällt weg, das Auge bleibt", () => {
    const b = hintergrundEntfernen(sheet, o);
    expect(loch(b)).toBe(0);
    expect(alpha(b, 14, 4)).toBe(255);
    for (const k of [0, 1, 2]) expect(auge(b, k)).toBe(255);
  });
  it("ab Größe: großes Loch weg, kleines Auge bleibt", () => {
    const b = hintergrundEntfernen(sheet, { ...o, lochFolge: false, lochGroesse: 4 });
    expect(loch(b)).toBe(0);
    for (const k of [0, 1, 2]) expect(auge(b, k)).toBe(255);
  });
});
