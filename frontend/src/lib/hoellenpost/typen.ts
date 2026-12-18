/** Typen der Höllenpost: Kanäle, Teufelstricks, Engelsrettungen, Fälle, Apps und der gespeicherte Stand. */

/** Was ein direktes Gespräch trägt und eine Chat-Nachricht verlieren kann. */
export type KanalId = "stimme" | "gesicht" | "rueckfrage" | "zeit" | "kreis";
export type Kanal = { id: KanalId; name: string; icon: string; imGespraech: string; imChat: string };

export type TrickId = "ton" | "gesicht" | "kuerzen" | "zeit" | "gruppe" | "weiterleiten" | "gross" | "haken";
export type Trick = { id: TrickId; name: string; icon: string; kurz: string; fehlt: KanalId };

export type RettungId = "nachfragen" | "tonzeigen" | "anrufen" | "warten" | "privat" | "entschuldigen" | "fragenvorweiter";
export type Rettung = { id: RettungId; name: string; icon: string; kurz: string; regel: string };

export type Drama = 0 | 1 | 2 | 3;

export type Fall = {
  id: string;
  titel: string;
  ort: string;
  von: string;
  an: string;
  /** Was wirklich gemeint ist. */
  lage: string;
  chat: { von: string; text: string }[];
  /** Die Nachricht, die der Teufel angreift. */
  nachricht: string;
  /** So wäre es im direkten Gespräch gelaufen. */
  direkt: string;
  tricks: Partial<Record<TrickId, { ankunft: string; deutung: string; drama: Drama }>>;
  rettungen: Partial<Record<RettungId, { wirkung: string; heilt: TrickId[]; halb?: TrickId[] }>>;
};

export type FaktArt = "zahlt" | "daten" | "alter" | "festhalten" | "mitlesen" | "schutz";
export type Nutzen = "dir" | "firma" | "beiden";
export type Fakt = { id: string; art: FaktArt; frage: string; text: string; nuetzt: Nutzen; warum: string };
export type App = { id: string; name: string; icon: string; spruch: string; fakten: Fakt[] };

export type Urteil = "himmel" | "fegefeuer" | "hoelle";

/** Gespeicherter Stand (localStorage und Konto, Schlüssel hp_modul_hoellenpost). */
export type HoellenStand = {
  /** Aufgaben-Kennungen: stoeren-…, retten-…, tor-… */
  geloest: string[];
  /** Rettungen, die geholfen haben: schalten ihren Regelsatz frei. */
  rettungen: RettungId[];
  /** Gewählte Regeln fürs Plakat (Rettungs-Kennungen, höchstens fünf). */
  gewaehlt: RettungId[];
  /** Eigene Fassungen der Regeln; Schlüssel »eigen« ist die selbst erfundene Regel. */
  texte: Record<string, string>;
  /** Urteil je App mit dem Fakt, der als Grund gewählt wurde. */
  urteile: Record<string, { urteil: Urteil; fakt: string }>;
};

export const LEER_STAND: HoellenStand = { geloest: [], rettungen: [], gewaehlt: [], texte: {}, urteile: {} };
