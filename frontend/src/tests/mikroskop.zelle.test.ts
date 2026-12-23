import { describe, expect, it } from "vitest";
import { BAUPLATZ, huellenAbstand } from "@/lib/mikroskop/chloroplast";
import { ZIEL_CHLOROPLAST, erzeugeGewebe } from "@/lib/mikroskop/gewebe";
import { BREIT, HOCH, Stift, neuesBild, type PixelBild } from "@/lib/mikroskop/raster";
import { TEILE, TEIL_NR } from "@/lib/mikroskop/teile";
import { sichtBei } from "@/lib/mikroskop/zoom";
import { zeichneSzene } from "@/lib/mikroskop/zelle";

const gewebe = erzeugeGewebe(1);

function bild(b: number): { stift: Stift; bild: PixelBild } {
  const s = sichtBei(b * 1e-6);
  const ziel = neuesBild();
  const stift = new Stift(ziel, { x: s.x * 1e6, y: s.y * 1e6, b });
  zeichneSzene(stift, gewebe, { t: 0, staerke: 0.6 });
  return { stift, bild: ziel };
}

describe("Zelle und Chloroplast", () => {
  it.each([["zelle", 72], ["chloroplast", 6]] as const)("alle Teile der Ebene %s sind sichtbar", (ebene, b) => {
    const { teil } = bild(b).bild;
    for (const t of TEILE.filter((x) => x.ebene === ebene)) {
      const anzahl = teil.reduce((n, v) => n + (v === TEIL_NR[t.id] ? 1 : 0), 0);
      expect(anzahl, t.id).toBeGreaterThanOrEqual(12);
    }
  });

  it("zeichnet immer dasselbe", () => {
    for (const b of [110, 18]) {
      const a = bild(b).bild, z = bild(b).bild;
      expect(Buffer.from(a.farbe).equals(Buffer.from(z.farbe))).toBe(true);
      expect(Buffer.from(a.teil).equals(Buffer.from(z.teil))).toBe(true);
    }
  });

  it("der Ziel-Chloroplast hat bei 12 und 6 µm denselben Umriss", () => {
    const drin = new Set([TEIL_NR.am, TEIL_NR.st, TEIL_NR.gr, TEIL_NR.lu, TEIL_NR.sk, TEIL_NR.dna, TEIL_NR.chl]);
    const bilder = [bild(12), bild(6)];
    let geprueft = 0;
    for (let u = -3; u <= 3; u += 0.17) {
      for (let v = -1.7; v <= 1.7; v += 0.13) {
        const d = huellenAbstand(u, v);
        // zwei Pixel Luft zum Rand, damit das Raster nicht entscheidet
        if (Math.abs(d) < 2 * (12 / BREIT)) continue;
        const x = ZIEL_CHLOROPLAST.x + u, y = ZIEL_CHLOROPLAST.y + v;
        for (const { stift, bild: z } of bilder) {
          const sx = stift.sx(x), sy = stift.sy(y);
          if (sx < 0 || sy < 0 || sx >= BREIT || sy >= HOCH) continue;
          expect(drin.has(z.teil[sy * BREIT + sx]), `${b(stift)} ${u.toFixed(2)} ${v.toFixed(2)}`).toBe(d < 0);
          geprueft++;
        }
      }
    }
    expect(geprueft).toBeGreaterThan(300);
    expect(huellenAbstand(BAUPLATZ.u, BAUPLATZ.v)).toBeLessThan(0);
  });
});

const b = (s: Stift): string => `b=${s.sicht.b}`;
