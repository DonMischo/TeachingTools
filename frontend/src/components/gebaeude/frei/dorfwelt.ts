/**
 * Dörfer im gemalten Stil: Häuser aus den Baukästen der Weltenwerkstatt (TT-Weltenwerkstatt/blender/dorf.py → dorf.glb,
 * kulturdorf.py → kulturdorf.glb; Meter, Tür nach +z), aufgestellt an den Pfaden einer Lichtungskarte (lib/gebaeude/lichtung.ts).
 *
 * - Jedes Haus steht ganz auf Wandfeldern am Pfad, die Tür zum Pfad. Zuerst ein, zwei Wahrzeichen (Pagode, Moschee, Tempel …)
 *   an den Lichtungen, dann die Wohnhäuser, zwischen ihnen schmale Gassen.
 * - Dahinter Bäume der Gegend (welten.glb: Laubbäume, Tannen, Palmen; Baobabs aus kulturdorf.glb), am Weg Büsche und Steine.
 * - Zubehör je Kultur: Steinlaternen und Torii, Ehrentore, Totems, Krüge, Markisen.
 * - Putz, Dach und Stoff tragen nur Helligkeit und bekommen je Haus eine Farbe aus der Palette des Dorfs.
 *
 * Gibt null zurück, solange Baukasten oder Bäume nicht geladen sind (dann baut welt.ts einen Wald).
 */
import * as THREE from "three";
import { PLATZ, WAND, WEG, ZELLE, type FreiEbene } from "@/lib/gebaeude/frei";
import { zufallAus } from "../stoff";
import type { DorfStil } from "../szene";
import { bachGelaende, kitAufsteller, schauNach, wandKanten, wasserFlaeche, type WandKante } from "./kitwelt";
import { glutStoff, kit, weltModelle, type KitTeil } from "./modelle";
import { aus, boden, himmel, schweben, striche, tiefen, umland, type Landschaft, type Stimmung } from "./welt";

const Z = ZELLE;
/** Tiefe des Vorhofs vor Schrein und Pagode, in dem das Tor steht (m) */
const VORHOF = 2.8;

/** ein Gebäude: Maße über alles (Breite an der Tür, Tiefe) in m; `max` je Karte; `wahr`: Wahrzeichen an einer Lichtung */
interface Bau { m: string; b: number; t: number; w: number; max?: number; wahr?: boolean; tuer?: "torii" | "pailou"; markise?: number }
/** Baum: Modell aus welten.glb (Höhe 1, skaliert) oder `baobab` aus dem Baukasten; Höhe in m */
interface Baum { art: "laubbaum" | "tanne" | "palme" | "baobab"; w: number; h: [number, number]; krone: number[] }

interface Dorf {
  kit: string;
  haeuser: Bau[];
  putz?: number[]; dach?: number[]; tuch?: number[];
  baeume: Baum[];
  /** Anteil tiefer Wandfelder mit Baum */
  dicht: number;
  busch: number[];
  /** Büsche und Steine am Weg (Anteil der Felder) */
  buesche: number; steine: number;
  stamm: number[];
  /** Zubehör: Steinlaternen und Totems am Pfad (Anteil der Felder), Krüge vor den Häusern (Anteil der Häuser) */
  laternen?: number; totems?: number; kruege?: number;
  wiese: number[]; schatten: number[]; pfad: number[]; mitte: number[]; platz: number[]; blueten: string[]; grund: number; umland: number;
  stimmung: Stimmung;
}

const TAG: Stimmung = {
  himmelOben: 0x86b4e6, himmelUnten: 0xf2ddb0, nebel: 0xe9d6ac, dichte: 0.012,
  sonne: 0xffd8a0, sonneStaerke: 3.3, sonneVon: [-0.55, 0.62, -0.45],
  oben: 0xb9d2ff, unten: 0x9a7a46, umgebung: 1.05, fackel: 0, belichtung: 1.0,
};
const tag = (s: Partial<Stimmung>): Stimmung => ({ ...TAG, ...s });

const LAUB = [0x6b8e23, 0x4f7a28, 0x7da033, 0x8a9a2b, 0x5f8a34];
const STAMM = [0x6b4a32, 0x7a5638, 0x5a4034, 0x80624a];
const PALME = [0x4a9a48, 0x5fa040, 0x3f8a3a, 0x6ab048];
const BLUMEN = ["#fff3c4", "#ffd24a", "#f2a0c0", "#ffffff", "#e0553a"];

