/** Formen der kleinen Abfragemaschine: Tabellen, Baum einer Abfrage, Ergebnis. */
export type Wert = string | number | null;
export type SpaltenArt = "zahl" | "text" | "zeit";
export type Spalte = {
  name: string; art: SpaltenArt;
  /** Primärschlüssel: jede Zeile hat einen eigenen Wert */ schluessel?: boolean;
  /** Fremdschlüssel: zeigt auf den Schlüssel einer anderen Tabelle */ zeigtAuf?: string;
};
export type Zeile = Record<string, Wert>;
export type Tabelle = { name: string; spalten: Spalte[]; zeilen: Zeile[] };
export type Datenbank = { tabellen: Tabelle[] };

export type Funktion = "COUNT" | "MIN" | "MAX" | "AVG" | "SUM";
export type Vergleich = "=" | "<>" | "<" | "<=" | ">" | ">=";
export type Ausdruck =
  | { art: "spalte"; tabelle?: string; name: string; pos: number }
  | { art: "wert"; wert: Wert; pos: number }
  | { art: "vergleich"; op: Vergleich; links: Ausdruck; rechts: Ausdruck; pos: number }
  | { art: "zwischen"; x: Ausdruck; von: Ausdruck; bis: Ausdruck; pos: number }
  | { art: "in"; x: Ausdruck; werte: Ausdruck[]; pos: number }
  | { art: "wie"; x: Ausdruck; muster: Ausdruck; pos: number }
  | { art: "leer"; x: Ausdruck; pos: number }
  | { art: "und" | "oder"; teile: Ausdruck[]; pos: number }
  | { art: "nicht"; x: Ausdruck; pos: number }
  | { art: "funktion"; name: Funktion; x: Ausdruck | null; einzeln: boolean; pos: number };

export type Quelle = { tabelle: string; name: string; pos: number };
export type Auswahl = {
  befehl: "SELECT"; einzeln: boolean;
  /** null = alle Spalten (*) */ felder: { x: Ausdruck; name?: string }[] | null;
  von: Quelle; dazu: { quelle: Quelle; auf: Ausdruck }[];
  wo: Ausdruck | null; gruppe: Ausdruck[]; haben: Ausdruck | null;
  ordnung: { x: Ausdruck; ab: boolean }[]; grenze: number | null;
};
export type Aenderung =
  | { befehl: "INSERT"; tabelle: Quelle; spalten: { name: string; pos: number }[] | null; reihen: Ausdruck[][] }
  | { befehl: "UPDATE"; tabelle: Quelle; setze: { name: string; pos: number; x: Ausdruck }[]; wo: Ausdruck | null }
  | { befehl: "DELETE"; tabelle: Quelle; wo: Ausdruck | null };
export type Befehl = Auswahl | Aenderung;

export type ErgebnisZeile = {
  werte: Wert[];
  /** Woraus die Zeile entstand: je Tabelle die Nummern der Datensätze */ herkunft: Record<string, number[]>;
  /** So viele verbundene Zeilen stecken darin (ohne GROUP BY immer 1) */ anzahl: number;
  /** Werte, nach denen sortiert wurde */ rang: Wert[];
};
export type Ergebnis = { art: "auswahl"; befehl: Auswahl; spalten: string[]; zeilen: ErgebnisZeile[]; gruppiert: boolean };
export type Geaendert = { art: "aenderung"; befehl: Aenderung; anzahl: number; db: Datenbank };

/** Ein Fehler, den Lernende lesen: ein deutscher Satz und die Stelle im Text. */
export class SqlFehler extends Error {
  constructor(text: string, readonly pos: number = 0) { super(text); this.name = "SqlFehler"; }
}
