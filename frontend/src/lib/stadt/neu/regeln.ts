/**
 * Neuer Aufbau (Prototyp, noch nicht im Spiel): Stände, Waren, Gebäude, Freischaltungen.
 * Entwurf und Messwerte: docs/stadt-neuentwurf.md. Alle Zahlen zum Abstimmen stehen hier.
 * Ein Schritt = 1 Sekunde bei Tempo 1×.
 */

export const WAREN = {
  holz: { name: "Holz", preis: 2 }, bretter: { name: "Bretter", preis: 4 }, fisch: { name: "Fisch", preis: 2 },
  wolle: { name: "Wolle", preis: 3 }, tuch: { name: "Tuch", preis: 6 }, korn: { name: "Korn", preis: 2 },
  mehl: { name: "Mehl", preis: 3 }, brot: { name: "Brot", preis: 5 }, lehm: { name: "Lehm", preis: 2 },
  ziegel: { name: "Ziegel", preis: 5 }, hopfen: { name: "Hopfen", preis: 3 }, bier: { name: "Bier", preis: 6 },
  stein: { name: "Stein", preis: 5 }, erz: { name: "Erz", preis: 4 }, werkzeug: { name: "Werkzeug", preis: 9 },
  salz: { name: "Salz", preis: 8 },
} as const;
export type Ware = keyof typeof WAREN;
export type Vorrat = Partial<Record<Ware, number>>;

export type Dienst = "markt" | "wasser" | "glaube" | "kirche" | "bad" | "recht";

export interface Stand {
  name: string;
  /** Bewohner eines vollen Hauses */
  plaetze: number;
  /** Taler je Bewohner und Schritt bei voller Zufriedenheit */
  steuer: number;
  /** Verbrauch je 100 Bewohner und Schritt */
  waren: Vorrat;
  dienste: Dienst[];
  /** einmalige Baustoffe, um ein Haus auf diesen Stand zu heben */
  ausbau: Vorrat;
}

/** Jeder Stand braucht einen Dienst und ein bis zwei Waren mehr als der darunter */
export const STAENDE: Stand[] = [
  { name: "Siedler", plaetze: 8, steuer: 0.013, waren: { fisch: 0.6 }, dienste: ["markt", "wasser"], ausbau: {} },
  { name: "Handwerker", plaetze: 14, steuer: 0.018, waren: { fisch: 0.4, tuch: 0.35 }, dienste: ["markt", "wasser", "glaube"], ausbau: { bretter: 3 } },
  { name: "Bürger", plaetze: 22, steuer: 0.022, waren: { fisch: 0.25, tuch: 0.25, brot: 0.35, bier: 0.25 }, dienste: ["markt", "wasser", "glaube", "kirche"], ausbau: { bretter: 2, ziegel: 4 } },
  { name: "Patrizier", plaetze: 30, steuer: 0.03, waren: { brot: 0.25, bier: 0.2, tuch: 0.2, salz: 0.25 }, dienste: ["markt", "wasser", "kirche", "bad", "recht"], ausbau: { ziegel: 4, stein: 4, werkzeug: 2 } },
];

export type Lage = "wald" | "ufer" | "hang" | "lehm";

export interface Bau {
  name: string;
  w: number;
  h: number;
  taler: number;
  stoffe: Vorrat;
  unterhalt: number;
  /** Stellen und niedrigster Stand, der sie besetzen kann */
  arbeit?: { stand: number; n: number };
  ein?: Vorrat;
  aus?: Vorrat;
  dienst?: { gut: Dienst; radius: number }[];
  lage?: Lage;
  /** Landwirtschaft und Rohstoffe: braucht keinen Straßenring und gehört vor die Stadt */
  draussen?: boolean;
  /** frei ab so vielen Bewohnern dieses Standes */
  ab?: { stand: number; ew: number };
}

