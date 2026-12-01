/**
 * Kleiner Maler ohne Canvas: Formen, Verläufe, Rauschen und eine 5×7-Pixelschrift auf ein Raster.
 * Damit entstehen die Szenen im Bildfunk-Spiel und das Pixel-Art-Beispiel — gleich in Browser und Test.
 */
import { neuesRaster, type Raster, type Rgb } from "./raster";

export function setze(r: Raster, x: number, y: number, c: Rgb, deck = 1) {
  if (x < 0 || y < 0 || x >= r.w || y >= r.h) return;
  const i = (Math.floor(y) * r.w + Math.floor(x)) * 4;
  if (deck >= 1) { r.d[i] = c[0]; r.d[i + 1] = c[1]; r.d[i + 2] = c[2]; return; }
  r.d[i] = r.d[i] * (1 - deck) + c[0] * deck;
  r.d[i + 1] = r.d[i + 1] * (1 - deck) + c[1] * deck;
  r.d[i + 2] = r.d[i + 2] * (1 - deck) + c[2] * deck;
}

export function rechteck(r: Raster, x: number, y: number, w: number, h: number, c: Rgb) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setze(r, xx, yy, c);
}

export function ellipse(r: Raster, cx: number, cy: number, rx: number, ry: number, c: Rgb, deck = 1) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
    if (dx * dx + dy * dy <= 1) setze(r, x, y, c, deck);
  }
}

/** Gefülltes Vieleck (gerade-ungerade-Regel), Punkte als [x, y]. */
export function vieleck(r: Raster, punkte: [number, number][], c: Rgb) {
  const ys = punkte.map(p => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const py = y + 0.5, xs: number[] = [];
    for (let i = 0; i < punkte.length; i++) {
      const [x1, y1] = punkte[i], [x2, y2] = punkte[(i + 1) % punkte.length];
      if ((y1 <= py && y2 > py) || (y2 <= py && y1 > py)) xs.push(x1 + ((py - y1) / (y2 - y1)) * (x2 - x1));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) setze(r, x, y, c);
  }
}

export function linie(r: Raster, x1: number, y1: number, x2: number, y2: number, dicke: number, c: Rgb) {
  const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2) + 1;
  for (let k = 0; k <= n; k++) {
    const x = x1 + ((x2 - x1) * k) / n, y = y1 + ((y2 - y1) * k) / n;
    ellipse(r, x, y, dicke / 2, dicke / 2, c);
  }
}

/** Senkrechter Verlauf zwischen zwei Farben über das ganze Bild. */
export function verlauf(r: Raster, oben: Rgb, unten: Rgb, y0 = 0, y1 = r.h) {
  for (let y = y0; y < y1; y++) {
    const t = (y - y0) / Math.max(1, y1 - y0 - 1);
    const c: Rgb = [oben[0] + (unten[0] - oben[0]) * t, oben[1] + (unten[1] - oben[1]) * t, oben[2] + (unten[2] - oben[2]) * t];
    for (let x = 0; x < r.w; x++) setze(r, x, y, c);
  }
}

/** Fester Zufall (gleiches Bild bei jedem Laden). */
export function zufall(saat: number) {
  let s = saat >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function rauschen(r: Raster, staerke: number, saat = 7) {
  const z = zufall(saat);
  for (let i = 0; i < r.w * r.h; i++) {
    const v = (z() - 0.5) * 2 * staerke;
    for (let c = 0; c < 3; c++) r.d[i * 4 + c] = r.d[i * 4 + c] + v;
  }
}

// 5×7-Schrift: je Zeichen 7 Zeilen à 5 Bit (oberstes Bit links)
const SCHRIFT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17], Z: [31, 1, 2, 4, 8, 16, 31], "!": [4, 4, 4, 4, 4, 0, 4], " ": [0, 0, 0, 0, 0, 0, 0],
};

/** Text in Pixelschrift; `g` = Größe eines Schriftpixels. Liefert die belegten Pixel-Rechtecke (für Prüfungen). */
/** `schritt`: Zellen von Buchstabe zu Buchstabe (5 breit + Abstand). */
export function text(r: Raster, s: string, x: number, y: number, g: number, c: Rgb, schritt = 6) {
  [...s.toUpperCase()].forEach((ch, k) => {
    const z = SCHRIFT[ch] ?? SCHRIFT[" "];
    z.forEach((bits, row) => { for (let col = 0; col < 5; col++) if (bits & (16 >> col)) rechteck(r, x + (k * schritt + col) * g, y + row * g, g, g, c); });
  });
}

export const textBreite = (s: string, g: number) => (s.length * 6 - 1) * g;

export { neuesRaster };
