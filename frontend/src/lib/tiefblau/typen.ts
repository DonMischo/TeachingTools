import type { Gas, Mengen, Stoff } from "./stoffe";

/** Alle Zeiten in Sekunden Spielzeit, Mengen in mol, Temperaturen in K, Leistungen in W. */
export type RaumId = string;
export type RaumArt = "schlaf" | "klasse" | "technik" | "garten";
export type GeraetArt = "sensor" | "luefter" | "waescher" | "elektrolyseur" | "tauscher" | "kuehlgeraet" | "kalkofen" | "becken" | "turbine" | "werkbank"
  | "h2tank" | "brennstoffzelle" | "sabatier" | "entsalzer" | "akkubank" | "thermo" | "steuerrechner";
export type Rohstoff = "metall" | "kupfer" | "sand";
export type Teil = "platte" | "rohr" | "glas" | "motor" | "platine";
export type Teile = Partial<Record<Teil, number>>;

export interface Raum {
  id: RaumId;
  art: RaumArt;
  name: string;
  /** Platz in der Zeichnung (Spalte, Zeile). */
  spalte: number;
  zeile: number;
  /** m³ */
  volumen: number;
  luft: Record<Gas, number>;
  temperatur: number;
  /** Wärmespeicher von Wänden und Einrichtung, als Vielfaches der Luft; ohne Angabe der übliche Wert. */
  speicher?: number;
}

export interface Geraet {
  id: string;
  art: GeraetArt;
  raum: RaumId;
  /** Vom Spieler eingeschaltet. */
  an: boolean;
  /** Läuft im letzten Takt wirklich (Regler, Strom und Vorrat erlauben es). */
  laeuft: boolean;
  /** Zustand des Zweipunktreglers. */
  regler: boolean;
  /** Schwellen des Reglers (Anteil O₂ oder °C); nur bei Geräten mit Regler. */
  ein?: number;
  aus?: number;
  /** Wie oft das Gerät angelaufen ist, und ob es daran kaputtging. */
  starts: number;
  defekt: boolean;
  /** Elektrische Leistung im letzten Takt. */
  leistung: number;
  /** Umsatz im letzten Takt, mol/s (Wäscher, Ofen, Becken: CO₂; Elektrolyseur: O₂). */
  umsatz: number;
  gebaut: number;
  /** Zeiten der letzten Starts (nur bei Schaltern, die verschleißen). */
  startzeiten?: number[];
  /** Nur in der Offenen See: wann ein Teil darin bricht, und ob man es schon klappern hört. */
  haelt?: number;
  klappert?: boolean;
}

/** Ein Eintrag der Arbeitsliste. `teile` liegen schon bereit, `getan` sind Arbeitsstunden beim Zusammenbau. */
export type Projekt = { id: string; teile: Teile; getan: number } & (
  | { art: "geraet"; geraet: GeraetArt; raum: RaumId }
  | { art: "raum"; raumart: RaumArt; spalte: number; zeile: number }
  | { art: "vorrat"; teil: Teil });
/** Woran eine Werkbank gerade arbeitet. */
export interface Bank { teil: Teil; getan: number }
/** Was eine Regel des Steuerrechners lesen kann. Luftwerte brauchen einen Sensor im Raum. */
export type Groesse = "akku" | "O2" | "CO2" | "temp" | "stunde" | "kalk" | "essen" | "wasserstoff";
/** `wert` steht in der Einheit, die auch angezeigt wird: %, °C, Uhr oder kg. */
export interface Bedingung { groesse: Groesse; raum?: RaumId; ueber: boolean; wert: number }
/** Solange die Bedingung gilt, ist das Gerät an, sonst aus. */
export interface Regel { geraet: string; a: Bedingung; verbinden?: "und" | "oder"; b?: Bedingung }
/** Lernstunden je Thema; `fertig` ist, was auch verstanden wurde. */
export interface Forschung { thema: string | null; stunden: Record<string, number>; fertig: string[] }
/** Alles, was nur eine Station mit Werkstatt hat. */
export interface Bau {
  /** kg im Lager, und was der Greifarm insgesamt geholt hat */
  roh: Record<Rohstoff, number>;
  geborgen: Record<Rohstoff, number>;
  teile: Teile;
  /** Die Arbeitsliste, das Wichtigste zuerst. */
  projekte: Projekt[];
  baenke: Record<string, Bank | null>;
  /** Vormittags arbeiten statt lernen. */
  vormittags: boolean;
  etappe: number;
  /** Seit wann jedes Ziel der Etappe erfüllt ist. */
  seit: (number | null)[];
  /** In welchen Etappen das Festland helfen musste. */
  hilfen: number[];
  /** Bis dahin ruht die Arbeit. */
  pauseBis: number;
  forschung: Forschung;
  regeln: Regel[];
  /** Jemand ist krank oder erschöpft: So lange geht die Arbeit langsamer. */
  bremse: { bis: number; faktor: number; text: string } | null;
}

