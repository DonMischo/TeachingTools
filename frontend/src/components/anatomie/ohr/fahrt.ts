/** Kamera und Überblendung der Hörreise: reine Funktionen auf Pixelbildern (320 × 240). */
import type { PixelBild } from "@/lib/anatomie/typen";

export const B = 320, H = 240;

/** Fenster von `b` × `h` Punkten auf ein Bild, ganzzahlig vergrößert, um (mx, my) und am Bildrand angehalten. */
export function fenster(bild: PixelBild, b: number, h: number, zoom: number, mx: number, my: number): PixelBild {
  const lage = (m: number, sicht: number, ganz: number) => Math.max(0, Math.min(Math.round(m - sicht / zoom / 2), Math.floor(ganz - sicht / zoom)));
  const x0 = lage(mx, b, bild.breite), y0 = lage(my, h, bild.hoehe);
  const farben = new Uint8ClampedArray(b * h * 4), ids = new Uint16Array(b * h);
  for (let y = 0; y < h; y++) {
    const zeile = (y0 + Math.floor(y / zoom)) * bild.breite + x0;
    for (let x = 0; x < b; x++) {
      const i = y * b + x, q = zeile + Math.floor(x / zoom);
      ids[i] = bild.ids[q];
      for (let k = 0; k < 4; k++) farben[i * 4 + k] = bild.farben[q * 4 + k];
    }
  }
  return { breite: b, hoehe: h, teile: bild.teile, ids, farben };
}

/** Dasselbe in Bühnengröße für 320 × 240 große Bilder */
export const ausschnitt = (bild: PixelBild, zoom: number, mx: number, my: number): PixelBild =>
  zoom <= 1 ? bild : fenster(bild, B, H, zoom, mx, my);

/** Niedrigere Bilder (320 × 160) mittig auf die Bühne. */
export function aufBuehne(bild: PixelBild): PixelBild {
  if (bild.hoehe >= H) return bild;
  const farben = new Uint8ClampedArray(B * H * 4), ids = new Uint16Array(B * H);
  const ab = Math.floor((H - bild.hoehe) / 2) * B;
  farben.set(bild.farben, ab * 4);
  ids.set(bild.ids, ab);
  return { breite: B, hoehe: H, teile: bild.teile, ids, farben };
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Geordnetes 4×4-Muster: p = 0 zeigt `a`, p = 1 zeigt `b`. */
export function mischen(a: PixelBild, b: PixelBild, p: number): PixelBild {
  if (p <= 0) return a;
  if (p >= 1) return b;
  const farben = a.farben.slice(), ids = a.ids.slice();
  for (let y = 0; y < a.hoehe; y++) {
    for (let x = 0; x < a.breite; x++) {
      if ((BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 > p) continue;
      const i = y * a.breite + x;
      farben.set(b.farben.subarray(i * 4, i * 4 + 4), i * 4);
      ids[i] = b.ids[i] ? b.ids[i] + a.teile.length : 0;
    }
  }
  return { breite: a.breite, hoehe: a.hoehe, teile: [...a.teile, ...b.teile], ids, farben };
}

/** Mitte aller Punkte der ersten dieser Teile, die im Bild vorkommen; sonst die Bildmitte. */
export function mitte(bild: PixelBild, ...teile: string[]): [number, number] {
  for (const id of teile) {
    let x = 0, y = 0, n = 0;
    for (let i = 0; i < bild.ids.length; i++) {
      if (bild.teile[bild.ids[i] - 1]?.teil !== id) continue;
      x += i % bild.breite;
      y += Math.floor(i / bild.breite);
      n++;
    }
    if (n) return [x / n, y / n];
  }
  return [bild.breite / 2, bild.hoehe / 2];
}

/** Ein Quadrat ins Bild tupfen (Überlagerungen: Wellen, Impulse, Schallquelle). */
export function punkt(farben: Uint8ClampedArray, breite: number, x: number, y: number, [r, g, b]: readonly number[], groesse = 1, deckung = 1) {
  const hoehe = farben.length / 4 / breite;
  for (let dy = 0; dy < groesse; dy++) {
    for (let dx = 0; dx < groesse; dx++) {
      const px = Math.round(x) + dx, py = Math.round(y) + dy;
      if (px < 0 || py < 0 || px >= breite || py >= hoehe) continue;
      const i = (py * breite + px) * 4;
      farben[i] += (r - farben[i]) * deckung;
      farben[i + 1] += (g - farben[i + 1]) * deckung;
      farben[i + 2] += (b - farben[i + 2]) * deckung;
      farben[i + 3] = 255;
    }
  }
}
