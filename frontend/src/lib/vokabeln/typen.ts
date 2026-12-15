/**
 * Vokabeltrainer: Datentypen.
 *
 * Ordnung: Sprache → Lehrwerk → Kapitel. Ein Kapitel bringt Wörter, Grammatik und
 * Übungssätze mit; das Wörterbuch eines Kapitels ist die Summe aller Kapitel davor
 * (siehe woerterbuch.ts). Gedächtnis und Zeitplanung stehen in gedaechtnis.ts.
 */

export type Art = "nomen" | "verb" | "adjektiv" | "adverb" | "phrase" | "sonstiges";
export const ARTEN: Art[] = ["nomen", "verb", "adjektiv", "adverb", "phrase", "sonstiges"];

export type Eintrag = {
  id: string;
  fremd: string;
  /** Mehrere Übersetzungen sind möglich, alle zählen als richtig. */
  deutsch: string[];
  art: Art;
  /** Artikel der Fremdsprache (le, la, el …) – nur bei Nomen. */
  artikel: string;
  /** Weitere Formen (Plural, Stammformen …), zählen für die »Unbekannt«-Prüfung. */
  formen: string[];
  bsp: string;
  bspDeutsch: string;
  /** Eselsbrücke der Lehrkraft. */
  hilfe: string;
};

export type LueckenTyp = "form" | "wahl" | "wort";
export const LUECKEN_TYPEN: LueckenTyp[] = ["form", "wahl", "wort"];

export type Luecke = {
  nr: number;
  antwort: string;
  alternativen: string[];
  /** Grundform als Hilfe neben der Lücke (go → went). */
  lemma: string;
  typ: LueckenTyp;
  /** Grammatikthema für die Auswertung, z. B. »simple-past-unregelmaessig«. */
  kategorie: string;
  /** Typische Fehlformen, die als falsche Auswahl erscheinen. */
  ablenker: string[];
};

export type Satzaufgabe = {
  id: string;
  /** Text mit {{1}}, {{2}} … als Platzhalter der Lücken. */
  satz: string;
  uebersetzung: string;
  luecken: Luecke[];
};

export type Grammatik = { id: string; name: string; beispiel: string };

export type Kapitel = {
  nr: number;
  titel: string;
  grammatik: Grammatik[];
  eintraege: Eintrag[];
  saetze: Satzaufgabe[];
  /** Zusätzlich bekannte Wörter (Eigennamen, Grundwörter), nur für die Unbekannt-Prüfung. */
  bekannt: string[];
};

/** Was der Server je Kapitel speichert (ohne Nummer und Titel). */
export type KapitelInhalt = Omit<Kapitel, "nr" | "titel">;

export type Lehrwerk = {
  titel: string;
  sprache: string;
  jahrgang: number | null;
  kapitel: Kapitel[];
};

export type Sprache = {
  code: string;
  name: string;
  icon: string;
  /** Sprachcode der Sprachausgabe im Browser (en-GB …). */
  stimme: string;
  sonderzeichen: string[];
  artikel: string[];
  /** Eigennamen und Wörter, die immer als bekannt gelten (z. B. »I« zählt über Wörterbuch, nicht hier). */
  immerBekannt: string[];
  kategorien: { id: string; name: string }[];
};

/** Wie eine Spur im Lernstand heißt: fd = fremd→deutsch, df = deutsch→fremd, g = Lücke im Satz. */
export type Richtung = "fd" | "df";
export const spurId = (eintragId: string, r: Richtung): string => `${eintragId}.${r}`;
export const lueckenSpurId = (satzId: string, nr: number): string => `${satzId}.g${nr}`;
