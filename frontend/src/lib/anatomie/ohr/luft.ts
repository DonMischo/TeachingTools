/**
 * Schall in Luft: eine Stimmgabel und rund 900 Teilchen. Jedes schwingt nur um seine Ruhelage,
 * die Verdichtungen wandern nach rechts. Nicht maßstäblich.
 */
import { klemme, zufall } from "../auge/formen";
import type { PixelBild } from "../typen";

const B = 320, H = 160;
type Rgb = [number, number, number];
const GRUND: Rgb = [27, 34, 51];
const BLAU: Rgb[] = [[122, 164, 214], [164, 204, 238], [214, 236, 252]];
const GELB: Rgb = [255, 214, 74], SPUR: Rgb = [128, 110, 56];
/** Stahl der Gabel: Rand, Schatten, Fläche, Glanz. */
const STAHL: Rgb[] = [[70, 78, 96], [132, 142, 162], [196, 204, 216], [244, 248, 255]];
/** Die drei verfolgten Teilchen: Ruhelage. */
const MARKEN: [number, number][] = [[128, 36], [196, 80], [264, 124]];

function klotz(f: Uint8ClampedArray, x: number, y: number, b: number, h: number, c: Rgb) {
  for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(B, x + b); i++) {
    const k = (j * B + i) * 4;
    f[k] = c[0]; f[k + 1] = c[1]; f[k + 2] = c[2]; f[k + 3] = 255;
  }
}

/** Ruhelagen: gleichmäßiges Raster mit Zufallsversatz, Farbe und Größe. */
const TEILCHEN = Array.from({ length: 39 * 23 }, (_, n) => {
  const i = n % 39, j = Math.floor(n / 39);
  return {
    x: 66 + (i + 0.1 + 0.8 * zufall(i, j)) * 6.45, y: Math.floor(5 + (j + 0.1 + 0.8 * zufall(j + 57, i)) * 6.5),
    farbe: BLAU[Math.floor(zufall(i + 3, j + 5) * 3)], gross: zufall(i + 11, j) < 0.35 ? 2 : 1,
  };
}).filter(p => !MARKEN.some(([x, y]) => Math.abs(p.x - x) < 6 && Math.abs(p.y - y) < 6));

let grund: Uint8ClampedArray | null = null;
function ruhe() {
  if (grund) return grund;
  const f = new Uint8ClampedArray(B * H * 4);
  klotz(f, 0, 0, B, H, GRUND);
  // Resonanzkasten aus Holz mit Schallloch
  klotz(f, 6, 116, 52, 34, [59, 36, 24]);
  klotz(f, 7, 117, 50, 32, [150, 98, 52]);
  klotz(f, 7, 117, 50, 3, [214, 160, 94]);
  klotz(f, 7, 120, 2, 29, [190, 134, 76]);
  for (let y = 122; y < 148; y += 4) for (let x = 10; x < 55; x += 3) klotz(f, x, y + Math.floor(zufall(x, y) * 3), 3, 1, [118, 74, 40]);
  klotz(f, 41, 127, 11, 15, [59, 36, 24]);
  klotz(f, 43, 129, 9, 13, [32, 20, 16]);
  klotz(f, 6, 150, 8, 4, [59, 36, 24]);
  klotz(f, 50, 150, 8, 4, [59, 36, 24]);
  // Stiel und Bogen der Gabel
  klotz(f, 29, 95, 7, 23, STAHL[0]);
  klotz(f, 30, 95, 3, 22, STAHL[2]);
  klotz(f, 33, 95, 2, 22, STAHL[1]);
  klotz(f, 30, 95, 1, 22, STAHL[3]);
  for (const [x, y] of MARKEN) {
    klotz(f, x, y - 8, 1, 4, SPUR);
    klotz(f, x, y + 5, 1, 4, SPUR);
  }
  return (grund = f);
}

/** U-förmige Gabel mit überall gleich dicken Zinken; `aus` biegt die Spitzen gegeneinander. */
function gabel(f: Uint8ClampedArray, aus: number) {
  for (let y = 30; y < 97; y++) {
    const d = aus * klemme((84 - y) / 50) ** 2;
    for (let x = 16; x < 49; x++) {
      // Abstand zur Mittellinie (mit Vorzeichen): oben zwei Zinken, unten ein Halbkreis
      let quer: number;
      if (y < 84) {
        const links = x < 32;
        quer = x - (links ? 24 + Math.round(d) : 40 - Math.round(d));
        if (y < 33) quer = (quer < 0 ? -1 : 1) * Math.hypot(quer, 33 - y);
      } else quer = (x < 32 ? 1 : -1) * (8 - Math.hypot(x - 32, y - 84));
      const ab = Math.abs(quer);
      if (ab > 3.5) continue;
      klotz(f, x, y, 1, 1, STAHL[ab > 2.5 ? 0 : quer === -1 || (quer > -1.5 && quer < -0.5) ? 3 : quer > 0.5 ? 1 : 2]);
    }
  }
}

export function zeichneLuft({ t, hz, staerke }: { t: number; hz: number; staerke: number }): PixelBild {
  const farben = ruhe().slice();
  const lambda = Math.min(150, Math.max(18, 9000 / hz ** 0.75));
  const a = (Math.min(1, Math.max(0, staerke)) * lambda) / 7;
  const versatz = (x0: number) => x0 + a * Math.sin(2 * Math.PI * (hz * t - x0 / lambda));

  gabel(farben, 2 * staerke * Math.sin(2 * Math.PI * hz * t));
  for (const p of TEILCHEN) {
    const x = Math.round(versatz(p.x));
    if (x >= 58) klotz(farben, x, p.y, p.gross, p.gross, p.farbe);
  }
  for (const [x0, y] of MARKEN) {
    const x = Math.round(versatz(x0));
    klotz(farben, x - 2, y - 1, 5, 3, GELB);
    klotz(farben, x - 1, y - 2, 3, 5, GELB);
    klotz(farben, x - 1, y - 1, 1, 1, [255, 244, 190]);
  }
  return { breite: B, hoehe: H, ids: new Uint16Array(B * H), teile: [], farben };
}