const DOERFER: Record<DorfStil, Dorf> = {
  dorf: {
    kit: "dorf",
    haeuser: [{ m: "dorfhaus1", b: 7.0, t: 5.4, w: 3 }, { m: "dorfhaus2", b: 7.0, t: 5.6, w: 3 }, { m: "dorfhaus3", b: 7.0, t: 5.4, w: 2 }, { m: "dorfhaus4", b: 7.0, t: 5.4, w: 3 }],
    dach: [0xa0402a, 0x8a4a2a, 0xd9b45a, 0xb8642e, 0x6b4a3a],
    baeume: [{ art: "laubbaum", w: 4, h: [7.5, 11], krone: LAUB }, { art: "tanne", w: 1, h: [7, 10], krone: [0x3a6e52, 0x44805c] }],
    dicht: 0.32, busch: [0x4f7a28, 0x6b8e23, 0x3f6a2a], buesche: 0.14, steine: 0.03, stamm: STAMM,
    wiese: [0x7f9a3a, 0x8aa63e, 0x95ac46, 0x6f8f35], schatten: [0x5a7a2e, 0x4f6b2e, 0x66843a], pfad: [0x9a7446, 0xae8650, 0x8a6a40],
    mitte: [0xb8925a, 0xc4a070, 0xa88454], platz: [0xb8a070, 0xc4ac7a, 0xa89060], blueten: BLUMEN, grund: 0x6f8f35, umland: 0x5a7a2e,
    stimmung: TAG,
  },
  savanne: {
    kit: "kulturdorf",
    haeuser: [{ m: "rundhaus1", b: 5.4, t: 5.4, w: 6 }, { m: "rundhaus2", b: 7.6, t: 7.4, w: 1, max: 2, wahr: true }, { m: "speicher1", b: 3.0, t: 3.2, w: 3 }],
    putz: [0xc47a45, 0xd49a46, 0xb8643a, 0xc8884a], dach: [0xa9802f, 0xb8903a, 0x9a7428], tuch: [0xc83c3c, 0x2a2420, 0xd8aa30],
    baeume: [{ art: "baobab", w: 1, h: [7, 9], krone: [0x6b8e23, 0x7da033] }, { art: "laubbaum", w: 3, h: [5, 7], krone: [0x7d8a2c, 0x8a9a3a, 0x96a238] }],
    dicht: 0.12, busch: [0x8a8a3a, 0x7a7a30, 0x9a9440], buesche: 0.1, steine: 0.05, stamm: STAMM, totems: 0.015, kruege: 0.6,
    wiese: [0xb8a04a, 0xc4a850, 0xa8903e, 0xd0b45a], schatten: [0x9a8a3a, 0xa8943e, 0x8a7a34], pfad: [0xb07848, 0xbc8652, 0xa26c40],
    mitte: [0xc49660, 0xcca06a, 0xb88a56], platz: [0xc0945e, 0xcaa068, 0xb48a58], blueten: ["#ffd24a", "#e0553a", "#fff3c4"], grund: 0xb8a04a, umland: 0xa8903e,
    stimmung: tag({ himmelUnten: 0xf6d29a, nebel: 0xf0d0a0, sonne: 0xffc880, sonneStaerke: 3.6, unten: 0xa8703a }),
  },
  praerie: {
    kit: "kulturdorf",
    haeuser: [{ m: "tipi1", b: 4.4, t: 4.2, w: 6 }, { m: "tipi2", b: 5.4, t: 5.2, w: 2 }, { m: "langhaus1", b: 8.4, t: 5.0, w: 2 }, { m: "langhaus2", b: 11.2, t: 5.0, w: 1, max: 1, wahr: true }],
    dach: [0x7a5234, 0x6b4a32], tuch: [0xc83c3c, 0x2f5ab0, 0x2f7a5a, 0xd8aa30],
    baeume: [{ art: "laubbaum", w: 3, h: [7.5, 11], krone: [0xc9a227, 0xd98a1f, 0x8a9a2b, 0xb5541b, 0x6b8e23] }, { art: "tanne", w: 2, h: [8, 12], krone: [0x3a6e52, 0x44805c] }],
    dicht: 0.28, busch: [0x8a9a2b, 0x6b8e23, 0xa8a030], buesche: 0.12, steine: 0.05, stamm: STAMM, totems: 0.03,
    wiese: [0x9aa040, 0xa8a848, 0x8a9a3a, 0xb4a850], schatten: [0x7a8a34, 0x6f7f30, 0x86923a], pfad: [0x9a7446, 0xae8650, 0x8c6a3d],
    mitte: [0xb8935a, 0xa9834f], platz: [0xa89a60, 0xb4a46a, 0x9a8e58], blueten: ["#ffd24a", "#f2a0c0", "#ffffff", "#9a70e0"], grund: 0x9aa040, umland: 0x7a8a34,
    stimmung: tag({ himmelOben: 0x7aa8e0, himmelUnten: 0xf0dcb0, sonne: 0xffc890 }),
  },
  china: {
    kit: "kulturdorf",
    haeuser: [{ m: "hofhaus1", b: 8.6, t: 6.6, w: 3, tuer: "pailou" }, { m: "hofhaus2", b: 8.6, t: 5.4, w: 4 }, { m: "pagode1", b: 5.2, t: 5.6, w: 1, max: 1, wahr: true, tuer: "pailou" }],
    dach: [0xb8442e, 0xd8aa30, 0x2f7a5a, 0xa03a2a],
    baeume: [{ art: "laubbaum", w: 3, h: [7, 10], krone: [0x6b8e23, 0x7da033, 0x5f8a34] }, { art: "tanne", w: 1, h: [6, 9], krone: [0x3a6e52, 0x2f5a44] }],
    dicht: 0.26, busch: [0x4f7a28, 0x6b8e23], buesche: 0.12, steine: 0.06, stamm: STAMM, laternen: 0.02,
    wiese: [0x6f9a3a, 0x7ea844, 0x5f8a34, 0x86a84a], schatten: [0x4f7a2e, 0x5a8434, 0x46702a], pfad: [0xc8a868, 0xd4b474, 0xbc9c5c],
    mitte: [0xd8bc80, 0xc8a868], platz: [0xb8b0a0, 0xc6bfae, 0xa9a292], blueten: ["#f2a0c0", "#ffffff", "#ffd24a", "#e0553a"], grund: 0x6f9a3a, umland: 0x4f7a2e,
    stimmung: tag({ himmelOben: 0x94bce0, himmelUnten: 0xf2e4c4, nebel: 0xe8dcc0, dichte: 0.014 }),
  },
  indien: {
    kit: "kulturdorf",
    haeuser: [
      { m: "flach103", b: 5.8, t: 3.6, w: 2, markise: 2.9 }, { m: "flach113", b: 5.8, t: 3.6, w: 2, markise: 2.9 }, { m: "flach203", b: 5.2, t: 3.8, w: 3, markise: 2.9 },
      { m: "flach204", b: 5.2, t: 5.1, w: 2, markise: 4.2 }, { m: "flach214", b: 5.2, t: 5.1, w: 2, markise: 4.2 },
      { m: "tempel1", b: 6.2, t: 7.0, w: 1, max: 1, wahr: true }, { m: "stufenbrunnen1", b: 5.2, t: 5.0, w: 1, max: 1 },
    ],
    putz: [0xd8688a, 0xd87a2c, 0xdcc088, 0xe0a050, 0x8ab0d8], tuch: [0xc83c3c, 0x2f5ab0, 0xd8aa30, 0x3a9a8a, 0xd8688a],
    baeume: [{ art: "palme", w: 2, h: [5, 7.5], krone: PALME }, { art: "laubbaum", w: 2, h: [8, 11], krone: [0x3f6a2a, 0x4f7a28, 0x5a8434] }],
    dicht: 0.2, busch: [0x4f7a28, 0x6b8e23, 0x8a9a2b], buesche: 0.12, steine: 0.03, stamm: STAMM, kruege: 0.5,
    wiese: [0x8a9a3a, 0x9aa444, 0x7a8a34, 0xa8a848], schatten: [0x6a7a2e, 0x76862f, 0x5f6f2a], pfad: [0xc89a5a, 0xd4a868, 0xbc8a4a],
    mitte: [0xd8b070, 0xe0bc80], platz: [0xd8b070, 0xe0bc80, 0xcca464], blueten: ["#ff9a2a", "#ffd24a", "#f2a0c0", "#e0553a"], grund: 0x8a9a3a, umland: 0x6a7a2e,
    stimmung: tag({ himmelOben: 0x8ab4e4, himmelUnten: 0xf8dcae, nebel: 0xf2d8a8, sonne: 0xffd090, sonneStaerke: 3.5 }),
  },
  japan: {
    kit: "kulturdorf",
    haeuser: [
      { m: "minka1", b: 8.4, t: 6.4, w: 3 }, { m: "minka2", b: 8.4, t: 5.4, w: 3 }, { m: "teehaus1", b: 6.4, t: 5.4, w: 2 },
      { m: "schrein1", b: 6.4, t: 6.4, w: 1, max: 1, wahr: true, tuer: "torii" }, { m: "schrein2", b: 5.4, t: 5.6, w: 1, max: 2, tuer: "torii" },
      { m: "pagode1", b: 5.2, t: 5.6, w: 1, max: 1, wahr: true },
    ],
    dach: [0xd9b45a, 0x7a84a0, 0x6a7290, 0xc8a050],
    baeume: [
      { art: "tanne", w: 3, h: [7, 11], krone: [0x3f7058, 0x4a8060, 0x558a68] },
      { art: "laubbaum", w: 2, h: [6, 8.5], krone: [0xf0a8c0, 0xe890b0, 0xf4c0d0] },
      { art: "laubbaum", w: 1, h: [6, 9], krone: [0xc8402a, 0xd86a2a] },
    ],
    dicht: 0.3, busch: [0x3f6a2a, 0x4f7a28], buesche: 0.12, steine: 0.08, stamm: STAMM, laternen: 0.05,
    wiese: [0x5f8a3a, 0x6a9a44, 0x54803a, 0x74a04a], schatten: [0x46702e, 0x3f6a2a, 0x4f7a34], pfad: [0x948e7e, 0xa09a8a, 0x88826f],
    mitte: [0xa49e8c, 0x9a9482], platz: [0xa8a292, 0xb2ac9a, 0x9c9686], blueten: ["#f4c0d0", "#ffffff", "#f2a0c0"], grund: 0x5f8a3a, umland: 0x46702e,
    stimmung: tag({ himmelOben: 0x9cc4e8, himmelUnten: 0xf4e4d0, nebel: 0xe8e0d8, dichte: 0.015, sonne: 0xfff0dc }),
  },
  orient: {
    kit: "kulturdorf",
    haeuser: [
      { m: "flach103", b: 5.8, t: 3.6, w: 3, markise: 2.9 }, { m: "flach113", b: 5.8, t: 3.6, w: 3, markise: 2.9 }, { m: "flach203", b: 5.2, t: 3.8, w: 2, markise: 2.9 },
      { m: "flach204", b: 5.2, t: 5.1, w: 2, markise: 4.2 }, { m: "flach214", b: 5.2, t: 5.1, w: 2, markise: 4.2 },
      { m: "moschee1", b: 8.2, t: 6.4, w: 1, max: 1, wahr: true }, { m: "stufenbrunnen1", b: 5.2, t: 5.0, w: 1, max: 1 },
    ],
    putz: [0xece4cf, 0xdcc088, 0xe8d8b8, 0xd4b47a], dach: [0x2f5ab0, 0x3a9a8a], tuch: [0xc83c3c, 0x2f5ab0, 0x3a9a8a, 0xd8aa30],
    baeume: [{ art: "palme", w: 1, h: [5.5, 8], krone: PALME }],
    dicht: 0.14, busch: [0x8a9a3a, 0x6b8e23, 0xa8a030], buesche: 0.06, steine: 0.06, stamm: [0x8a6a44, 0x7a5a3a], kruege: 0.5,
    wiese: [0xd4ba84, 0xccb078, 0xdcc290, 0xd0b680], schatten: [0xc09c64, 0xc8a670, 0xb4925a], pfad: [0xc8a870, 0xbc9c62, 0xd0b27c],
    mitte: [0xd8c494, 0xd0bc88], platz: [0xd8c8a0, 0xe0d0aa, 0xccbc94], blueten: ["#e0553a", "#ffd24a"], grund: 0xdcc48c, umland: 0xd2b078,
    stimmung: tag({ himmelOben: 0x7ab0e8, himmelUnten: 0xf8e0b0, nebel: 0xf2dcb0, dichte: 0.01, sonne: 0xfff0d0, sonneStaerke: 3.6, unten: 0xc8a060 }),
  },
  suedsee: {
    kit: "kulturdorf",
    haeuser: [{ m: "stelzenhaus1", b: 6.2, t: 5.6, w: 4 }, { m: "stelzenhaus2", b: 7.6, t: 5.6, w: 3 }, { m: "stelzenhaus3", b: 12.6, t: 6.8, w: 1, max: 1, wahr: true }],
    dach: [0xa9802f, 0x4a9a48, 0xb8903a],
    baeume: [{ art: "palme", w: 4, h: [6, 9], krone: PALME }, { art: "laubbaum", w: 1, h: [7, 10], krone: [0x3f8a3a, 0x4f9a40] }],
    dicht: 0.24, busch: [0x3f8a3a, 0x5fa040, 0x4a9a48], buesche: 0.16, steine: 0.03, stamm: [0x8a6a44, 0x7a5a3a, 0x9a7a50], totems: 0.012,
    wiese: [0x5fa040, 0x6ab048, 0x54943a, 0x78b850], schatten: [0x4a8a34, 0x3f7f2e, 0x54943a], pfad: [0xdcc890, 0xd4be84, 0xe0cc98],
    mitte: [0xe4d4a4, 0xdcc894], platz: [0xe0d0a0, 0xd8c494, 0xe6d6aa], blueten: ["#ff6a8a", "#ffd24a", "#ffffff", "#ff9a2a"], grund: 0x5fa040, umland: 0x4a8a34,
    stimmung: tag({ himmelOben: 0x5aa8f0, himmelUnten: 0xd8f0f0, nebel: 0xd0ecf0, dichte: 0.011, sonne: 0xfff4d8, oben: 0xa8d8ff }),
  },
  reisfeld: {
    kit: "kulturdorf",
    haeuser: [
      { m: "stelzenhaus1", b: 6.2, t: 5.6, w: 4 }, { m: "stelzenhaus2", b: 7.6, t: 5.6, w: 2 }, { m: "speicher1", b: 3.0, t: 3.2, w: 2 },
      { m: "tempel2", b: 5.2, t: 5.4, w: 1, max: 2, wahr: true }, { m: "stufenbrunnen1", b: 5.2, t: 5.0, w: 1, max: 1 },
    ],
    putz: [0xd49a46, 0xece4cf, 0xd8aa30], dach: [0xa9802f, 0x4a9a48, 0x9a7428],
    baeume: [{ art: "palme", w: 2, h: [6, 8.5], krone: PALME }, { art: "laubbaum", w: 2, h: [8, 11], krone: [0x3f8a3a, 0x4f9a40, 0x5fa040] }],
    dicht: 0.3, busch: [0x3f8a3a, 0x5fa040, 0x6ab048], buesche: 0.18, steine: 0.02, stamm: STAMM, kruege: 0.3,
    wiese: [0x5f9a3a, 0x6aa844, 0x7ab84e, 0x54903a], schatten: [0x4a8434, 0x3f7a2e, 0x54903a], pfad: [0xa88450, 0x9a7646, 0xb4905a],
    mitte: [0xb89a64, 0xc4a670], platz: [0xb89a64, 0xc4a670, 0xa88a58], blueten: ["#ff6a8a", "#ffffff", "#ffd24a"], grund: 0x5f9a3a, umland: 0x4a8434,
    stimmung: tag({ himmelOben: 0x7ab4e8, himmelUnten: 0xe8f0d8, nebel: 0xdce8d0, dichte: 0.015, sonne: 0xfff0d0 }),
  },
  steppe: {
    kit: "kulturdorf",
    haeuser: [{ m: "jurte1", b: 4.6, t: 5.0, w: 4 }, { m: "jurte2", b: 5.8, t: 6.2, w: 3 }, { m: "blockhaus1", b: 7.0, t: 4.6, w: 1 }, { m: "blockhaus2", b: 8.4, t: 4.8, w: 1, max: 2 }],
    dach: [0x7a5234, 0x6b4a32], tuch: [0xc83c3c, 0x2f5ab0, 0xd8aa30, 0x2f7a5a],
    baeume: [{ art: "laubbaum", w: 1, h: [6, 8], krone: [0x8a9a2b, 0x9aa83e] }, { art: "tanne", w: 1, h: [6, 9], krone: [0x3a6e52, 0x44805c] }],
    dicht: 0.08, busch: [0x8a8a4a, 0x9a9454, 0x7a7a40], buesche: 0.1, steine: 0.08, stamm: STAMM, totems: 0.012,
    wiese: [0xa8a060, 0xb4aa6a, 0x9a9454, 0xc0b474], schatten: [0x8a8a4a, 0x96944e, 0x7e7e44], pfad: [0x9a8a6a, 0xa89a78, 0x8c7c5e],
    mitte: [0xb0a080, 0xa89878], platz: [0xb0a080, 0xbcae8c, 0xa49474], blueten: ["#ffffff", "#ffd24a", "#a070e0"], grund: 0xa8a060, umland: 0x8a8a4a,
    stimmung: tag({ himmelOben: 0x7aa8e0, himmelUnten: 0xe8e4d0, nebel: 0xe0dcc8, dichte: 0.009, sonne: 0xfff0d8, unten: 0x8a8050 }),
  },
};

