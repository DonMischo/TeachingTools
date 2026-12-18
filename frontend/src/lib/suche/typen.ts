/**
 * Suchwerkstatt: gemeinsame Typen. Das Netz ist erfunden (Domains auf .example), nichts davon gibt es wirklich.
 */
export type Art = "artikel" | "bild" | "video" | "pdf" | "forum" | "shop";
export type Lizenz = "frei" | "geschuetzt" | "unbekannt";
export type Zweck = "erklaeren" | "meinung" | "verkaufen" | "werben";
/** Wie es wirklich um die Seite steht (die Lernenden sehen das erst nach dem Prüfen). */
export type Stand = "ok" | "veraltet" | "falsch";

export type Seite = {
  id: string;
  domain: string;
  pfad: string;
  titel: string;
  text: string;
  /** Ids der Seiten, auf die diese Seite verlinkt. */
  links: string[];
  /** ISO-Datum JJJJ-MM-TT */
  datum: string;
  art: Art;
  lizenz: Lizenz;
  autor: string | null;
  zweck: Zweck;
  stand: Stand;
  /** In der Kindersuche zugelassen. */
  kinder?: boolean;
  /** Bezahlte Anzeige: höchstes Gebot steht oben. */
  anzeige?: { gebot: number };
};

export type Filter = { ab?: string; art?: Art; lizenz?: Lizenz };

/** Vier Stellschrauben des Rankings, je 0 bis 10. */
export type Gewichte = { titel: number; text: number; links: number; frisch: number };
export type Signale = { titel: number; text: number; links: number; frisch: number };

export const url = (s: Pick<Seite, "domain" | "pfad">) => `https://${s.domain}/${s.pfad}`;
