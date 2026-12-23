import { describe, it, expect } from "vitest";
import { farbe, helligkeit, lab } from "@/lib/auslese/farbe";
import { malRinde } from "@/lib/auslese/rinde";
import { malFalter } from "@/lib/auslese/falter";
import { RINDE, type Aussehen } from "@/lib/auslese/werte";

const B = 160, H = 120, EINHEIT = 260, P = 72;

function rinde(seed: number, schritt = H): Uint8ClampedArray {
  const z = new Uint8ClampedArray(B * H * 4);
  for (let y = 0; y < H; y += schritt) malRinde(z, B, H, EINHEIT, seed, y, y + schritt);
  return z;
}

const falter = (a: Partial<Aussehen> = {}, seed = 1) =>
  malFalter({ hell: 0.5, ton: 0.35, zeichnung: 0.75, groesse: 0.5, binde: false, ...a }, P, seed);

/** Mittel und Streuung der Helligkeit über alle deckenden Pixel */
function werte(bild: Uint8ClampedArray) {
  const l: number[] = [];
  for (let i = 0; i < bild.length; i += 4) {
    if (bild[i + 3] > 127) l.push(helligkeit(bild[i], bild[i + 1], bild[i + 2]));
  }
  const mittel = l.reduce((a, b) => a + b, 0) / l.length;
  const streuung = Math.sqrt(l.reduce((a, b) => a + (b - mittel) ** 2, 0) / l.length);
  l.sort((a, b) => a - b);
  return { mittel, streuung, median: l[l.length >> 1], anzahl: l.length };
}

// als Text vergleichen: toEqual über zehntausende Werte ist sehr langsam
const gleich = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((v, i) => v === b[i]);
const erwartet = (hell: number) => 0.2 + 0.7 * hell;

describe("Farbraum", () => {
  it("bildet hell linear auf die OKLab-Helligkeit ab", () => {
    for (const hell of [0, 0.3, 0.6, 1]) {
      for (const ton of [0, 0.5, 1]) expect(helligkeit(...farbe(hell, ton))).toBeCloseTo(erwartet(hell), 1);
    }
  });

  it("geht mit ton von Blau nach Ocker", () => {
    expect(lab(0.4, 0)[2]).toBeLessThan(0);
    expect(lab(0.4, 1)[2]).toBeGreaterThan(0);
  });
});

describe("Rinde", () => {
  const bild = rinde(5);

  it("ist je Seed gleich und je nach Seed verschieden", () => {
    expect(gleich(bild, rinde(5))).toBe(true);
    expect(gleich(bild, rinde(6))).toBe(false);
  });

  it("hängt nicht davon ab, wie die Zeilen gestückelt werden", () => {
    for (const schritt of [1, 7, 13]) expect(gleich(bild, rinde(5, schritt))).toBe(true);
  });

  it("deckt ganz und liegt im Median bei der Helligkeit RINDE.hell", () => {
    const w = werte(bild);
    expect(w.anzahl).toBe(B * H);
    expect(Math.abs(w.median - erwartet(RINDE.hell))).toBeLessThan(0.7 * 0.06);
  });
});

describe("Falter", () => {
  it("ist je Seed gleich und je nach Seed verschieden", () => {
    expect(gleich(falter(), falter())).toBe(true);
    expect(gleich(falter(), falter({}, 2))).toBe(false);
  });

  it("hat durchsichtige Ecken und eine deckende Körpermitte", () => {
    const b = falter();
    const alpha = (x: number, y: number) => b[(y * P + x) * 4 + 3];
    for (const [x, y] of [[0, 0], [P - 1, 0], [0, P - 1], [P - 1, P - 1]]) expect(alpha(x, y)).toBe(0);
    expect(alpha(P / 2, P / 2)).toBe(255);
  });

  it("ist in der Form spiegelgleich", () => {
    const b = falter();
    let abweichungen = 0;
    for (let y = 0; y < P; y++) {
      for (let x = 0; x < P / 2; x++) {
        if (b[(y * P + x) * 4 + 3] !== b[(y * P + P - 1 - x) * 4 + 3]) abweichungen++;
      }
    }
    expect(abweichungen).toBe(0);
  });

  it("hat im Mittel die Helligkeit seines Gens", () => {
    const mittel = [0.2, 0.5, 0.8].map(hell => {
      const m = werte(falter({ hell })).mittel;
      expect(Math.abs(m - erwartet(hell))).toBeLessThan(0.08);
      return m;
    });
    expect(mittel[0]).toBeLessThan(mittel[1]);
    expect(mittel[1]).toBeLessThan(mittel[2]);
  });

  it("wird mit Binde im Mittel heller, wenn er dunkel ist", () => {
    for (const hell of [0.1, 0.3]) {
      expect(werte(falter({ hell, binde: true })).mittel).toBeGreaterThan(werte(falter({ hell })).mittel + 0.04);
    }
  });

  it("zeigt mit mehr Zeichnung mehr Kontrast", () => {
    const s = [0, 0.4, 0.9].map(zeichnung => werte(falter({ zeichnung })).streuung);
    expect(s[1]).toBeGreaterThan(s[0]);
    expect(s[2]).toBeGreaterThan(s[1]);
  });

  it("passt mit den Werten der Rinde in der Helligkeit zu ihr", () => {
    const abstand = werte(falter({ ...RINDE })).mittel - werte(rinde(5)).mittel;
    expect(Math.abs(abstand)).toBeLessThan(0.06);
  });
});