/** Grundfläche der Bäume und des Zubehörs (Radius in m, mal Maßstab) */
const FUSS: Record<string, number> = {
  laubbaum1: 0.2, laubbaum2: 0.2, laubbaum3: 0.2, tanne1: 0.22, tanne2: 0.22, palme1: 0.25, palme2: 0.25, baobab1: 3.2,
  steinlaterne1: 0.8, totem1: 1.0, topf1: 0.7, torii1: 1.2, pailou1: 1.5,
};
/** schlankere Stämme bei gleicher Krone (wie die Wälder in welt.ts) */
const SCHMAL: Record<string, number> = { laubbaum: 0.5, palme: 0.6 };

/** Baumteile aus welten.glb (ohne Schneekappen), einmal hergerichtet */
let baumTeile: Record<string, KitTeil> | null = null;
function baumKit(M: Record<string, THREE.BufferGeometry>): Record<string, KitTeil> {
  if (baumTeile) return baumTeile;
  const aus2: Record<string, KitTeil> = {};
  for (const [k, geo] of Object.entries(M)) {
    if (k.endsWith("_schnee")) continue;
    const f = k.endsWith("_stamm") ? SCHMAL[k.replace(/\d+_.*$/, "")] : undefined;
    const g = f ? geo.clone().scale(f, 1, f) : geo;
    g.userData.geteilt = true;
    aus2[k] = { geo: g, glut: false };
  }
  return (baumTeile = aus2);
}

