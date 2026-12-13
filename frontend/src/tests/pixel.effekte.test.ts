import { describe, expect, it } from "vitest";
import { neuesProjekt } from "@/lib/pixel/dokument";
import { bewegungEinfuegen, bewegungsBild, BEWEGUNGEN, STANDARD_BEWEGUNG } from "@/lib/pixel/animation";
import { EFFEKTE, effektBild, effektFarben, effektPhasen, effektRahmen, heldIn, PHASEN, STANDARD_FARBEN, type Effekt } from "@/lib/pixel/effekte";

// Leinwand 64×64, Figur 12×24 mit zwei Farben (7 und 8), Füße auf Zeile 52
const W = 64, H = 64;
function figur() {
  const z = new Uint8Array(W * H);
  for (let y = 29; y < 53; y++) for (let x = 26; x < 38; x++) z[y * W + x] = y < 37 ? 7 : 8;
  return z;
}
const rahmen = (z = figur(), o = {}) => effektRahmen([z], W, H, STANDARD_FARBEN, o);
const bild = (art: Effekt, phase: string, k: number, n: number, z = figur(), o = {}) => effektBild(art, phase, z, rahmen(z, o), k, n, true);
const gleich = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);
const leer = (a: Uint8Array) => a.every(v => v === 0);
const nach = (g: string) => EFFEKTE.filter(e => e.gruppe === g).map(e => e.id);

