import type { FC } from "react";

/**
 * Bildersatz einer Szene im Vektor-Stil.
 *
 * Bühne: 1600 × 900. Tiere: je ein Bild in einem Kasten 100 × 100, Blick nach
 * rechts, Fußpunkt unten in der Mitte (50 | 100). Der Zeichner skaliert,
 * spiegelt und bewegt sie.
 */
export interface SvgSzene {
  /** Himmel oben/unten bei Tag und Nacht (Verlauf) */
  himmel: { tag: [string, string]; nacht: [string, string] };
  /** wo Sonne und Mond laufen: Höhe am Rand und im Scheitel */
  bogen: { rand: number; scheitel: number };
  /** Land, Wasser, Bäume — hinter den Tieren (oder `bild`) */
  Hintergrund?: FC<{ nacht: boolean }>;
  /** gerendertes Landschaftsbild mit durchsichtigem Himmel (public/…), statt Hintergrund */
  bild?: { tag: string; nacht: string };
  /** vor den Tieren (Grasbüschel, Korallen) */
  Vordergrund?: FC<{ nacht: boolean }>;
  /** unter Wasser: kein Himmel, die Zeit zeigt ein Lichtfleck an der Oberfläche, Lärm trübt das Wasser */
  unterWasser?: boolean;
  /** Farbe der Wolken, wenn es zu laut wird */
  wolke: string;
  /** je Tier ein Bild; `flucht` bekommen Bilder, die beim Weglaufen anders aussehen (Fabelwesen-Bögen) */
  tiere: Record<string, FC<{ flucht?: boolean }>>;
}
