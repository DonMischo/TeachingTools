/** Musik-Kompendium: Datenformen. Die JSON-Dateien in daten/ baut data/musik_kompendium/bauen.mjs. */
export type Klasse = "idio" | "membrano" | "chordo" | "aero" | "elektro";
export type Region = "europa" | "nahost" | "afrika" | "zentralasien" | "suedasien" | "ostasien" | "suedostasien" | "nordamerika" | "lateinamerika" | "ozeanien";
export type Quelle = { titel: string; url: string };
/** Nachweis für Bild oder Ton von Wikimedia Commons */
export type Medium = { datei: string; titel: string; urheber: string; lizenz: string; lizenzUrl?: string; seite: string; text?: string; /** Ton: gekürzt */ ausschnitt?: boolean; /** Bild: schmal und hoch, nicht beschneiden */ hoch?: boolean };
type Basis = { id: string; name: string; auch?: string[]; regionen: Region[]; ort: string; kurz: string; was: string; hoer?: string; quellen: Quelle[]; bild?: Medium; ton?: Medium };
export type Instrument = Basis & {
  art: "instrument"; klasse: Klasse; spielart: string; lat: number; lon: number; /** null = Alter nicht belegt */ jahr: number | null; seit: string;
  klang: string; geschichte: string; verwandt: string[];
};
export type Person = { name: string; wer: string };
export type Stil = Basis & {
  art: "stil"; von: number | null; bis: number | null; zeit: string; merkmale: string[]; hintergrund: string;
  personen: Person[]; instrumente: string[]; verwandt: string[];
};
export type Epoche = Basis & {
  art: "epoche"; von: number; bis: number | null; zeit: string; merkmale: string[]; stationen: { jahr: number; text: string }[];
  personen: Person[]; woher: string; instrumente: string[]; stile: string[];
};
export type Labor = "zwei" | "obertoene" | "akkorde" | "stimmungen" | "ohr";
export type Begriff = { art: "begriff"; id: string; name: string; kurz: string; was: string; beispiel?: string; verwandt: string[]; labor?: Labor };
export type Eintrag = Instrument | Stil | Epoche | Begriff;

export const KLASSEN: Record<Klasse, { name: string; fach: string; schwingt: string; text: string }> = {
  idio: { name: "Selbstklinger", fach: "Idiophone", schwingt: "Das Instrument selbst", text: "Holz, Metall oder Ton schwingt als Ganzes: Klanghölzer, Glocken, Gongs, Rasseln." },
  membrano: { name: "Fellklinger", fach: "Membranophone", schwingt: "Ein Fell", text: "Eine gespannte Haut schwingt: Trommeln aller Art." },
  chordo: { name: "Saitenklinger", fach: "Chordophone", schwingt: "Eine Saite", text: "Eine gespannte Saite schwingt: gezupft, gestrichen oder geschlagen." },
  aero: { name: "Luftklinger", fach: "Aerophone", schwingt: "Die Luft", text: "Eine Luftsäule schwingt: Flöten, Rohrblätter, Trompeten, Orgeln." },
  elektro: { name: "Stromklinger", fach: "Elektrophone", schwingt: "Elektrischer Strom", text: "Ein elektrisches Signal schwingt, erst der Lautsprecher macht daraus Schall." },
};
export const REGIONEN: Record<Region, string> = {
  europa: "Europa", nahost: "Nordafrika und Westasien", afrika: "Afrika südlich der Sahara", zentralasien: "Zentralasien und Himalaya",
  suedasien: "Südasien", ostasien: "Ostasien", suedostasien: "Südostasien", ozeanien: "Australien und Ozeanien",
  nordamerika: "Nordamerika", lateinamerika: "Lateinamerika und Karibik",
};
export const SPIELARTEN: Record<string, string> = {
  floete: "Flöte", rohrblatt: "mit Rohrblatt", lippen: "mit den Lippen", zungen: "mit freien Zungen", tasten: "mit Tasten", frei: "frei in der Luft",
  gezupft: "gezupft", gestrichen: "gestrichen", geschlagen: "geschlagen", geschuettelt: "geschüttelt", geschrapt: "geschrapt", gerieben: "gerieben",
  elektronisch: "elektronisch erzeugt", elektromechanisch: "elektrisch abgenommen",
};
export const ARTEN = { instrument: "Instrument", stil: "Richtung", epoche: "Epoche", begriff: "Begriff" } as const;
