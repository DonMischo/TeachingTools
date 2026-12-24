/** »Wer macht was?«: kleine Rindenfelder auf die Gehirnansichten malen, Stationen leuchten lassen, Wege punkten. */
import rampen from "../rampen.json";
import { umriss } from "../bild";
import { zufall } from "../auge/formen";
import type { PixelBild } from "../typen";
import type { Blick, Station } from "./arbeit";

type Rgb = [number, number, number];
const rgb = (n: keyof typeof rampen, stufe: number) => [1, 3, 5].map(i => parseInt(rampen[n][stufe].slice(i, i + 2), 16)) as Rgb;

/** Ellipse (Bildpunkte, gedreht um `w`), nur innerhalb des Lappens `auf`. */
type Areal = { teil: string; blick: Blick; auf: string; x: number; y: number; rx: number; ry: number; w?: number; ton: Rgb };

export const AREALE: Areal[] = [
  { teil: "cortex-visualis", blick: "links", auf: "lobus-occipitalis", x: 281, y: 146, rx: 15, ry: 27, ton: rgb("iris-blau", 3) },
  { teil: "cortex-auditivus", blick: "links", auf: "lobus-temporalis", x: 145, y: 108, rx: 22, ry: 10, w: -0.15, ton: rgb("gelberfleck", 3) },
  { teil: "area-wernicke", blick: "links", auf: "lobus-temporalis", x: 189, y: 114, rx: 19, ry: 15, ton: rgb("iris-gruen", 2) },
  { teil: "area-broca", blick: "links", auf: "lobus-frontalis", x: 107, y: 108, rx: 18, ry: 17, ton: rgb("muskel", 3) },
  { teil: "cortex-visualis", blick: "mitte", auf: "lobus-occipitalis", x: 255, y: 146, rx: 36, ry: 11, w: 0.12, ton: rgb("iris-blau", 3) },
];

const misch = (f: Uint8ClampedArray, i: number, c: Rgb, t: number) => {
  for (let k = 0; k < 3; k++) f[i * 4 + k] = f[i * 4 + k] * (1 - t) + c[k] * t;
};

/** Kopie der Ansicht, in der die kleinen Felder eigene Nummern und einen leicht anderen Ton haben. */
export function mitArealen(bild: PixelBild, blick: Blick): PixelBild {
  const ids = bild.ids.slice(), farben = bild.farben.slice(), teile = [...bild.teile];
  for (const a of AREALE.filter(a => a.blick === blick)) {
    const nr = teile.push({ teil: a.teil }), c = Math.cos(a.w ?? 0), s = Math.sin(a.w ?? 0);
    for (let i = 0; i < ids.length; i++) {
      if (!bild.ids[i] || bild.teile[bild.ids[i] - 1].teil !== a.auf) continue;
      const x = i % bild.breite, y = Math.floor(i / bild.breite), dx = x - a.x, dy = y - a.y;
      // weicher Rand: außen wird der Ton gerastert dünner
      const q = ((dx * c + dy * s) / a.rx) ** 2 + ((dy * c - dx * s) / a.ry) ** 2 + (zufall(x >> 1, y >> 1) - 0.5) * 0.3;
      if (q > 1) continue;
      ids[i] = nr;
      if (q < 0.65 || (x + y) % 2) misch(farben, i, a.ton, q < 0.65 ? 0.5 : 0.35);
    }
  }
  return { ...bild, ids, teile, farben };
}

const nummernVon = (b: PixelBild, teil: string) =>
  new Set(b.teile.flatMap((t, i) => (t.teil === teil && t.seite !== "rechts" ? [i + 1] : [])));

/** Mitte eines Teils oder des Rings, wenn es innen liegt. */
export function ort(b: PixelBild, s: Station): [number, number] {
  if (s.innen) return [s.innen.x, s.innen.y];
  let nrs = nummernVon(b, s.teil);
  if (!nrs.size) nrs = new Set(b.teile.flatMap((t, i) => (t.teil === s.teil ? [i + 1] : [])));
  let sx = 0, sy = 0, n = 0;
  b.ids.forEach((id, i) => { if (nrs.has(id)) { sx += i % b.breite; sy += Math.floor(i / b.breite); n++; } });
  return n ? [sx / n, sy / n] : [b.breite / 2, b.hoehe / 2];
}

function punkt(b: PixelBild, x: number, y: number, c: Rgb, r: number) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const i = Math.round(x) + dx, j = Math.round(y) + dy;
    if (i < 0 || j < 0 || i >= b.breite || j >= b.hoehe || dx * dx + dy * dy > r * r + 1) continue;
    misch(b.farben, j * b.breite + i, c, 1);
    b.farben[(j * b.breite + i) * 4 + 3] = 255;
  }
}

const WEISS: Rgb = [255, 255, 255], DUNKEL: Rgb = [35, 22, 40], GELB: Rgb = [255, 214, 70];

/**
 * Die aktive Stelle leuchtet mit Ring (`puls` 0…1), besuchte bleiben hell, der Rest wird matt.
 * Ein gepunkteter Bogen führt von `vorher` (selbe Ansicht) hierher.
 */
export function zeigeStation(bild: PixelBild, aktiv: Station, besucht: Station[], vorher: Station | null, puls: number): PixelBild {
  const b = { ...bild, farben: bild.farben.slice() };
  const hier = aktiv.innen ? new Set<number>() : nummernVon(bild, aktiv.teil);
  const schon = new Set(besucht.filter(s => !s.innen).flatMap(s => [...nummernVon(bild, s.teil)]));
  bild.ids.forEach((id, i) => {
    if (!id) return;
    if (hier.has(id)) misch(b.farben, i, [255, 236, 140], 0.42 + 0.14 * puls);
    else misch(b.farben, i, [30, 34, 52], schon.has(id) ? 0.12 : 0.42);
  });
  for (const p of umriss(bild, hier)) {
    punkt(b, p.x, p.y, puls > 0.5 ? WEISS : GELB, puls > 0.66 ? 1 : 0);
  }
  if (aktiv.innen) {
    const { x, y, rx, ry } = aktiv.innen, n = Math.round((rx + ry) * 0.5);
    for (let k = 0; k < n; k++) {
      const w = (k / n) * 2 * Math.PI, px = x + rx * Math.cos(w), py = y + ry * Math.sin(w);
      punkt(b, px, py, DUNKEL, 2);
      punkt(b, px, py, puls > 0.5 ? WEISS : GELB, 1);
    }
    for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
      if ((dx / rx) ** 2 + (dy / ry) ** 2 < 0.8 && (dx + 2 * dy) % 5 === 0) punkt(b, x + dx, y + dy, GELB, 0);
    }
  }
  if (vorher && vorher.blick === aktiv.blick) {
    const [ax, ay] = ort(bild, vorher), [bx, by] = ort(bild, aktiv), l = Math.hypot(bx - ax, by - ay);
    const mx = (ax + bx) / 2, my = Math.max(8, (ay + by) / 2 - 18 - l * 0.22), n = Math.max(3, Math.round(l / 7));
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t;
      const x = u * u * ax + 2 * u * t * mx + t * t * bx, y = u * u * ay + 2 * u * t * my + t * t * by;
      // zum Ziel hin werden die Punkte größer
      punkt(b, x, y, DUNKEL, t > 0.75 ? 3 : 2);
      punkt(b, x, y, WEISS, t > 0.75 ? 2 : 1);
    }
  }
  return b;
}
