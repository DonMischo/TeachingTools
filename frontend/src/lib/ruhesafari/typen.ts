/**
 * Ruhe-Safari: gemeinsames Datenmodell für Szenen, Tiere und Einstellungen.
 *
 * Eine Szene und ihre Tiere sind reine Daten. Ein Stil (SVG, Pixel) ist nur ein
 * anderer Satz Bilder plus Zeichner für dieselben Daten. Die Logik
 * (logik.ts) kennt weder Stil noch Bilder.
 */

export type Seltenheit = "haeufig" | "ungewoehnlich" | "selten" | "episch";

/** von häufig nach episch */
export const SELTENHEITEN: Seltenheit[] = ["haeufig", "ungewoehnlich", "selten", "episch"];
export const SELTENHEIT_NAME: Record<Seltenheit, string> = {
  haeufig: "Häufig", ungewoehnlich: "Ungewöhnlich", selten: "Selten", episch: "Episch",
};
export const SELTENHEIT_ZEICHEN: Record<Seltenheit, string> = { haeufig: "", ungewoehnlich: "◆", selten: "✨", episch: "🌟" };

/** Chance je Stufe für ein neues Tier (0–1); der Rest ist häufig. */
export type Chancen = { ungewoehnlich: number; selten: number; episch: number };

/** Wie ein Tier in Ruhe »lebt«. Der Zeichner setzt das je Stil um. */
export type Ruheanimation = "wippen" | "atmen" | "schwimmen" | "schweben" | "flattern" | "schnuppern";

export interface Tier {
  id: string;
  name: string;
  seltenheit: Seltenheit;
  /** Wo es auftauchen darf, Anteile der Bühne (0 = links/oben, 1 = rechts/unten), Fußpunkt des Tiers. */
  ort: { x: [number, number]; y: [number, number] };
  /** Höhe als Anteil der Bühnenhöhe (Vektor-Stil; Pixel-Sprites haben ihre eigene Größe). */
  groesse: number;
  ruhe: Ruheanimation;
  /** Ein Satz für die Tiersammlung. */
  info: string;
}

export interface Szene {
  id: string;
  name: string;
  icon: string;
  beschreibung: string;
  tiere: Tier[];
}

/** Ein Tier, das gerade in der Szene steht. */
export interface Sichtung {
  /** laufende Nummer, eindeutig je Sitzung (für React-Schlüssel und Animationen) */
  nr: number;
  tierId: string;
  x: number;
  y: number;
  /** schaut nach links statt nach rechts */
  gespiegelt: boolean;
  /** Zeitstempel (ms) des Auftauchens */
  seit: number;
}

export type Lautstaerkeziel = "stumm" | "einzel" | "partner";

/** Ziel einer Phase: ein Vorgabe-Name oder ein eigener Pegel (0–100). */
export type Ziel = Lautstaerkeziel | number;

export interface Phase {
  name: string;
  /** null = ohne Zeitlimit */
  minuten: number | null;
  ziel: Ziel;
}

export interface PhasenVorlage {
  name: string;
  phasen: Phase[];
}

export type ZuLautVerhalten = "weglaufen" | "pause";
export type ZeitModus = "uhr" | "ruhe";
export type Stil = "svg" | "pixel";
export type ZeitAnzeige = "bogen" | "himmel";

export interface Einstellungen {
  version: 1;
  szene: string;
  stil: Stil;
  /** Pixel-Stil: 1 = grob (160 × 90), 2 = mittel, 4 = fein (640 × 360) */
  pixelStufe: 1 | 2 | 4;
  /** Dauer der Stillarbeit ohne Phasen; null = ohne Zeitlimit */
  minuten: number | null;
  ziel: Ziel;
  /** Phasen statt einer einzigen Dauer */
  phasenAn: boolean;
  phasen: Phase[];
  vorlagen: PhasenVorlage[];
  /** dB, auf den gemessenen Pegel addiert: höher = reagiert früher */
  empfindlichkeit: number;
  /** Ruhepegel des Raums aus der Kalibrierung; null = feste Vorgaben */
  kalibrierung: number | null;
  karenzS: number;
  erholungS: number;
  ersteTierMinS: number;
  ersteTierMaxS: number;
  tierAbstandS: number;
  /** Chance je Seltenheitsstufe für ein neues Tier */
  chancen: Chancen;
  zuLaut: ZuLautVerhalten;
  nachsicht: { an: boolean; anzahl: number; fensterMin: number };
  zeitModus: ZeitModus;
  zeitAnzeige: ZeitAnzeige;
  digitaleZeit: boolean;
  endTon: { an: boolean; lautstaerke: number };
  nacht: boolean;
  sammlung: boolean;
  /** Lautstärke mit Grenze sichtbar in der Szene (aus = nur Tiere und Wolken) */
  pegelAnzeige: boolean;
  beamerModus: boolean;
  /** Start erst nach so vielen Minuten (0 = sofort) */
  startInMin: number;
  mikrofonId: string | null;
  /** Störgeräusche: Bandfilter, Grundrauschen abziehen, Rauschunterdrückung des Browsers */
  rauschfilter: { band: "aus" | "brummen" | "sprache"; grundrauschen: boolean; browser: boolean };
  /** TT-Anbindung, alles aus bis die Lehrkraft es einschaltet */
  tt: { erfolge: boolean; verlauf: boolean; punkte: { an: boolean; abMinuten: number; punkte: number } };
}
