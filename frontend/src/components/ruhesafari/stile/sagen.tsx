/**
 * Bildersätze der Sagenwelten (lib/ruhesafari/szenen/sagen.ts) und der klassischen Szenen
 * (Savanne … Urzeit) für beide Stile: Landschaft als Blender-Render (Vektor: WebP 1920 × 1080,
 * Pixel: 480 × 270-Pixel-Art aus scripts/ruhesafari/pixel_hintergrund.py; die klassischen aus
 * scripts/ruhesafari/landschaften.py), Himmel und Wolken aus Code, Wesen und Tiere aus den
 * Bögen in lib/pixel/kreaturen (stile/kreatur.tsx; Tiere im Vektor-Stil als glatte Formen).
 */
import { KREATUREN } from "@/lib/pixel/kreaturen";
import { SAGEN_IDS } from "@/lib/ruhesafari/szenen/sagen";
import type { PixelSzene } from "./pixel/typen";
import type { SvgSzene, TierBildProps } from "./svg/typen";
import { KreaturSvg } from "./kreatur";

/** klassische Szenen: Tiere aus scripts/ruhesafari/tiere_<szene>.py, Landschaft aus landschaften.py */
export const KLASSIK_IDS = ["savanne", "riff", "wald", "arktis", "dschungel", "urzeit"];

const LOOK: Record<string, { himmel: PixelSzene["himmel"]; wolke: string; unterWasser?: boolean }> = {
  savanne: { himmel: { tag: ["#8fc8e8", "#fbe7bf"], nacht: ["#0f1838", "#3b3466"] }, wolke: "#7d7f8c" },
  riff: { himmel: { tag: ["#56c3df", "#0c5f8f"], nacht: ["#0b2448", "#030d1c"] }, wolke: "#4a5a6a", unterWasser: true },
  wald: { himmel: { tag: ["#a6d6f0", "#eaf4d8"], nacht: ["#0d1530", "#2a3456"] }, wolke: "#6d7480" },
  arktis: { himmel: { tag: ["#9fd0f0", "#eaf5fb"], nacht: ["#061226", "#1c2a52"] }, wolke: "#8a94a4" },
  dschungel: { himmel: { tag: ["#a8dcc4", "#eaf6dc"], nacht: ["#071a16", "#1c3a30"] }, wolke: "#6c7a72" },
  urzeit: { himmel: { tag: ["#f2c88e", "#fbeccc"], nacht: ["#160c26", "#3a2040"] }, wolke: "#7c7068" },
  sagenwald: { himmel: { tag: ["#8cc4e8", "#e2f1e4"], nacht: ["#0c1a2e", "#22385a"] }, wolke: "#6d7a74" },
  wolkenreich: { himmel: { tag: ["#6fb3f2", "#ffe9f4"], nacht: ["#141a46", "#4a3c78"] }, wolke: "#8a86a6" },
  drachenberge: { himmel: { tag: ["#e8a070", "#f7d9a8"], nacht: ["#1a0e1e", "#4a1e22"] }, wolke: "#5e4a48" },
  nebelsee: { himmel: { tag: ["#9ab8cc", "#e4ecee"], nacht: ["#0e1828", "#2a3c50"] }, wolke: "#707c84" },
  nordland: { himmel: { tag: ["#8ab8e0", "#eaf4fa"], nacht: ["#08142a", "#1e4a5a"] }, wolke: "#7c8894" },
  geisterburg: { himmel: { tag: ["#8a84b8", "#e8d4d8"], nacht: ["#0a0818", "#2e1e48"] }, wolke: "#5a5068" },
  oase: { himmel: { tag: ["#6aaee8", "#fbe8c0"], nacht: ["#0e1636", "#3a2e58"] }, wolke: "#8a7a64" },
};

const tiereVon = (id: string) => KREATUREN.filter(k => k.gruppe === id);

/** alle Szenen mit gerenderter Landschaft und Bögen: klassische Szenen und Sagenwelten */
const BILD_IDS = [...KLASSIK_IDS, ...SAGEN_IDS];

export const SAGEN_PIXEL: Record<string, PixelSzene> = Object.fromEntries(BILD_IDS.map(id => [id, {
  palette: {},
  himmel: LOOK[id].himmel,
  bogen: { rand: 43, scheitel: 11 },
  aufloesung: 3,
  bild: { tag: `/ruhesafari/${id}-pixel-tag.png`, nacht: `/ruhesafari/${id}-pixel-nacht.png` },
  unterWasser: LOOK[id].unterWasser,
  wolke: LOOK[id].wolke,
  tiere: {},
} satisfies PixelSzene]));

export const SAGEN_SVG: Record<string, SvgSzene> = Object.fromEntries(BILD_IDS.map(id => [id, {
  himmel: LOOK[id].himmel,
  bogen: { rand: 430, scheitel: 110 },
  bild: { tag: `/ruhesafari/${id}-tag.webp`, nacht: `/ruhesafari/${id}-nacht.webp` },
  unterWasser: LOOK[id].unterWasser,
  wolke: LOOK[id].wolke,
  tiere: Object.fromEntries(tiereVon(id).map(k => [k.id, (p: TierBildProps) => <KreaturSvg id={k.id} {...p} />])),
} satisfies SvgSzene]));
