/**
 * Knall-Duell: Formen, die zwischen Server (api/routers/knallduell.py,
 * api/knallduell_spiel.py) und Geräten hin- und hergehen.
 */

export interface Frage {
  frage: string;
  antworten: string[];
  /** Index der richtigen Antwort (ab 0) oder eine Liste davon — jede zählt. */
  richtig: number | number[];
}

export interface Fragensatz {
  titel: string;
  info?: string;
  fragen: Frage[];
}

export type Richtung = "o" | "u" | "l" | "r";
export type PowerupId = "knaller" | "feuer" | "tempo" | "schild" | "herz";

/** Spiegel von POWERUPS in api/knallduell_spiel.py */
export const POWERUPS: Record<PowerupId, { name: string; icon: string }> = {
  knaller: { name: "Ein Knaller mehr", icon: "💣" },
  feuer: { name: "Größere Reichweite", icon: "🔥" },
  tempo: { name: "Schneller laufen", icon: "👟" },
  schild: { name: "Schild gegen einen Treffer", icon: "🛡️" },
  herz: { name: "Ein Herz mehr", icon: "❤️" },
};

export interface Einstellungen {
  intervall: number;
  antwortzeit: number;
  herzen: number;
  dauer: number;
  pause: boolean;
  kisten: number;
  bot: boolean;
  auto: boolean;
}

export const STANDARD_EINSTELLUNGEN: Einstellungen = {
  intervall: 20, antwortzeit: 15, herzen: 3, dauer: 240, pause: true, kisten: 0.6, bot: true, auto: true,
};

export interface FigurStand {
  key: string;
  name: string;
  x: number;
  y: number;
  herzen: number;
  knaller: number;
  feuer: number;
  tempo: number;
  schild: boolean;
  bot: boolean;
  /** gerade unverwundbar (nach einem Treffer) */
  schutz: boolean;
  /** Felder je Sekunde */
  geschw: number;
  /** Korrekturzähler: ändert er sich, setzt das Gerät die eigene Figur auf diese Lage */
  sprung: number;
  treffer: number;
  richtig: number;
  schneller: number;
}

export interface FrageStand {
  nr: number;
  text: string;
  antworten: string[];
  /** ms bis die Frage abläuft (beim Empfang) */
  rest: number;
  dauer: number;
  /** key → gewählter Index (während der Frage nur die eigene) */
  gegeben: Record<string, number>;
  beantwortet: string[];
  // erst im Ergebnis:
  richtig?: number[];
  sieger?: string | null;
  powerup?: PowerupId | null;
  zeiten?: Record<string, number>;
}

export type Phase = "spiel" | "frage" | "ergebnis" | "ende";

export interface DuellStand {
  typ: "duell";
  id: string;
  du: string | null;
  phase: Phase;
  v: number;
  /** Zeilen: '#' Mauer, '+' Kiste, '.' frei */
  feld: string[];
  figuren: FigurStand[];
  /** [x, y, ms bis zur Zündung, key der Werfenden] */
  knaller: [number, number, number, string][];
  flammen: [number, number][];
  frage: FrageStand | null;
  /** ms Spielzeit bis zum Ende */
  rest: number;
  naechsteFrage: number | null;
  pause: boolean;
  sieger: string | null;
  grund: "besiegt" | "zeit" | "aufgegeben" | "abgebrochen" | null;
}

export interface Stats {
  duelle: number;
  siege: number;
  niederlagen: number;
  unentschieden: number;
  richtig: number;
  falsch: number;
  schneller: number;
  treffer: number;
  /** schnellste richtige Antwort in Sekunden */
  schnellste: number | null;
}

export interface Mitspieler {
  key: string;
  name: string;
  status: "wartet" | "spielt" | "weg";
  duell: string | null;
  stats: Stats;
}

export interface Uebersicht {
  laeuft: boolean;
  runde: number;
  einst: Einstellungen;
  fragensatz: { titel: string; anzahl: number } | null;
  leute: Mitspieler[];
  duelle: DuellStand[];
}

export interface Lobby {
  laeuft: boolean;
  fragensatz: { titel: string; anzahl: number } | null;
  wartende: number;
  bot: boolean;
  auto: boolean;
}

/** Nach e.code, damit es auch mit gedrückter Umschalttaste und jedem Tastaturlayout geht. */
export const TASTEN_RICHTUNG: Record<string, Richtung> = {
  ArrowUp: "o", ArrowDown: "u", ArrowLeft: "l", ArrowRight: "r",
  KeyW: "o", KeyS: "u", KeyA: "l", KeyD: "r",
};
