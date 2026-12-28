/** Strickmuster: ein Feld je Masche. Jede Base hat Garn, Buchstaben und eigene Randmaschen, nie nur eine Farbe. */
import { PARTNER, type Base } from "./abschrift";

export type RGB = readonly [number, number, number];
export const GARN: Record<Base, { garn: RGB; schrift: RGB }> = {
  A: { garn: [232, 170, 44], schrift: [72, 38, 24] },
  T: { garn: [178, 42, 86], schrift: [255, 240, 218] },
  C: { garn: [38, 112, 158], schrift: [255, 240, 218] },
  G: { garn: [184, 208, 128], schrift: [36, 56, 32] },
};
export const ROHWOLLE: RGB = [236, 224, 200];
const MOOS: RGB = [70, 98, 66];

/** Größe eines Buchstabens in Maschen. */
export const KACHEL_B = 9, KACHEL_H = 11, FADEN_H = 3;
export const BAND_H = 2 * KACHEL_H + FADEN_H;

const GLYPHE: Record<Base, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".####"],
};
/** Randmaschen: Punkte, Linie, Wellen, Karo. */
const RAND: Record<Base, (x: number, y: number) => boolean> = {
  A: (x, y) => (y === 0 || y === 10) && x % 2 === 1,
  T: (_, y) => y === 0 || y === 10,
  C: (x, y) => (y === 0 || y === 10) && x % 4 < 2,
  G: (x, y) => (y < 2 || y > 8) && (x + y) % 2 === 0 && (y === 0 || y === 10 || x < 2 || x > 6),
};

export type Netz = { b: number; h: number; daten: Uint8Array };
export const netz = (b: number, h: number): Netz => ({ b, h, daten: new Uint8Array(b * h * 4) });
function masche(n: Netz, x: number, y: number, f: RGB, ton = 1) {
  const i = 4 * (y * n.b + x);
  for (let k = 0; k < 3; k++) n.daten[i + k] = Math.min(255, f[k] * ton);
  n.daten[i + 3] = 255;
}

export function kachel(n: Netz, x0: number, y0: number, b: Base) {
  const { garn, schrift } = GARN[b];
  for (let y = 0; y < KACHEL_H; y++) for (let x = 0; x < KACHEL_B; x++) {
    const an = GLYPHE[b][y - 2]?.[x - 2] === "#";
    masche(n, x0 + x, y0 + y, an ? schrift : garn, an ? 1 : x === KACHEL_B - 1 ? 0.72 : RAND[b](x, y) ? 0.68 : 1);
  }
}
export function einzeln(b: Base): Netz { const n = netz(KACHEL_B, KACHEL_H); kachel(n, 0, 0, b); return n; }

/** Für die breiten Tasten: derselbe Buchstabe mit mehr Garn links und rechts. */
export function taste(b: Base): Netz {
  const n = netz(17, KACHEL_H), { garn, schrift } = GARN[b];
  for (let y = 0; y < n.h; y++) for (let x = 0; x < n.b; x++) {
    const an = GLYPHE[b][y - 2]?.[x - 6] === "#";
    masche(n, x, y, an ? schrift : garn, an ? 1 : RAND[b](x % 8, y) ? 0.8 : 1);
  }
  return n;
}

/** Oben die Vorlage, unten die Abschrift in Rohwolle: Sie verrät nicht, ob etwas falsch ist. Dazwischen zwei oder drei Fäden wie in echter DNA. */
export function band(vorlage: string): Netz {
  const n = netz(vorlage.length * KACHEL_B, BAND_H);
  [...vorlage].forEach((z, i) => {
    const b = z as Base, x0 = i * KACHEL_B;
    kachel(n, x0, 0, b);
    for (const x of b === "A" || PARTNER[b] === "A" ? [2, 5] : [1, 4, 7]) for (let y = 0; y < FADEN_H; y++) masche(n, x0 + x, KACHEL_H + y, ROHWOLLE, 0.92);
    for (let y = 0; y < KACHEL_H; y++) for (let x = 0; x < KACHEL_B; x++)
      masche(n, x0 + x, KACHEL_H + FADEN_H + y, ROHWOLLE, x === KACHEL_B - 1 ? 0.76 : y === 0 || y === KACHEL_H - 1 ? 0.88 : 1);
  });
  return n;
}

/** Die Decke dahinter: Moos mit kleinen Tannen. Wiederholt sich nach allen Seiten. */
export function decke(): Netz {
  const n = netz(18, 16), tanne = ["...#...", "..###..", ".#####.", "..###..", ".#####.", "#######", "...#..."];
  for (let y = 0; y < n.h; y++) for (let x = 0; x < n.b; x++) {
    const an = tanne[y - 1]?.[x - 1] === "#" || tanne[y - 9]?.[x - 10] === "#";
    masche(n, x, y, MOOS, an ? 0.72 : 1);
  }
  return n;
}
