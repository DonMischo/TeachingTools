/**
 * »Tarnung«: gemeinsame Typen und Stellschrauben. Zucht, Jagd und Zeichnung lesen dieselben Werte,
 * damit ein Falter, der nach Zahlen zur Rinde passt, auch auf dem Bild zu ihr passt.
 *
 * Größe, Anzeigedauer und die Kurve in FUND sind geschätzt und noch nicht mit Menschen erprobt
 * (docs/plan-lehrplan-luecken.md, Abschnitt 5, »Main risk«).
 */

/** Musterallel: R (Rindenmuster) ist dominant, r (helle Binde) rezessiv. */
export type Allel = "R" | "r";

/** Diploid: von jedem Gen zwei Allele, eins je Elternteil. */
export interface Genom {
  /** Fünf additive Gene, Allele 0..1: Helligkeit, Helligkeit, Farbton, Zeichnung, Größe */
  additiv: [number, number][];
  muster: [Allel, Allel];
}

/** Was man sieht. Zahlen 0..1. */
export interface Aussehen {
  /** 0 = fast schwarz, 1 = fast weiß */
  hell: number;
  /** 0 = kühles Blaugrau, 1 = warmes Ocker (Blau–Gelb-Achse: auch bei Rot-Grün-Schwäche sichtbar) */
  ton: number;
  /** Kontrast von Marmorierung und Linien: 0 = glatter Flügel, 1 = kräftig gezeichnet */
  zeichnung: number;
  groesse: number;
  /** Auffällige helle Binde, nur bei rr */
  binde: boolean;
}

/** Die Rinde, ausgedrückt in denselben Größen wie ein Falter. */
export const RINDE = { hell: 0.3, ton: 0.35, zeichnung: 0.75 } as const;

/** Solo-Spiel (Tabelle in Abschnitt 5 des Plans: 12 Falter, 4 Blicke, 8 Generationen). */
export const SPIEL = {
  falter: 12,
  blicke: 4,
  generationen: 8,
  /** Zweite Runde »Alle gleich«: kürzer, denn es passiert ja nichts */
  generationenGleich: 4,
  /** Wahrscheinlichkeit je Allel bei der Vererbung */
  mutation: 0.08,
  /** Streuung einer Mutation bei additiven Genen */
  sprung: 0.25,
} as const;

/**
 * Angenommene Fundkurve: je unähnlicher zur Rinde und je größer, desto eher gefunden.
 * Die Gewichte folgen dem gemessenen Kontrast der gemalten Falter gegen die Rinde: Helligkeit und
 * Binde zählen viel, Farbton und Zeichnung wenig. Sonst widerspräche die Auflösung dem, was man sieht.
 */
export const FUND = {
  hell: 2.3, ton: 0.35, zeichnung: 0.3, binde: 0.5, groesse: 0.8,
  steil: 6, versatz: -2.9, min: 0.05, max: 0.95,
} as const;

/** Jagd. Längen als Anteil an √(Breite · Höhe) der Bühne: so ist die Suche auf Handy und Beamer gleich schwer. */
export const JAGD = {
  /** Falter gleichzeitig in einem Ausschnitt */
  jeAusschnitt: 4,
  /** So lange steht ein Ausschnitt */
  zeigeMs: 2800,
  /** Flug zum nächsten Ausschnitt: Die Bewegung verdeckt, wo neue Falter sitzen */
  flugMs: 550,
  /** Spannweite bei groesse = 0 und groesse = 1 */
  spannweite: [0.078, 0.122],
  /** Treffer zählt bis zu diesem Anteil der Spannweite um die Mitte … */
  trefferRadius: 0.55,
  /** … aber mindestens so weit (CSS-Pixel), damit Finger treffen */
  trefferMinPx: 24,
  /** Wildes Tippen: so viele Fehlgriffe in dieser Zeit sperren kurz */
  fehlgriffe: 3, fehlgriffMs: 2500, sperreMs: 1500,
} as const;

export const spannweite = (groesse: number) =>
  JAGD.spannweite[0] + (JAGD.spannweite[1] - JAGD.spannweite[0]) * groesse;
