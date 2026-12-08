/**
 * Bildersatz einer Szene im Pixel-Stil.
 *
 * Bühne: 160 × 90 Pixel, hochskaliert mit image-rendering: pixelated.
 * Sprites: Zeilen aus Zeichen, je Zeichen eine Farbe der Szenen-Palette,
 * ».« = durchsichtig. Blick nach rechts, Fußpunkt unten in der Mitte.
 */
export type Palette = Record<string, string>;

export interface PixelSzene {
  /** begrenzte Palette der Szene (Tiere) */
  palette: Palette;
  /** Himmel/Wasser oben und unten, Tag und Nacht */
  himmel: { tag: [string, string]; nacht: [string, string] };
  bogen: { rand: number; scheitel: number };
  /** zeichnet Land, Bäume usw. auf die 160 × 90 Fläche */
  hintergrund?: (ctx: CanvasRenderingContext2D, nacht: boolean) => void;
  /** gerendertes Landschaftsbild (durchsichtiger Himmel), wird auf 160 × 90 verkleinert */
  bild?: { tag: string; nacht: string };
  vordergrund?: (ctx: CanvasRenderingContext2D, nacht: boolean) => void;
  /** unter Wasser: Lichtfleck an der Oberfläche statt Sonne, trübes Wasser statt Wolken */
  unterWasser?: boolean;
  wolke: string;
  tiere: Record<string, string[]>;
  /** Zeilen eines Sprites unterhalb der Füße (Schwanz hängt unter den Ast) */
  fuss?: Record<string, number>;
}

export const PB = 160;
export const PH = 90;