export type Ware = "essen" | "kalk" | "wasser" | "metall" | "kupfer" | "sand";
export type Seegang = "ruhig" | "rau" | "wild";
/** Alles, was nur die Offene See hat. */
export interface See {
  saat: number;
  stufe: Seegang;
  /** Was das nächste Boot bringen soll, in Kisten. */
  kisten: Partial<Record<Ware, number>>;
  /** Darf mit dem nächsten Boot jemand einziehen? */
  einladen: boolean;
  /** Ein Funkspruch wartet auf Antwort. */
  frage: { id: string; t: number; bis: number } | null;
  antworten: { id: string; wahl: string; t: number }[];
}

export interface Person { id: string; name: string; farbe: string }

export type EreignisArt = "etappe" | "luft" | "waerme" | "strom" | "stoff" | "bau" | "boot" | "ende";
export interface Ereignis { t: number; art: EreignisArt; schluessel: string; text: string; schwere: 0 | 1 | 2 | 3 }

export interface Messung { t: number; o2: number; co2: number; temp: number }

/** Zeitweise weniger Strom aus dem Kabel; in der Offenen See auch andere Strömung, Kühlung oder kein Boot. */
export interface Stoerung { von: number; bis: number; faktor: number; text: string; name?: string; icon?: string; stroemung?: number; kuehlung?: number; keinBoot?: boolean }
/** Ein Boot, das alle paar Tage Nachschub und eine neue Person bringt. */
export interface Boot { alleTage: number; kg: Partial<Record<LagerStoff, number>>; roh: Record<Rohstoff, number>; hoechstens: number }
export type LagerStoff = Exclude<Stoff, Gas | "H2" | "CH4">;

export interface Zustand {
  auftrag: string;
  t: number;
  raeume: Raum[];
  /** Türen zwischen Räumen. */
  tueren: [RaumId, RaumId][];
  geraete: Geraet[];
  crew: Person[];
  /** Vorräte der ganzen Station, mol. */
  lager: Record<LagerStoff, number>;
  /** Körperreserven der Crew, mol Nahrung: Davon lebt sie, wenn das Lager leer ist. */
  reserve: number;
  /** Was die Station verlassen hat, mol. */
  draussen: { H2: number; CO2: number; CH4: number };
  /** Wasserstoff in den Tanks, mol. */
  wasserstoff: number;
  /** Was Boot, Festland und neue Räume gebracht haben, mol, und die Wärme darin, J. */
  zufuhr: { stoffe: Mengen; waerme: number };
  strom: { versorgung: number; grund: number; akku: number; akkuMax: number; last: number; ausfall: boolean };
  /** Energiebuch in J, seit Beginn. */
  energie: { geliefert: number; nahrung: number; reaktion: number; meer: number; chemisch: number };
  /** Wärmeleitwert der Außenwand je Raum, W/K: Gut gedämmt heißt klein. */
  wand: number;
  material: number;
  naechsteNr: number;
  /** So stark zittert ein Messwert des Reglers (Anteil O₂; °C sind das 200-Fache). 0 = gar nicht. */
  rauschen: number;
  /** Nach so vielen Starts ist ein starker Schalter verschlissen. 0 = nie. */
  startsMax: number;
  stoerungen: Stoerung[];
  boot: Boot | null;
  /** Werkstatt, Arbeitsliste und Etappen; null in den kurzen Aufträgen, dort steht alles sofort. */
  bau: Bau | null;
  /** Nur in der Offenen See. */
  see: See | null;
  ereignisse: Ereignis[];
  /** Warnungen, deren Grund gerade besteht. */
  aktiv: string[];
  /** Verlauf je Raum, ein Eintrag je Stunde. */
  verlauf: Record<RaumId, Messung[]>;
  /** Das Schlechteste, dem die Crew ausgesetzt war. */
  co2Spitze: number;
  o2Tief: number;
  tempSpitze: number;
  /** In den Algenbecken gewachsen, mol. */
  ernte: number;
  /** Unterrichtsstunden bei guter Luft, über alle Personen. */
  lernstunden: number;
  ende: null | "geschafft" | "kapsel";
}

export type Befehl =
  | { t: number; art: "bauen"; geraet: GeraetArt; raum: RaumId }
  | { t: number; art: "abbauen"; id: string }
  | { t: number; art: "schalten"; id: string; an: boolean }
  | { t: number; art: "regeln"; id: string; ein: number; aus: number }
  | { t: number; art: "reparieren"; id: string }
  | { t: number; art: "anbauen"; raumart: RaumArt; spalte: number; zeile: number }
  | { t: number; art: "vorrat"; teil: Teil }
  | { t: number; art: "vorziehen"; id: string }
  | { t: number; art: "absagen"; id: string }
  | { t: number; art: "schicht"; vormittags: boolean }
  | { t: number; art: "forschen"; thema: string }
  | { t: number; art: "verstanden"; thema: string }
  | { t: number; art: "regel"; regel: Regel }
  | { t: number; art: "regelweg"; geraet: string }
  | { t: number; art: "bestellen"; kisten: Partial<Record<Ware, number>>; einladen: boolean }
  | { t: number; art: "antworten"; wahl: string };
