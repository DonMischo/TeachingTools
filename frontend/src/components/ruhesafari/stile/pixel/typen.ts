/**
 * Bildersatz einer Szene im Pixel-Stil.
 *
 * Bühne: 160 × 90 Pixel, hochskaliert mit image-rendering: pixelated.
 * Sprites: Zeilen aus Zeichen, je Zeichen eine Farbe der Szenen-Palette,
 * ».« = durchsichtig. Blick nach rechts, Fußpunkt unten in der Mitte.
 */
import type { AnimFigur } from "./animiert";

export type Palette = Record<string, string>;

export interface PixelSzene {
  /** begrenzte Palette der Szene (Tiere) */
  palette: Palette;
  /** Himmel/Wasser oben und unten, Tag und Nacht */
  himmel: { tag: [string, string]; nacht: [string, string] };
  bogen: { rand: number; scheitel: number };
  /** zeichnet Land, Bäume usw. auf die 160 × 90 Fläche */
  hintergrund?: (ctx: CanvasRenderingContext2D, nacht: boolean) => void;
  /**
   * Feinere Pixelbühne für diese Szene: 3 = 480 × 270. Alles wird weiter in
   * 160 × 90-Koordinaten gezeichnet (Sprites dann 3-fach), nur `bild` liegt in
   * voller Auflösung vor.
   */
  aufloesung?: 1 | 3;
  /** gerendertes Landschaftsbild (durchsichtiger Himmel); passt es genau zur Bühne, bleibt es scharf */
  bild?: { tag: string; nacht: string };
  vordergrund?: (ctx: CanvasRenderingContext2D, nacht: boolean) => void;
  /** unter Wasser: Lichtfleck an der Oberfläche statt Sonne, trübes Wasser statt Wolken */
  unterWasser?: boolean;
  wolke: string;
  tiere: Record<string, string[]>;
  /** animierte Figuren (eigene Palette, Abläufe); in voller Bühnenauflösung gezeichnet */
  animiert?: Record<string, AnimFigur>;
  /** Tier-id → Fabelwesen-Bogen aus lib/pixel/kreaturen (animiert, ersetzt das Sprite; braucht aufloesung 3) */
  boegen?: Record<string, string>;
  /** Zeilen eines Sprites unterhalb der Füße (Schwanz hängt unter den Ast) */
  fuss?: Record<string, number>;
}

export const PB = 160;
export const PH = 90;