export const BAUTEN = {
  markt: { name: "Marktplatz", w: 5, h: 4, taler: 100, stoffe: { holz: 4 }, unterhalt: 0.2, dienst: [{ gut: "markt", radius: 46 }] },
  brunnen: { name: "Brunnen", w: 2, h: 2, taler: 40, stoffe: {}, unterhalt: 0.04, dienst: [{ gut: "wasser", radius: 24 }] },
  holzfaeller: { draussen: true, name: "Holzfäller", w: 3, h: 3, taler: 60, stoffe: {}, unterhalt: 0.1, arbeit: { stand: 0, n: 4 }, aus: { holz: 0.5 }, lage: "wald" },
  fischer: { draussen: true, name: "Fischerhütte", w: 3, h: 2, taler: 80, stoffe: { holz: 4 }, unterhalt: 0.12, arbeit: { stand: 0, n: 4 }, aus: { fisch: 1.2 }, lage: "ufer" },
  saegewerk: { name: "Sägewerk", w: 3, h: 3, taler: 100, stoffe: { holz: 10 }, unterhalt: 0.16, arbeit: { stand: 0, n: 4 }, ein: { holz: 0.4 }, aus: { bretter: 0.4 }, ab: { stand: 0, ew: 50 } },
  kapelle: { name: "Kapelle", w: 3, h: 3, taler: 120, stoffe: { holz: 6, bretter: 6 }, unterhalt: 0.16, dienst: [{ gut: "glaube", radius: 30 }], ab: { stand: 0, ew: 90 } },
  schaeferei: { draussen: true, name: "Schäferei", w: 6, h: 6, taler: 110, stoffe: { holz: 6, bretter: 4 }, unterhalt: 0.16, arbeit: { stand: 0, n: 4 }, aus: { wolle: 1 }, ab: { stand: 0, ew: 130 } },
  weberei: { name: "Weberei", w: 3, h: 3, taler: 150, stoffe: { holz: 8, bretter: 6 }, unterhalt: 0.2, arbeit: { stand: 0, n: 4 }, ein: { wolle: 1 }, aus: { tuch: 1 }, ab: { stand: 0, ew: 130 } },

  bauernhof: { draussen: true, name: "Kornbauernhof", w: 8, h: 8, taler: 160, stoffe: { holz: 8, bretter: 6 }, unterhalt: 0.2, arbeit: { stand: 0, n: 4 }, aus: { korn: 1 }, ab: { stand: 1, ew: 60 } },
  muehle: { name: "Mühle", w: 3, h: 3, taler: 180, stoffe: { holz: 10, bretter: 8 }, unterhalt: 0.24, arbeit: { stand: 1, n: 4 }, ein: { korn: 2 }, aus: { mehl: 2 }, ab: { stand: 1, ew: 60 } },
  baeckerei: { name: "Bäckerei", w: 3, h: 3, taler: 160, stoffe: { bretter: 8 }, unterhalt: 0.2, arbeit: { stand: 1, n: 4 }, ein: { mehl: 1 }, aus: { brot: 1.2 }, ab: { stand: 1, ew: 60 } },
  lehmgrube: { draussen: true, name: "Lehmgrube", w: 4, h: 4, taler: 100, stoffe: { bretter: 4 }, unterhalt: 0.12, arbeit: { stand: 0, n: 4 }, aus: { lehm: 0.5 }, lage: "lehm", ab: { stand: 1, ew: 130 } },
  ziegelei: { name: "Ziegelei", w: 4, h: 3, taler: 200, stoffe: { holz: 10, bretter: 8 }, unterhalt: 0.24, arbeit: { stand: 1, n: 4 }, ein: { lehm: 0.5, holz: 0.2 }, aus: { ziegel: 0.5 }, ab: { stand: 1, ew: 130 } },
  kirche: { name: "Kirche", w: 5, h: 6, taler: 300, stoffe: { bretter: 20, ziegel: 15 }, unterhalt: 0.6, dienst: [{ gut: "kirche", radius: 48 }, { gut: "glaube", radius: 48 }], ab: { stand: 1, ew: 220 } },
  hopfengarten: { draussen: true, name: "Hopfengarten", w: 6, h: 6, taler: 140, stoffe: { holz: 8 }, unterhalt: 0.16, arbeit: { stand: 0, n: 4 }, aus: { hopfen: 1 }, ab: { stand: 1, ew: 220 } },
  brauerei: { name: "Brauerei", w: 4, h: 3, taler: 220, stoffe: { bretter: 10, ziegel: 8 }, unterhalt: 0.28, arbeit: { stand: 1, n: 4 }, ein: { hopfen: 1 }, aus: { bier: 1 }, ab: { stand: 1, ew: 220 } },

  rathaus: { name: "Rathaus", w: 5, h: 4, taler: 350, stoffe: { bretter: 20, ziegel: 20 }, unterhalt: 0.8, dienst: [{ gut: "recht", radius: 60 }], ab: { stand: 2, ew: 90 } },
  badehaus: { name: "Badehaus", w: 3, h: 4, taler: 300, stoffe: { bretter: 10, ziegel: 12 }, unterhalt: 0.4, dienst: [{ gut: "bad", radius: 40 }], ab: { stand: 2, ew: 90 } },
  steinbruch: { draussen: true, name: "Steinbruch", w: 4, h: 4, taler: 200, stoffe: { bretter: 10 }, unterhalt: 0.24, arbeit: { stand: 0, n: 4 }, aus: { stein: 0.5 }, lage: "hang", ab: { stand: 2, ew: 170 } },
  erzgrube: { draussen: true, name: "Erzgrube", w: 3, h: 3, taler: 220, stoffe: { bretter: 10 }, unterhalt: 0.24, arbeit: { stand: 0, n: 4 }, aus: { erz: 0.4 }, lage: "hang", ab: { stand: 2, ew: 170 } },
  schmiede: { name: "Schmiede", w: 3, h: 3, taler: 260, stoffe: { ziegel: 10 }, unterhalt: 0.32, arbeit: { stand: 1, n: 4 }, ein: { erz: 0.4, holz: 0.2 }, aus: { werkzeug: 0.4 }, ab: { stand: 2, ew: 170 } },
  kontor: { draussen: true, name: "Salzkontor", w: 4, h: 3, taler: 350, stoffe: { bretter: 12, ziegel: 10 }, unterhalt: 1, arbeit: { stand: 2, n: 4 }, aus: { salz: 1 }, lage: "ufer", ab: { stand: 2, ew: 200 } },

  dom: { name: "Dom", w: 8, h: 10, taler: 2000, stoffe: { ziegel: 40, stein: 40 }, unterhalt: 2, dienst: [{ gut: "kirche", radius: 70 }, { gut: "glaube", radius: 70 }], ab: { stand: 3, ew: 90 } },
} satisfies Record<string, Bau>;

