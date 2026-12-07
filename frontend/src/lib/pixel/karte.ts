/**
 * Pixel-Studio: Kachelkarte. Jedes Bild des Projekts ist eine Kachel (so groß wie die Leinwand); die Karte ist ein
 * Raster, in dem jedes Feld ein Bild zeigt. Gelände sind Tags mit genau 16 Bildern: Bild Nummer »Maske« zeigt die
 * Kachel, deren Nachbarn oben (1), rechts (2), unten (4) und links (8) dasselbe Gelände haben — beim Malen sucht
 * sich jedes Feld die passende Randkachel selbst aus (Auto-Tiling).
 */
import type { Projekt, Tag } from "./dokument";

export interface Karte {
  w: number;
  h: number;
  /** je Feld die Bildnummer (0…), -1 = leer; gilt, wenn kein Gelände gesetzt ist */
  felder: number[];
  /** je Feld der Name eines Gelände-Tags oder null */
  gelaende: (string | null)[];
}
export const MAX_KARTE = 64;
export const AUTO_BILDER = 16;

export const neueKarte = (w: number, h: number): Karte => ({ w, h, felder: Array(w * h).fill(-1), gelaende: Array(w * h).fill(null) });

/** Tags, die als Gelände taugen (genau 16 Bilder) */
export const gelaendeTags = (p: { tags: Tag[]; bilder: unknown[] }) => p.tags.filter(t => t.bis - t.von + 1 === AUTO_BILDER && t.bis < p.bilder.length);

/** gespeicherte Karte tolerant einlesen */
export function karteLesen(roh: unknown, bilder: number): Karte | undefined {
  const o = roh as Partial<Karte> | undefined;
  if (!o || typeof o.w !== "number" || typeof o.h !== "number") return undefined;
  const w = Math.max(1, Math.min(MAX_KARTE, o.w | 0)), h = Math.max(1, Math.min(MAX_KARTE, o.h | 0)), n = w * h;
  const felder = Array.from({ length: n }, (_, i) => { const v = o.felder?.[i]; return typeof v === "number" && v >= 0 && v < bilder ? v | 0 : -1; });
  const gelaende = Array.from({ length: n }, (_, i) => { const v = o.gelaende?.[i]; return typeof v === "string" ? v.slice(0, 30) : null; });
  return { w, h, felder, gelaende };
}

export const karteKlonen = (k: Karte): Karte => ({ w: k.w, h: k.h, felder: [...k.felder], gelaende: [...k.gelaende] });

/** Bild, das Feld i zeigt (Gelände aufgelöst), -1 = leer */
export function feldBild(k: Karte, tags: Tag[], i: number): number {
  const g = k.gelaende[i];
  if (g === null) return k.felder[i];
  const t = tags.find(x => x.name === g && x.bis - x.von + 1 === AUTO_BILDER);
  if (!t) return -1;
  const x = i % k.w, y = (i - x) / k.w;
  const gleich = (nx: number, ny: number) => nx >= 0 && ny >= 0 && nx < k.w && ny < k.h && k.gelaende[ny * k.w + nx] === g;
  return t.von + (gleich(x, y - 1) ? 1 : 0) + (gleich(x + 1, y) ? 2 : 0) + (gleich(x, y + 1) ? 4 : 0) + (gleich(x - 1, y) ? 8 : 0);
}

export type Pinsel = { bild: number } | { gelaende: string } | { leer: true };

export function setzeFeld(k: Karte, i: number, p: Pinsel) {
  if ("gelaende" in p) { k.gelaende[i] = p.gelaende; k.felder[i] = -1; }
  else { k.gelaende[i] = null; k.felder[i] = "bild" in p ? p.bild : -1; }
}

/** zusammenhängende Felder mit demselben Inhalt (Bild bzw. Gelände) füllen */
export function fuelleKarte(k: Karte, start: number, p: Pinsel) {
  const g0 = k.gelaende[start], f0 = k.felder[start];
  const gleich = (i: number) => k.gelaende[i] === g0 && (g0 !== null || k.felder[i] === f0);
  const besucht = new Uint8Array(k.w * k.h), stapel = [start];
  besucht[start] = 1;
  while (stapel.length) {
    const i = stapel.pop()!, x = i % k.w, y = (i - x) / k.w;
    setzeFeld(k, i, p);
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const j = ny * k.w + nx;
      if (nx >= 0 && ny >= 0 && nx < k.w && ny < k.h && !besucht[j] && gleich(j)) { besucht[j] = 1; stapel.push(j); }
    }
  }
}

/** neue Größe, Inhalt bleibt oben links */
export function karteGroesse(k: Karte, w: number, h: number): Karte {
  const n = neueKarte(w, h);
  for (let y = 0; y < Math.min(h, k.h); y++) for (let x = 0; x < Math.min(w, k.w); x++) { n.felder[y * w + x] = k.felder[y * k.w + x]; n.gelaende[y * w + x] = k.gelaende[y * k.w + x]; }
  return n;
}

/** Bildnummern der Karte nachführen: `abb(alt)` → neue Nummer (-1 = Bild weg) */
export function karteBilder(p: Projekt, abb: (alt: number) => number) {
  if (p.karte) p.karte.felder = p.karte.felder.map(v => (v < 0 ? -1 : abb(v)));
}

/**
 * 16 Randkacheln aus einer Grundkachel: Kachel »Maske« bekommt an jeder Seite ohne gleichen Nachbarn (Bit nicht
 * gesetzt) einen 1 Pixel breiten Rand in der Farbe `rand` — dort, wo die Grundkachel belegt ist.
 */
export function randKacheln(z: Uint8Array, w: number, h: number, rand: number): Uint8Array[] {
  return Array.from({ length: AUTO_BILDER }, (_, m) => {
    const n = z.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!n[i]) continue;
      if ((!(m & 1) && y === 0) || (!(m & 2) && x === w - 1) || (!(m & 4) && y === h - 1) || (!(m & 8) && x === 0)) n[i] = rand;
    }
    return n;
  });
}
