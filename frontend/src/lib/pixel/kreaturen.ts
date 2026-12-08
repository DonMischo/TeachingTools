/**
 * Fabelwesen aus KI-Tilesheets, aufbereitet von scripts/ruhesafari/kreaturen.py:
 * je Wesen ein Bogen public/pixel/kreaturen/<id>.png (4 × 4 Bilder à 64 × 64,
 * Zeilen: ruhig, bewegen, Aktion, ausruhen). Die Liste ist klein und gebündelt,
 * die Bilder lädt erst, wer sie braucht (Pixel-Studio, Ruhe-Safari).
 */
import DATEN from "./kreaturen.json";
import { neuesProjekt, type Projekt } from "./dokument";
import type { Seltenheit } from "@/lib/ruhesafari/typen";

export interface Kreatur {
  id: string;
  name: string;
  /** Ruhe-Safari-Szene; null = nur Bibliothek */
  gruppe: string | null;
  seltenheit: Seltenheit;
  info: string;
  /** Zeile der Fußlinie im 64er-Bild */
  fuss: number;
  fliegt?: boolean;
  /** Figur schaut im Bogen nach links (sonst nach rechts oder nach vorn) */
  links?: boolean;
  /** Figurgröße in Bogenpixeln (Höhe, bei langen Wesen 0,7 × Breite) */
  mass: number;
  /** Größe auf der Ruhe-Safari-Bühne als Anteil der Bühnenhöhe (Irrlicht 0,05 … Drache 0,36) */
  groesse: number;
  /** < 1: eigener, kleiner gezeichneter Bühnenbogen (kreaturBuehne), Figur um diesen Faktor kleiner */
  buehne?: number;
  /** Fußzeile im Bühnenbogen */
  buehneFuss?: number;
}

export const KREATUR_SEITE = 64;
export const KREATUREN = DATEN.kreaturen as Kreatur[];
export const KREATUR_GRUPPEN = DATEN.gruppen as Record<string, string>;
/** Namen der vier Zeilen eines Bogens */
export const KREATUR_ZEILEN = DATEN.zeilen as string[];
/** Dauer je Bild in ms je Zeile: ruhig langsam, bewegen flott, ausruhen gemächlich */
export const ZEILEN_MS = [260, 120, 150, 420];

export const kreaturBild = (id: string) => `/pixel/kreaturen/${id}.png`;
/** Bühnenbogen: gleiches Raster, Figur kleiner gezeichnet (nur wenn Kreatur.buehne gesetzt ist) */
export const kreaturBuehne = (id: string) => `/pixel/kreaturen/buehne/${id}.png`;
export const kreaturMit = (id: string) => KREATUREN.find(k => k.id === id);

/** Bild k (0–15) im Bogen: Spalte, Zeile */
export const bildOrt = (k: number) => ({ x: (k % 4) * KREATUR_SEITE, y: Math.floor(k / 4) * KREATUR_SEITE });

/**
 * Bogen (256 × 256 RGBA) → Pixel-Studio-Projekt: 16 Bilder, je Zeile ein Tag mit eigener Dauer.
 * Die Palette sind genau die Farben des Bogens.
 */
export function kreaturProjekt(name: string, rgba: Uint8ClampedArray, breite = KREATUR_SEITE * 4): Projekt {
  const S = KREATUR_SEITE;
  const farben: string[] = [];
  const nr = new Map<number, number>();
  const hex = (r: number, g: number, b: number) => "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");
  const p = neuesProjekt(S, S, []);
  const id = p.ebenen[0].id;
  p.ebenen[0].name = name;
  p.bilder = [];
  p.zellen[id] = [];
  p.tags = [];
  for (let k = 0; k < 16; k++) {
    const { x: ox, y: oy } = bildOrt(k);
    const z = new Uint8Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = ((oy + y) * breite + ox + x) * 4;
      if (rgba[i + 3] < 128) continue;
      const schluessel = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
      let w = nr.get(schluessel);
      if (w === undefined) {
        farben.push(hex(rgba[i], rgba[i + 1], rgba[i + 2]));
        w = farben.length;
        nr.set(schluessel, w);
      }
      z[y * S + x] = w;
    }
    p.bilder.push({ dauer: ZEILEN_MS[Math.floor(k / 4)] });
    p.zellen[id].push(z);
  }
  KREATUR_ZEILEN.forEach((t, r) => p.tags.push({ name: t, von: r * 4, bis: r * 4 + 3 }));
  p.palette = farben;
  return p;
}

/** Im Browser: Bogen laden und als Projekt bauen. */
export async function ladeKreaturProjekt(k: Kreatur): Promise<Projekt> {
  const bild = new Image();
  bild.src = kreaturBild(k.id);
  await bild.decode();
  const c = document.createElement("canvas");
  c.width = bild.naturalWidth;
  c.height = bild.naturalHeight;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(bild, 0, 0);
  return kreaturProjekt(k.name, ctx.getImageData(0, 0, c.width, c.height).data, c.width);
}
