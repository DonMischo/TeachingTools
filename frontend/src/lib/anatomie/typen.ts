/**
 * Datenformat der Sim »Anatomie« (docs/plan-anatomie.md, Abschnitt 3).
 *
 * Ein `Teil` ist ein benannter Körperteil. Links und rechts teilen sich einen Eintrag (`anzahl: 2`);
 * welche Seite gemeint ist, steht erst im Bild (`TeilImBild`). Alles, was man sieht, hat einen Eintrag.
 */
export type System =
  | "skelett" | "muskeln" | "sinne" | "nerven" | "gefaesse" | "atmung" | "verdauung"
  | "harnwege" | "hormone" | "lymphe" | "fortpflanzung" | "haut";

/** Schicht, in der das Teil zu sehen ist (von außen nach innen). */
export type Ebene = "haut" | "muskeln" | "tiefe-muskeln" | "organe" | "gefaesse" | "nerven" | "knochen";

export type Region =
  | "schaedel" | "gehoerknoechelchen" | "hals" | "wirbelsaeule" | "brustkorb"
  | "schulter-arm" | "hand" | "becken-bein" | "fuss" | "zaehne" | "auge" | "ohr" | "gehirn"
  | "gesicht" | "rumpf" | "ruecken" | "haut";

/** Ab dieser Klasse steht das Teil von selbst am Bild. Antippen kann man es immer. */
export type Klasse = 6 | 8 | 10;

export type Teil = {
  /** Kennung, kebab-case ohne Umlaute; bei Knochen der lateinische Name (»tibia«, »vertebra-c1«). */
  id: string;
  /** Deutscher Fachname, Einzahl: »Schienbein«. */
  de: string;
  /** Latein nach Terminologia Anatomica: »Tibia«. */
  la: string;
  /** Alltagsname, nur wenn er vom deutschen Namen abweicht: »Kniescheibe« → keiner, »Schulterblatt« → keiner, »Schlüsselbein« → keiner. */
  alltag?: string;
  system: System;
  ebene: Ebene;
  region: Region;
  /** So oft gibt es das Teil im Körper: 1 = in der Mitte, 2 = links und rechts. */
  anzahl: 1 | 2;
  klasse: Klasse;
  /** Ein bis zwei Sätze: Wo liegt es, was tut es? */
  text: string;
  /** Nur bei Muskeln: wo er beginnt (Ursprung), wo er zieht (Ansatz) und was dann passiert. */
  muskel?: { ursprung: string; ansatz: string; bewegung: string };
};

/** Körperseite des Menschen, nicht des Bildes. Von vorn gesehen liegt seine linke Seite rechts im Bild. */
export type Seite = "links" | "rechts";

/** Was hinter einer Nummer im ID-Bild steckt. */
export type TeilImBild = { teil: string; seite?: Seite };

/** Pixelbild mit einer Nummer je Bildpunkt. 0 = nichts, n = `teile[n - 1]`. Zeilenweise, oben links beginnend. */
export type IdBild = {
  breite: number;
  hoehe: number;
  ids: Uint16Array;
  teile: TeilImBild[];
};

/** Fertiges Pixelbild: Farben (RGBA) und Nummern liegen Punkt auf Punkt. */
export type PixelBild = IdBild & {
  farben: Uint8ClampedArray;
  /** 1, wo ein Muskel als Sehne zu sehen ist (nur gerenderte Bilder) */
  sehne?: Uint8Array;
};

/** Frage zum Antippen (components/anatomie/Fragen.tsx) */
export type Frage = {
  frage: string;
  antworten: string[];
  /** Nummer der richtigen Antwort */
  richtig: number;
  /** je Antwort, was daran nicht stimmt; bei der richtigen leer */
  falsch: string[];
  grund: string;
};