/** Ecken mit Deckkraft (RGBA, gebackene Verdeckung der Weltenwerkstatt) auf RGB: Lambert soll nichts durchscheinend machen */
const ohneAlpha = new Map<string, Record<string, KitTeil>>();
function hausKit(name: string, K: Record<string, KitTeil>): Record<string, KitTeil> {
  const schon = ohneAlpha.get(name);
  if (schon) return schon;
  const aus2: Record<string, KitTeil> = {};
  for (const [k, teil] of Object.entries(K)) {
    const c = teil.geo.getAttribute("color");
    if (!c || c.itemSize !== 4) { aus2[k] = { ...teil, glut: teil.glut || k.endsWith("_licht") }; continue; }
    const g = teil.geo.clone();
    const rgb = new Float32Array(c.count * 3);
    for (let i = 0; i < c.count; i++) { rgb[i * 3] = c.getX(i); rgb[i * 3 + 1] = c.getY(i); rgb[i * 3 + 2] = c.getZ(i); }
    g.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
    g.userData.geteilt = true;
    aus2[k] = { ...teil, geo: g, glut: teil.glut || k.endsWith("_licht") };
  }
  ohneAlpha.set(name, aus2);
  return aus2;
}

export function dorfLandschaft(e: FreiEbene, stil: DorfStil, seed: number): Landschaft | null {
  const D = DOERFER[stil];
  const KH = kit(D.kit), M = weltModelle();
  if (!KH || !M) return null;
  const K: Record<string, KitTeil> = { ...baumKit(M), ...hausKit(D.kit, KH) };
  const r = zufallAus(seed * 17 + 3);
  const g = new THREE.Group();
  const RAND = 8;
  const { t, B } = tiefen(e, RAND, 9);
  const { gelaende, istWasser } = bachGelaende(e, t, B, RAND, seed, e.wasser ? -0.6 : 0, 0);
  const S = D.stimmung;

  // ── Boden: gemalt ──────────────────────────────────────────────────────
  g.add(himmel(S.himmelOben, S.himmelUnten));
  g.add(umland(e, D.umland));
  g.add(boden(e, (ctx, px) => {
    const amWeg = (x: number, y: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => frei(e, x + dx, y + dy));
    striche(ctx, e, px, r, 6, (a, x, y) => (istWasser(x, y) ? [0x2f5a6a, 0x3a6a7a] : a === WAND ? (amWeg(x, y) ? D.wiese : D.schatten) : a === PLATZ ? D.platz : D.pfad));
    // ausgetretene Mitte der Pfade (deckend)
    striche(ctx, e, px, r, 5, (a, x, y) => (a === WEG && !istWasser(x, y) && naheMitte(e, x, y) ? D.mitte : null), 0.9);
    // Blumen am Wegrand und in den Gärten
    for (let y = 0; y < e.h; y++) for (let x = 0; x < e.b; x++) {
      const a = e.art[y * e.b + x];
      if (istWasser(x, y) || r() > (a === WAND ? 0.25 : 0.06)) continue;
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = aus(D.blueten, r);
        ctx.beginPath();
        ctx.arc((x + r()) * px, (y + r()) * px, px * (0.03 + r() * 0.04), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, D.grund, gelaende));
  const wm = wasserFlaeche(e, -0.25, new THREE.MeshPhongMaterial({ color: 0x3a7f96, specular: 0x9fe8f0, shininess: 80, transparent: true, opacity: 0.85 }));
  if (wm) g.add(wm);

  // ── Häuser ─────────────────────────────────────────────────────────────
  const fuss: Record<string, number> = { ...FUSS };
  for (const h of D.haeuser) fuss[h.m] = Math.hypot(h.b, h.t) / 2;
  const auf = kitAufsteller(K, gelaende, fuss);
  /** belegte Felder (Häuser): außerhalb der Karte über einen Schlüssel */
  const belegt = new Set<number>();
  const schluessel = (x: number, y: number) => (y + 64) * 4096 + x + 64;
  const wandFeld = (x: number, y: number) => x < 0 || y < 0 || x >= e.b || y >= e.h || (e.art[y * e.b + x] === WAND && !istWasser(x, y));
  const zaehler = new Map<string, number>();
  const tiefeBei = (x: number, y: number) => t[(y + RAND) * B + x + RAND];

  /** passt ein Haus der Größe b × tf (m) mit der Mitte (cx, cz), Tür in Richtung (dx, dy)? Dann die Felder [x0, y0, x1, y1] */
  const passt = (cx: number, cz: number, b: number, tf: number, dx: number, dy: number): [number, number, number, number] | null => {
    const ex = dx ? tf : b, ez = dx ? b : tf;
    const x0 = Math.floor((cx - ex / 2) / Z), x1 = Math.floor((cx + ex / 2) / Z), y0 = Math.floor((cz - ez / 2) / Z), y1 = Math.floor((cz + ez / 2) / Z);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!wandFeld(x, y)) return null;
    // Gasse zum Nachbarn: quer zur Tür ein Feld Abstand
    const gx = dx ? 0 : 1, gy = dx ? 1 : 0;
    for (let y = y0 - gy; y <= y1 + gy; y++) for (let x = x0 - gx; x <= x1 + gx; x++) if (belegt.has(schluessel(x, y))) return null;
    return [x0, y0, x1, y1];
  };

  const haeuser: { bau: Bau; x: number; z: number; w: number; dx: number; dy: number; tor?: [number, number] }[] = [];
  /**
   * ein Haus an eine Wandkante: seitlich und nach hinten etwas Spiel, bis es auf Wandfeldern steht.
   * Schreine und Pagoden mit Tor bekommen einen Vorhof auf ihrem Grund: Das Tor steht dort, nicht auf dem Pfad.
   */
  const baueAn = (k: WandKante, bau: Bau): boolean => {
    const quer = [0, -1, 1, -2, 2], zurueck = [0, 1, 2];
    const hof = bau.tuer && r() < 0.85 ? VORHOF : 0, breit = hof ? Math.max(bau.b, 6.2) : bau.b;
    for (const zb of zurueck) for (const q of quer) {
      const ab = 0.25 + zb * Z, seit = q * Z * 0.5;
      const gx = k.x - k.dx * (ab + (bau.t + hof) / 2) + (k.dx ? 0 : seit), gz = k.z - k.dy * (ab + (bau.t + hof) / 2) + (k.dy ? 0 : seit);
      const f = passt(gx, gz, breit, bau.t + hof, k.dx, k.dy);
      if (!f) continue;
      const cx = k.x - k.dx * (ab + hof + bau.t / 2) + (k.dx ? 0 : seit), cz = k.z - k.dy * (ab + hof + bau.t / 2) + (k.dy ? 0 : seit);
      const w = schauNach(k.dx, k.dy);
      const farben: Record<string, number> = {};
      if (D.putz) farben.putz = aus(D.putz, r);
      if (D.dach) farben.dach = aus(D.dach, r);
      if (D.tuch) farben.tuch = aus(D.tuch, r);
      if (!auf.setze(bau.m, cx, cz, w, 1, undefined, farben)) return false;
      for (let y = f[1]; y <= f[3]; y++) for (let x = f[0]; x <= f[2]; x++) belegt.add(schluessel(x, y));
      zaehler.set(bau.m, (zaehler.get(bau.m) ?? 0) + 1);
      const tor: [number, number] | undefined = hof ? [k.x - k.dx * (ab + hof * 0.45) + (k.dx ? 0 : seit), k.z - k.dy * (ab + hof * 0.45) + (k.dy ? 0 : seit)] : undefined;
      haeuser.push({ bau, x: cx, z: cz, w, dx: k.dx, dy: k.dy, tor });
      return true;
    }
    return false;
  };
  const waehle = (liste: Bau[]): Bau | null => {
    const offen = liste.filter(h => !h.max || (zaehler.get(h.m) ?? 0) < h.max);
    const summe = offen.reduce((s, h) => s + h.w, 0);
    let z = r() * summe;
    for (const h of offen) if ((z -= h.w) <= 0) return h;
    return offen[0] ?? null;
  };

  const kanten = wandKanten(e, a => a === PLATZ).filter(k => {
    const vx = Math.floor(k.x / Z + k.dx * 0.5), vy = Math.floor(k.z / Z + k.dy * 0.5);
    return !istWasser(vx, vy) && e.art[vy * e.b + vx] !== WAND;
  });
  for (let i = kanten.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [kanten[i], kanten[j]] = [kanten[j], kanten[i]]; }
  // Wahrzeichen zuerst, an den Lichtungen
  for (const bau of D.haeuser.filter(h => h.wahr)) {
    for (let n = 0; n < (bau.max ?? 1); n++) for (const k of kanten.filter(k2 => k2.halle)) if (baueAn(k, bau)) break;
  }
  // dann die Wohnhäuser: an jeder Kante ein Versuch, große zuerst nachgeben auf kleinere
  const wohn = D.haeuser.filter(h => !h.wahr);
  for (const k of kanten) {
    if (r() > 0.85) continue;
    const bau = waehle(wohn);
    if (!bau || baueAn(k, bau)) continue;
    const klein = wohn.filter(h => h.b * h.t < bau.b * bau.t && (!h.max || (zaehler.get(h.m) ?? 0) < h.max)).sort((a, b) => a.b * a.t - b.b * b.t)[0];
    if (klein) baueAn(k, klein);
  }

  // ── Zubehör vor den Häusern ──────────────────────────────────────────────
  for (const h of haeuser) {
    const vx = Math.sin(h.w), vz = Math.cos(h.w), sx = vz, sz = -vx;   // vorn und zur Seite
    const vorn = (ab: number, seite: number): [number, number] => [h.x + vx * ab + sx * seite, h.z + vz * ab + sz * seite];
    if (h.bau.markise && r() < 0.55) {
      const [x, z] = vorn(h.bau.markise / 2, 0);
      auf.setze("flachmarkise1", x, z, h.w, 1, undefined, { tuch: aus(D.tuch ?? [0xc83c3c], r) });
    }
    if (D.kruege && r() < D.kruege) {
      const [x, z] = vorn(h.bau.t / 2 + 0.1, (r() < 0.5 ? -1 : 1) * (h.bau.b / 2 - 0.7));
      auf.setze("topf1", x, z, r() * Math.PI * 2);
    }
    if (h.tor) {
      auf.setze(h.bau.tuer === "torii" ? "torii1" : "pailou1", h.tor[0], h.tor[1], h.w, 1, undefined, { dach: 0x2f7a5a });
      // Steinlaternen zu beiden Seiten des Wegs zum Schrein
      if (h.bau.tuer === "torii") for (const s of [-1, 1]) auf.setze("steinlaterne1", h.tor[0] + vx * 1.1 + sx * s * 1.7, h.tor[1] + vz * 1.1 + sz * s * 1.7, h.w);
    }
  }

  // ── Bäume, Büsche, Steine, Laternen ───────────────────────────────────
  const nahHaus = (x: number, y: number, um: number) => {
    for (let dy = -um; dy <= um; dy++) for (let dx = -um; dx <= um; dx++) if (belegt.has(schluessel(x + dx, y + dy))) return true;
    return false;
  };
  const dreh = () => r() * Math.PI * 2;
  const baumSumme = D.baeume.reduce((s, b) => s + b.w, 0);
  for (let Y = 0; Y < B; Y++) for (let X = 0; X < B; X++) {
    const x = X - RAND, y = Y - RAND, d = t[Y * B + X];
    if (d < 2 || istWasser(x, y) || nahHaus(x, y, 1) || r() > (d === 2 ? D.dicht * 0.5 : D.dicht)) continue;
    let z = r() * baumSumme, baum = D.baeume[0];
    for (const b of D.baeume) if ((z -= b.w) <= 0) { baum = b; break; }
    const wx = (x + 0.2 + r() * 0.6) * Z, wz = (y + 0.2 + r() * 0.6) * Z;
    const h = baum.h[0] + r() * (baum.h[1] - baum.h[0]);
    if (baum.art === "baobab") {
      if (auf.frei(wx, wz, FUSS.baobab1)) auf.setze("baobab1", wx, wz, dreh(), h / 8.4);
      continue;
    }
    const modell = `${baum.art}${1 + Math.floor(r() * (baum.art === "laubbaum" ? 3 : 2))}`;
    const breit = h * (baum.art === "tanne" ? 0.58 : 0.85) * (0.9 + r() * 0.2);
    if (!auf.frei(wx, wz, 1.6)) continue;
    auf.setze(modell, wx, wz, dreh(), new THREE.Vector3(breit, h, breit), -0.08,
      { stamm: hell(aus(D.stamm, r), r), krone: hell(aus(baum.krone, r), r) });
  }
  for (let y = 0; y < e.h; y++) for (let x = 0; x < e.b; x++) {
    if (tiefeBei(x, y) !== 1 || istWasser(x, y) || belegt.has(schluessel(x, y))) continue;
    const wx = (x + 0.2 + r() * 0.6) * Z, wz = (y + 0.2 + r() * 0.6) * Z;
    const zumWeg = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => frei(e, x + dx, y + dy));
    if (zumWeg && D.laternen && r() < D.laternen && auf.frei(wx, wz, 1)) {
      auf.setze("steinlaterne1", (x + 0.5 + zumWeg[0] * 0.25) * Z, (y + 0.5 + zumWeg[1] * 0.25) * Z, schauNach(zumWeg[0], zumWeg[1]));
      continue;
    }
    if (zumWeg && D.totems && r() < D.totems && auf.frei(wx, wz, 1.4)) {
      auf.setze("totem1", (x + 0.5) * Z, (y + 0.5) * Z, schauNach(zumWeg[0], zumWeg[1]));
      continue;
    }
    if (r() < D.buesche) {
      const breit = 1.3 + r() * 1.2;
      auf.setze(`busch${1 + Math.floor(r() * 2)}`, wx, wz, dreh(), new THREE.Vector3(breit, 0.8 + r() * 0.6, breit), -0.05, { krone: hell(aus(D.busch, r), r) });
    } else if (r() < D.steine) {
      const s = 0.5 + r() * 0.6;
      auf.setze(`fels${1 + Math.floor(r() * 3)}`, wx, wz, dreh(), new THREE.Vector3(s * 1.2, s * 0.8, s), -0.1, { stein: hell(0x9a948a, r) });
    }
  }

  // je Teil eine InstancedMesh: Lichter leuchten, Wasser im Brunnen glänzt
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glut = glutStoff(1.6);
  const brunnen = new THREE.MeshPhongMaterial({ color: 0x3a7f96, specular: 0x9fe8f0, shininess: 80, emissive: 0x0f3a44 });
  auf.fertig(g, (k, teil) => (teil.glut ? glut : k.endsWith("_wasser") ? brunnen : lit),
    (k, teil) => !teil.glut && !/_wasser$/.test(k) && !/^(busch|fels|topf|steinlaterne)/.test(k));

  // Pollen und Staub im Sonnenlicht
  const luft = schweben(e, r, { farben: [0xfff2c0, 0xffe08a, 0xffffff], anzahl: 180, groesse: 0.08, fall: 0.05, hoehe: 5, leuchtet: true });
  g.add(luft.punkte);

  // Häuser stehen auf den Wandfeldern: Die Kamera bleibt davor
  return { gruppe: g, wandHoehe: 99, stimmung: S, takt: luft.takt };
}

const frei = (e: FreiEbene, x: number, y: number) => x >= 0 && y >= 0 && x < e.b && y < e.h && e.art[y * e.b + x] !== WAND;

/** Farbe mit etwas Streuung in der Helligkeit */
const hell = (f: number, r: () => number) => new THREE.Color(f).multiplyScalar(0.88 + r() * 0.24);

/** Wegfeld mit freien Nachbarn ringsum: Mitte des Pfads (dort ist die Erde ausgetreten) */
function naheMitte(e: FreiEbene, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= e.b || ny >= e.h || e.art[ny * e.b + nx] === WAND || e.wasser?.[ny * e.b + nx]) return false;
  }
  return true;
}
