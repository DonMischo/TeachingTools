/**
 * Spielfiguren und Kacheln für »Parallax« und »Springen«, Pixel für Pixel als
 * Textkarten gezeichnet (eigene Grafik, keine Vorlage). Die Laufanimation setzt
 * sich aus Kopf, Rumpf und Beinen zusammen; der Umriss kommt automatisch dazu.
 */
import { ausKarte, ganz, hex, linie, neuesBild, rechteck, scheibe, setze, toene, umriss, zufall, type Bild, type Farbe } from "./pixelbild";

const UMRISS = hex("#22192A");

const HELD_FARBEN: Record<string, Farbe> = {
  h: hex("#6B3E26"), s: hex("#F2C59B"), e: hex("#2B1E2E"), c: hex("#E0503A"),
  r: hex("#3E7CC9"), g: hex("#7A4A22"), b: hex("#4A3B5C"), f: hex("#5A3420"),
};

const KOPF = [
  "....hhhh....",
  "..hhhhhhhh..",
  ".hhhhhhhhhh.",
  ".hhhhsssss..",
  ".hhhssssess.",
  "..hhsssssss.",
  "...ssssss...",
  "....cccc....",
];

const RUMPF = {
  ruhig: ["...rrrrrr...", "..rrrrrrrr..", "..rrrrrrrr..", "..srrrrrrs..", "...gggggg..."],
  vor: ["...rrrrrr...", "..rrrrrrrrs.", "..rrrrrrrr..", ".srrrrrrr...", "...gggggg..."],
  zurueck: ["...rrrrrr...", ".srrrrrrr...", "..rrrrrrrr..", "..rrrrrrrrs.", "...gggggg..."],
  hoch: ["..srrrrrrs..", "..rrrrrrrr..", "..rrrrrrrr..", "...rrrrrr...", "...gggggg..."],
};

const BEINE = {
  stehen: ["...bbbbbb...", "...bb..bb...", "...bb..bb...", "...bb..bb...", "...ff..fff.."],
  schritt: ["...bbbbbb...", "..bbb..bbb..", "..bb....bb..", ".bb......bb.", ".ff......fff"],
  mitteA: ["...bbbbbb...", "....bbbb....", "....bb.bb...", "....bb..ff..", "....fff....."],
  mitteB: ["...bbbbbb...", "....bbbb....", "...bb.bb....", "..ff..bb....", "......fff..."],
  sprung: ["...bbbbbb...", "...bbbbbbb..", "....bb.bbff.", "....ff......", "............"],
  fallen: ["...bbbbbb...", "..bb....bb..", "..bb....bb..", "..ff....ff..", "............"],
};

const held = (rumpf: keyof typeof RUMPF, beine: keyof typeof BEINE) =>
  umriss(ausKarte([...KOPF, ...RUMPF[rumpf], ...BEINE[beine]], HELD_FARBEN), UMRISS);

export interface HeldBilder {
  stehen: Bild;
  laufen: Bild[];
  springen: Bild;
  fallen: Bild;
}

/** Held mit Blick nach rechts, 14 × 20 Pixel, Füße in der untersten Zeile */
export function heldBilder(): HeldBilder {
  return {
    stehen: held("ruhig", "stehen"),
    laufen: [held("vor", "schritt"), held("ruhig", "mitteA"), held("zurueck", "schritt"), held("ruhig", "mitteB")],
    springen: held("hoch", "sprung"),
    fallen: held("ruhig", "fallen"),
  };
}

const SCHIFF = [
  ".........dd..........",
  ".........dddd........",
  "......eesssssss......",
  "...yoeesssssssccc....",
  "..yyoeessssssssccss..",
  "...yoeessssssssssss..",
  "......eesssssssss....",
  ".........dddd........",
  ".........dd..........",
];
const SCHIFF_FARBEN: Record<string, Farbe> = {
  d: hex("#3B4A6B"), s: hex("#C9D1DE"), e: hex("#6B7489"), c: hex("#5FD3F3"), o: hex("#F28A2E"), y: hex("#FFE066"),
};

/** Raumschiff mit flackernder Flamme (zwei Bilder) */
export function schiffBilder(): Bild[] {
  const tausch = SCHIFF.map(z => z.replace(/[oy]/g, c => (c === "o" ? "y" : "o")));
  return [umriss(ausKarte(SCHIFF, SCHIFF_FARBEN), hex("#141026")), umriss(ausKarte(tausch, SCHIFF_FARBEN), hex("#141026"))];
}

// ───────────────────────── Kacheln (16 × 16) ─────────────────────────

export const KACHEL = 16;

export type KachelArt = "gras" | "erde" | "stein" | "stachel" | "stachelOben" | "ziel" | "fahne" | "merk" | "schild";

/** Zielfahne: oberer Rand bei FAHNE_OBEN, ganz unten FAHNE_UNTEN Pixel tiefer im Bild der Zielstange */
export const FAHNE_OBEN = 4, FAHNE_UNTEN = KACHEL * 3 - 13;