describe("Pixel-Studio: Effekte", () => {
  it("18 Effekte in drei Gruppen, alle in der Auswahl", () => {
    expect(EFFEKTE).toHaveLength(18);
    for (const g of ["teleport", "heilen", "zauberkreis"]) expect(nach(g)).toHaveLength(6);
    for (const e of EFFEKTE) expect(BEWEGUNGEN.find(b => b.id === e.id)?.gruppe).toBe(e.gruppe);
  });

  it("Figur und Füße werden gefunden, leere Ebene bekommt eine gedachte Figur", () => {
    const h = heldIn([figur()], W, H);
    expect(h).toMatchObject({ x0: 26, x1: 37, y0: 29, y1: 52, b: 12, h: 24, fuss: 53, leer: false });
    expect(heldIn([new Uint8Array(W * H)], W, H).leer).toBe(true);
  });

  it("jeder Effekt malt jedes Bild jedes Abschnitts, nur mit seinen Farben und denen der Figur", () => {
    const erlaubt = new Set([0, 7, 8, ...Object.values(STANDARD_FARBEN)]);
    for (const e of EFFEKTE) for (const ph of PHASEN[e.gruppe]) for (let k = 0; k < 8; k++) {
      const b = bild(e.id, ph.id, k, 8);
      expect(b.length).toBe(W * H);
      expect([...b].every(v => erlaubt.has(v)), `${e.id} ${ph.id} ${k}`).toBe(true);
    }
  });

  it("Teleport: »weg« endet leer, »an« endet genau mit der Figur", () => {
    for (const id of nach("teleport")) for (const n of [2, 6, 9]) {
      expect(leer(bild(id, "weg", n - 1, n)), `${id} weg n=${n}`).toBe(true);
      expect(gleich(bild(id, "an", n - 1, n), figur()), `${id} an n=${n}`).toBe(true);
    }
  });

  it("Teleport mit Richtung: nach links spiegelt die Spur", () => {
    const rechts = bild("smear", "weg", 6, 8), links = bild("smear", "weg", 6, 8, figur(), { links: true });
    const schwer = (b: Uint8Array) => { let s = 0, n = 0; b.forEach((v, i) => { if (v) { s += i % W; n++; } }); return s / n; };
    expect(schwer(rechts)).toBeGreaterThan(38);
    expect(schwer(links)).toBeLessThan(26);
  });

  it("Heilen: Pluszeichen, Zahl, Glanz, Kreis und Lichtstrahl sind am Ende wieder weg, der Lebensbalken bleibt voll", () => {
    for (const id of ["pluszeichen", "heilzahl", "minzglanz", "bodenkreis", "lichtstrahl"] as Effekt[]) {
      expect(gleich(bild(id, "heilen", 9, 10), figur()), id).toBe(true);
      expect(gleich(bild(id, "heilen", 3, 10), figur()), `${id} zeigt in der Mitte etwas`).toBe(false);
    }
    const balken = bild("lebensbalken", "heilen", 9, 10), oben = [...balken.subarray(0, 29 * W)];
    expect(oben.filter(v => v === STANDARD_FARBEN.haupt).length).toBeGreaterThan(10);
    expect(oben.includes(STANDARD_FARBEN.hell)).toBe(false);   // Zielbalken ist ganz verdeckt
    // Glanz: erstes Bild weiß
    expect([...bild("minzglanz", "heilen", 0, 9)].filter(v => v === 7 || v === 8)).toHaveLength(0);
  });

  it("Heilzahl zeigt die eingestellte Zahl (breiter bei mehr Ziffern)", () => {
    const breite = (b: Uint8Array) => { const xs: number[] = []; b.forEach((v, i) => { if (v === STANDARD_FARBEN.haupt) xs.push(i % W); }); return Math.max(...xs) - Math.min(...xs); };
    expect(breite(bild("heilzahl", "heilen", 3, 10, figur(), { zahl: 5 }))).toBeLessThan(breite(bild("heilzahl", "heilen", 3, 10, figur(), { zahl: 1234 })));
  });

  it("Zauberkreis: »kreisen« ist eine nahtlose Schleife (Bild n wäre wieder Bild 0)", () => {
    for (const id of nach("zauberkreis")) for (const n of [6, 8, 12]) {
      expect(gleich(bild(id, "kreisen", n, n), bild(id, "kreisen", 0, n)), `${id} n=${n}`).toBe(true);
      expect(gleich(bild(id, "kreisen", 1, n), bild(id, "kreisen", 0, n)), `${id} bewegt sich`).toBe(false);
    }
  });

  it("Zauberkreis: Aufbau endet dort, wo das Kreisen anfängt", () => {
    for (const id of ["doppelring", "lichtsaeule", "siegel", "funkenspirale"] as Effekt[])
      expect(gleich(bild(id, "auf", 9, 10), bild(id, "kreisen", 0, 10)), id).toBe(true);
  });

  it("Kreise liegen am Boden hinter der Figur: die Figur bleibt ganz sichtbar", () => {
    const z = figur();
    for (const id of ["bodenkreis", "runenring", "wabengitter", "siegel"] as Effekt[]) {
      const ph = effektPhasen(id)[0].id, b = bild(id, ph, 7, 8);
      expect(z.every((v, i) => !v || b[i] === v), id).toBe(true);
    }
  });

  it("Farben: vorhandene werden genutzt, fehlende angehängt", () => {
    const palette = ["#000000", "#5ee6b0", "#ffffff"];
    const f = effektFarben(palette, "pluszeichen", "#5ee6b0");
    expect(f.haupt).toBe(2);
    expect(f.weiss).toBe(3);
    expect(palette).toHaveLength(4);     // nur der helle Ton fehlte
    expect(f.hell).toBe(4);
    expect(f.rauch).toBe(0);             // braucht der Effekt nicht
  });

  it("ins Projekt: zwei Abschnitte mit eigenen Tags, Farben in der Palette, gemalt nur auf der aktiven Ebene", () => {
    const p = neuesProjekt(W, H, ["#1a1c2c", "#f0c0a0"]);
    const fig = p.ebenen[0].id;
    p.zellen[fig] = [figur().map(v => (v ? 2 : 0))];
    p.ebenen.push({ id: "fx", name: "Effekt", sichtbar: true, deckkraft: 1 });
    p.zellen.fx = [new Uint8Array(W * H)];
    // Zauberkreis auf der leeren Effekt-Ebene: richtet sich nach der Figur auf der anderen
    const n = bewegungEinfuegen(p, 0, ["fx"], { ...STANDARD_BEWEGUNG, art: "runenring", bilder: 5, phasen: "beide" }, 40, "x", "fx");
    expect(n).toBe(10);
    expect(p.bilder).toHaveLength(10);
    expect(p.tags).toEqual([{ name: "runenring auf", von: 0, bis: 4 }, { name: "runenring kreisen", von: 5, bis: 9 }]);
    expect(p.palette.length).toBeGreaterThan(2);
    expect(p.zellen[fig].every(z => z.every((v, i) => v === (figur()[i] ? 2 : 0)))).toBe(true);
    const ring = p.zellen.fx[9];
    let unten = 0;
    ring.forEach((v, i) => { if (v) unten = Math.max(unten, (i / W) | 0); });
    expect(unten).toBeGreaterThanOrEqual(52);   // um die Füße
    // nur ein Abschnitt
    const q = neuesProjekt(W, H, ["#1a1c2c"]);
    q.zellen[q.ebenen[0].id] = [figur().map(v => (v ? 1 : 0))];
    expect(bewegungEinfuegen(q, 0, [q.ebenen[0].id], { ...STANDARD_BEWEGUNG, art: "scan", bilder: 6, phasen: "zweite" }, 50, "x")).toBe(6);
    expect(q.tags).toEqual([{ name: "scanstrahl an", von: 0, bis: 5 }]);
    expect(q.bilder.every(b => b.dauer === 50)).toBe(true);
  });

  it("bewegungsBild kann Effekte auch ohne Projekt malen", () => {
    const o = { ...STANDARD_BEWEGUNG, art: "glitch" as const, bilder: 8 };
    expect(leer(bewegungsBild(figur(), W, H, o, 7))).toBe(true);
    expect(gleich(bewegungsBild(figur(), W, H, { ...o, phasen: "zweite" }, 7), figur())).toBe(true);
  });
});
