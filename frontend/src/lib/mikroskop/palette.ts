/** Die 32 Farben der Mikroskop-Pixelbilder. Index = Stelle in der Liste. */
export const FARBEN: string[] = [
  "#0a1622",
  "#10272f", "#173a41", "#22545a", "#3a7a78", "#6fa89a", "#b9dccb",
  "#0e3a2b", "#165538", "#24793c", "#469f3c", "#7cc244", "#b8de5c", "#eaf59a",
  "#2f6659", "#5b9580", "#93c4a3", "#cfe8c0",
  "#f3e6a0",
  "#1c3f7c", "#2f77c9", "#6bb9f0", "#c9f0ff",
  "#7c4315", "#cc7f1f", "#f6b73f",
  "#ffdf6b", "#fff8d0",
  "#4a5162", "#aab2c2",
  "#e5503f",
  "#8d6bb3",
];

export const F = {
  nacht: 0,
  luft0: 1, luft1: 2, luft2: 3, luft3: 4, luft4: 5, himmel: 6,
  gruen0: 7, gruen1: 8, gruen2: 9, gruen3: 10, gruen4: 11, gruen5: 12, gruen6: 13,
  haut0: 14, haut1: 15, haut2: 16, haut3: 17,
  wachs: 18,
  wasser0: 19, wasser1: 20, wasser2: 21, wasser3: 22,
  zucker0: 23, zucker1: 24, zucker2: 25,
  licht: 26, glanz: 27,
  kohle0: 28, kohle1: 29,
  sauer: 30,
  kern: 31,
} as const;

export const LUFT: readonly number[] = [1, 2, 3, 4, 5];
export const GRUEN: readonly number[] = [7, 8, 9, 10, 11, 12, 13];
export const HAUT: readonly number[] = [14, 15, 16, 17];
export const WASSER: readonly number[] = [19, 20, 21, 22];
export const ZUCKER: readonly number[] = [23, 24, 25];
export const KOHLE: readonly number[] = [28, 29];

function stufen(richtung: 1 | -1, einzeln: Record<number, number>): Uint8Array {
  const t = Uint8Array.from({ length: 32 }, (_, i) => i);
  for (const r of [LUFT, GRUEN, HAUT, WASSER, ZUCKER, KOHLE]) {
    r.forEach((farbe, i) => { t[farbe] = r[Math.min(r.length - 1, Math.max(0, i + richtung))]; });
  }
  for (const [von, nach] of Object.entries(einzeln)) t[Number(von)] = nach;
  return t;
}

export const HELLER = stufen(1, {
  [F.nacht]: F.luft0, [F.luft4]: F.himmel, [F.himmel]: F.haut3, [F.haut3]: F.glanz,
  [F.wachs]: F.glanz, [F.licht]: F.glanz,
});
export const DUNKLER = stufen(-1, {
  [F.luft0]: F.nacht, [F.gruen0]: F.nacht, [F.himmel]: F.luft4, [F.haut0]: F.gruen0,
  [F.wachs]: F.haut2, [F.glanz]: F.licht, [F.licht]: F.zucker2,
});

/** Teilchen- und Lichtfarben bleiben nachts etwas heller. */
const NACHTS_HELL = new Set<number>([20, 21, 22, 24, 25, 26, 27]);
/** Die Farben der Gase dunkeln kaum ab: Nachts kommt es auf ihre Richtung an. */
const GASE = new Set<number>([F.kohle1, F.sauer]);

/** Palette als RGBA (little-endian) für ImageData. tag: 0 = Nacht, 1 = Tag. */
export function lut(tag: number): Uint32Array {
  const t = Math.min(1, Math.max(0, tag));
  return Uint32Array.from(FARBEN, (hex, i) => {
    const n = parseInt(hex.slice(1), 16);
    const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const grau = 0.3 * rgb[0] + 0.55 * rgb[1] + 0.15 * rgb[2];
    const hell = NACHTS_HELL.has(i) ? 1.35 : 1;
    const nacht = [0.4, 0.52, 0.8].map((f, k) =>
      GASE.has(i) ? rgb[k] * [0.86, 0.86, 1.1][k] : Math.min(255, (rgb[k] * 0.65 + grau * 0.35) * f * hell + [2, 5, 14][k]));
    const [r, g, b] = rgb.map((c, k) => Math.round(nacht[k] + (c - nacht[k]) * t));
    return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  });
}