function erde(bild: Bild, r: () => number, ab = 0) {
  rechteck(bild, 0, ab, KACHEL, KACHEL - ab, hex("#8B5A35"));
  for (let i = 0; i < 14; i++) setze(bild, ganz(r, 0, 15), ganz(r, ab, 15), r() < 0.6 ? hex("#6E4528") : hex("#A06A40"));
  const sx = ganz(r, 2, 11), sy = ganz(r, Math.max(ab + 2, 6), 12);
  rechteck(bild, sx, sy, 3, 2, hex("#9C9590"));
  setze(bild, sx, sy, hex("#C2BCB6"));
}

/** alle Kachelbilder; der Zufall macht Erde und Gras etwas unregelmäßig */
export function kachelBilder(seed = 5): Record<KachelArt, Bild> {
  const r = zufall(seed);
  const gras = neuesBild(KACHEL, KACHEL);
  erde(gras, r, 4);
  rechteck(gras, 0, 0, KACHEL, 4, hex("#5DAE4B"));
  for (let x = 0; x < KACHEL; x++) {
    if (x % 3 !== 1) setze(gras, x, 4, hex("#3F8A3A"));
    if (x % 5 === 2) setze(gras, x, 5, hex("#3F8A3A"));
    if (x % 2 === 0) setze(gras, x, 0, hex("#7CCB5F"));
  }
  const erdeB = neuesBild(KACHEL, KACHEL);
  erde(erdeB, r);

  const stein = neuesBild(KACHEL, KACHEL);
  const grau = hex("#8D8A99");
  rechteck(stein, 0, 0, KACHEL, KACHEL, grau);
  rechteck(stein, 0, 0, KACHEL, 1, toene(grau, 0.3));
  rechteck(stein, 0, 0, 1, KACHEL, toene(grau, 0.2));
  rechteck(stein, 0, KACHEL - 1, KACHEL, 1, toene(grau, -0.35));
  rechteck(stein, KACHEL - 1, 0, 1, KACHEL, toene(grau, -0.3));
  rechteck(stein, 1, 7, 14, 1, toene(grau, -0.25));
  rechteck(stein, 8, 1, 1, 6, toene(grau, -0.25));
  rechteck(stein, 4, 8, 1, 7, toene(grau, -0.25));

  const stachel = neuesBild(KACHEL, KACHEL);
  for (let k = 0; k < 3; k++) {
    for (let j = 0; j < 9; j++) {
      const halb = Math.floor(j / 3.2);
      for (let i = -halb; i <= halb; i++) setze(stachel, 2 + k * 5 + 0.5 + i, 7 + j, i > 0 ? hex("#8A909B") : hex("#D5DAE2"));
    }
  }
  rechteck(stachel, 0, 14, KACHEL, 2, hex("#4B4F5A"));
  const stachelOben = neuesBild(KACHEL, KACHEL);
  for (let y = 0; y < KACHEL; y++) for (let x = 0; x < KACHEL; x++) {
    const i = ((KACHEL - 1 - y) * KACHEL + x) * 4, z = (y * KACHEL + x) * 4;
    for (let k = 0; k < 4; k++) stachelOben.px[z + k] = stachel.px[i + k];
  }

  // Zielstange und Fahne getrennt: Im Ziel wird die Fahne an der Stange heruntergezogen
  const ziel = neuesBild(KACHEL, KACHEL * 3);
  rechteck(ziel, 3, 2, 2, KACHEL * 3 - 2, hex("#5A5F6B"));
  rechteck(ziel, 4, 3, 1, KACHEL * 3 - 3, hex("#7C8290"));
  scheibe(ziel, 4, 2, 2, hex("#F2C14E"));
  const fahne = neuesBild(11, 10);
  for (let j = 0; j < 10; j++) for (let i = 0; i < 11 - Math.abs(j - 5); i++) setze(fahne, i, j, (i + j) % 4 < 2 ? hex("#E0503A") : hex("#F4EDE2"));

  const merk = neuesBild(KACHEL, KACHEL * 2);
  rechteck(merk, 7, 4, 2, KACHEL * 2 - 4, hex("#6B5A48"));
  for (let j = 0; j < 7; j++) for (let i = 0; i < 6 - Math.floor(j / 2) * 0; i++) if (i < 7 - Math.abs(j - 3) * 2) setze(merk, 9 + i, 4 + j, hex("#4FB0C6"));

  const schild = neuesBild(KACHEL, KACHEL);
  rechteck(schild, 7, 9, 2, 7, hex("#6E4A2E"));
  rechteck(schild, 1, 1, 14, 9, hex("#B98A55"));
  rechteck(schild, 1, 1, 14, 1, hex("#D3A86F"));
  rechteck(schild, 1, 9, 14, 1, hex("#7E5A36"));
  linie(schild, 1, 1, 1, 9, hex("#7E5A36"));
  linie(schild, 14, 1, 14, 9, hex("#7E5A36"));

  return { gras, erde: erdeB, stein, stachel, stachelOben, ziel, fahne, merk, schild };
}
