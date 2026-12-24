/** Stellt das angezeigte Bild des Schichten-Betrachters zusammen: Schicht, Auswahl, Linse, Fadenkreuz. */
import { maske, nummern, umriss, type Linse } from "@/lib/anatomie/bild";
import type { PixelBild, TeilImBild } from "@/lib/anatomie/typen";

type Farbe = [number, number, number];
const RING: Farbe = [16, 19, 30], GLANZ: Farbe = [235, 244, 255], GRIFF: Farbe = [150, 110, 70];

/** »#rrggbb«, »#rgb« oder »rgb(…)« aus einer CSS-Variablen. */
export function farbe(css: string, sonst: Farbe = [250, 204, 21]): Farbe {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(css.trim())?.[1];
  if (hex) {
    const voll = hex.length === 3 ? [...hex].map(z => z + z).join("") : hex;
    return [0, 2, 4].map(i => parseInt(voll.slice(i, i + 2), 16)) as Farbe;
  }
  const rgb = /^rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(css.trim());
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : sonst;
}

function setze(f: Uint8ClampedArray, breite: number, hoehe: number, x: number, y: number, [r, g, b]: Farbe) {
  if (x < 0 || y < 0 || x >= breite || y >= hoehe) return;
  f.set([r, g, b, 255], (y * breite + x) * 4);
}

/** Eine Schicht, auf Wunsch mit hervorgehobenem Teil: Rest leicht abgedunkelt, heller Rahmen außen. */
export function hervorgehoben(bild: PixelBild, wahl: TeilImBild | null, akzent: Farbe): Uint8ClampedArray {
  const nrs = new Set(wahl ? nummern(bild, wahl.teil, wahl.seite) : []);
  if (!nrs.size) return bild.farben;
  const aus = bild.farben.slice();
  const drin = maske(bild, nrs);
  drin.forEach((d, i) => {
    if (!d) for (let k = 0; k < 3; k++) aus[i * 4 + k] *= 0.65;
  });
  for (const p of umriss(bild, nrs)) setze(aus, bild.breite, bild.hoehe, p.x, p.y, akzent);
  return aus;
}

/** Die Lupe: innen die nächste Schicht, außen ein Pixel-Ring mit Glanz oben links und Griff unten rechts. */
export function linseAuf(ziel: Uint8ClampedArray, innen: Uint8ClampedArray, breite: number, hoehe: number, { x, y, r }: Linse) {
  for (let dy = -r - 3; dy <= r + 3; dy++) {
    for (let dx = -r - 3; dx <= r + 3; dx++) {
      const px = x + dx, py = y + dy;
      if (px < 0 || py < 0 || px >= breite || py >= hoehe) continue;
      const d = Math.hypot(dx, dy);
      if (d <= r) {
        const i = (py * breite + px) * 4;
        ziel.set(innen.subarray(i, i + 4), i);
        if (d > r - 2 && dx + dy < -r * 0.7) setze(ziel, breite, hoehe, px, py, GLANZ);
      } else if (d <= r + 3) setze(ziel, breite, hoehe, px, py, RING);
    }
  }
  const start = Math.round((r + 2) * Math.SQRT1_2);
  for (let i = start; i < start + 14; i++) {
    for (let k = -3; k <= 3; k++) {
      setze(ziel, breite, hoehe, x + i + k, y + i - k, Math.abs(k) === 3 || i === start + 13 ? RING : GRIFF);
      if (Math.abs(k) < 3) setze(ziel, breite, hoehe, x + i + k + 1, y + i - k, GRIFF);
    }
  }
}

export function fadenkreuz(ziel: Uint8ClampedArray, breite: number, hoehe: number, x: number, y: number) {
  for (let i = 2; i <= 6; i++) {
    for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]]) setze(ziel, breite, hoehe, x + dx, y + dy, i % 2 ? RING : GLANZ);
  }
}