export type BauArt = keyof typeof BAUTEN;
export const bau = (a: BauArt): Bau => BAUTEN[a];

export const LAGER_MAX = 120;
export const START_TALER = 1200;
export const START_LAGER: Vorrat = { holz: 40 };
/** Ränge nach Einwohnerzahl: Zwischenziele mit Belohnung, damit nie lange nichts passiert */
export const RAENGE = [
  { ew: 80, name: "Weiler", taler: 100 }, { ew: 180, name: "Dorf", taler: 150 }, { ew: 320, name: "Marktflecken", taler: 200 },
  { ew: 500, name: "Städtchen", taler: 250 }, { ew: 750, name: "Stadt", taler: 300 }, { ew: 1000, name: "Große Stadt", taler: 400 },
  { ew: 1300, name: "Freie Reichsstadt", taler: 500 },
];
/** Der Dom wächst nach dem Grundstein in drei Abschnitten und verbraucht dabei Baustoffe aus dem Lager */
export const DOMBAU: { rate: Vorrat; gesamt: Vorrat; lohn: number; abschnitte: string[] } = {
  /** Taler je Schritt für die Bauhütte — dahin fließt das Geld einer reichen Stadt */
  lohn: 12,
  rate: { ziegel: 0.25, stein: 0.25, werkzeug: 0.08 },
  gesamt: { ziegel: 180, stein: 180, werkzeug: 60 },
  abschnitte: ["Dom: Chor geweiht", "Dom: Langhaus steht", "Dom: Turm vollendet"],
};
/** fehlende Baustoffe kauft man zum Vielfachen des Preises dazu — so gibt es keine Sackgasse */
export const ZUKAUF = 4;
/** Anteil der Bewohner, der arbeitet */
export const ERWERB = 0.4;
/** Zuzug: so viele Menschen kommen von selbst, dazu je Stelle so viele */
/** Siedler kommen nur, solange der Fisch auch für sie reicht (nahrung = Anteil der Fangmenge, der verplant werden darf) */
export const ZUZUG = { sockel: 80, jeStelle: 2.6, jeOberem: [0, 0.25, 0.2, 0.1], nahrung: 0.9, ohneFischer: 60 };
/** Taktzahlen in Schritten: neues Haus, ein Bewohner mehr, ein Aufstieg */
export const TAKT = { haus: 5, einzug: 4, aufstieg: 7 };
/** höchstens so viele Bewohner eines Standes je Bewohner des Standes darunter */
export const PYRAMIDE = [Infinity, 1.1, 0.9, 0.6];
