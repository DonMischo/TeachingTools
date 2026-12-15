/**
 * Bestiarium: Karten aller Wesen (wesen.json, gebaut von scripts/bestiarium/wesen_bauen.py aus
 * data/bestiarium) und die geprüften Texte je Region (texte/<region>.json, nachgeladen).
 * Alles zweisprachig; fehlt ein deutscher Text, gilt der englische.
 */
import DATEN from "./wesen.json";
import { GEBAUT, GEBIET_NACH_HERKUNFT, KULTUR_REGIONEN, UMZUG_AUS, dorfFuer } from "./kulturdaten";
import { FRIEDHOF_REGION_NAME, SCHWELLE, UNTERWELT, UNTERWELT_REGION, UNTERWELT_VON, UNTERWELT_WESEN } from "./unterwelt";

export type Sprache = "de" | "en";
export type Text = { de?: string; en?: string };
export type Klasse = "beast" | "wild" | "folk" | "spirit" | "shadow" | "divine";
export type Begegnung = "talk" | "help" | "riddle" | "duel" | "legendary_duel" | "by_alignment_roll";
export type Wert = "phy" | "mag" | "int" | "elu" | "soc";

export interface Karte {
  id: string;
  name: Text;
  klasse: Klasse;
  sterne: 1 | 2 | 3;
  werte: Record<Wert, number>;
  /** −5 böse … +5 gut */
  ali: number;
  /** wechselnde Gesinnung: bei jeder Begegnung neu gewürfelt */
  aliSpanne?: [number, number];
  region: string;
  /** Region, in der die Daten das Wesen führen, wenn es in ein Kulturdorf umgezogen ist (daher kommen seine geprüften Texte) */
  herkunft?: string;
  gebiet: string;
  begegnung: Begegnung;
  kultur: string;
  geprueft: boolean;
  fsk?: number;
  /** Pixel-Bogen aus der Ruhe-Safari (public/pixel/kreaturen/<sprite>.png) */
  sprite?: string;
}

export interface WikiSeite { summary: string; origin_and_history: string; stories_and_traits: string; today: string; think_about_it: string }
/** Erste Antwort ist die richtige; das Spiel mischt. */
export interface Frage { frage: Text; antworten: { de?: string[]; en?: string[] } }
/** `herkunft`: überliefertes Rätsel aus der Kultur des Wesens (mit `quelle`), sonst eigens für das Wesen geschrieben */
export interface Raetsel extends Frage { geloest: Text; falsch: Text; herkunft?: Text; quelle?: string }
export interface Hilfe { gegenstand: string; bitte: Text; dank: Text }
export interface Gespraech { saetze: Text[]; dank: Text }

export interface WesenText {
  hintergrund: Text;
  wiki: { de?: WikiSeite; en?: WikiSeite };
  quellen: string[];
  quiz: Frage[];
  spur: Text;
  gruss: Text;
  raetsel?: Raetsel;
  hilfe?: Hilfe;
  gespraech?: Gespraech;
}

export interface Region { name: Text; gebiete: Record<string, Text> }

/**
 * Alle Karten. Wesen, deren Kulturdorf gebaut ist (kulturdaten.ts: GEBAUT), wohnen dort statt im europäischen Dorf, im Wald oder im Gewässer:
 * Sie bekommen die Region des Dorfs und ein Gebiet darin; `herkunft` merkt sich, wo ihre geprüften Texte liegen.
 */
export const KARTEN = (DATEN.karten as Karte[]).map((k): Karte => {
  // Die Unterwelt ist eine eigene Region (Stufe 5, unterwelt.ts): Ihre Wesen ziehen vom Friedhof dorthin
  const unten = k.region === UNTERWELT_VON ? UNTERWELT_WESEN[k.id] : undefined;
  if (unten) return { ...k, region: UNTERWELT, herkunft: UNTERWELT_VON, gebiet: unten };
  const dorf = dorfFuer(k);
  if (!dorf || !GEBAUT.includes(dorf) || !k.geprueft || !UMZUG_AUS.includes(k.region)) return k;
  return { ...k, region: dorf, herkunft: k.region, gebiet: GEBIET_NACH_HERKUNFT[dorf]?.[k.region] ?? "homes" };
});
const GRUND_REGIONEN = DATEN.regionen as Record<string, Region>;
export const REGIONEN: Record<string, Region> = {
  ...GRUND_REGIONEN, ...KULTUR_REGIONEN, [UNTERWELT]: UNTERWELT_REGION,
  [UNTERWELT_VON]: { name: FRIEDHOF_REGION_NAME, gebiete: { graves: GRUND_REGIONEN[UNTERWELT_VON].gebiete.graves, roads: GRUND_REGIONEN[UNTERWELT_VON].gebiete.roads, schwelle: SCHWELLE } },
};
const NACH_ID = new Map(KARTEN.map(k => [k.id, k]));
export const karteMit = (id: string) => NACH_ID.get(id);

/** Regionen, die schon begehbar sind (Karte + geprüfte Texte). */
// Reihenfolge = Fortschritt: je drei Gebiete eine Stufe. Der Mythische Wald ist das Endspiel-Gebiet (Stufe 4, erreichbar erst nach dem Gebirgshüter).
export const SPIELBARE_REGIONEN = ["village", "forest", "waters", "dark_forest", "castle", "graveyard", "moor", "caves", "mountains", "mythic_forest", "underworld", "desert", "sea", "rainforest", "ice", "sky", "village_japan", "village_africa", "village_oceania", "village_southeast_asia", "village_steppe", "village_americas", "village_china", "village_india", "village_middle_east"] as const;

export const t = (x: Text | undefined, s: Sprache) => (x ? x[s] ?? x.en ?? x.de ?? "" : "");
export const liste = <T,>(x: { de?: T[]; en?: T[] } | undefined, s: Sprache): T[] => (x ? x[s] ?? x.en ?? x.de ?? [] : []);

/** Texte einer Region nachladen (groß, deshalb nicht im Hauptbündel). */
export async function texteLaden(region: string): Promise<Record<string, WesenText>> {
  switch (region) {
    case "village": return (await import("./texte/village.json")).default as unknown as Record<string, WesenText>;
    case "forest": return (await import("./texte/forest.json")).default as unknown as Record<string, WesenText>;
    case "mythic_forest": return (await import("./texte/mythic_forest.json")).default as unknown as Record<string, WesenText>;
    case "dark_forest": return (await import("./texte/dark_forest.json")).default as unknown as Record<string, WesenText>;
    case "castle": return (await import("./texte/castle.json")).default as unknown as Record<string, WesenText>;
    case "graveyard": return (await import("./texte/graveyard.json")).default as unknown as Record<string, WesenText>;
    case "waters": return (await import("./texte/waters.json")).default as unknown as Record<string, WesenText>;
    case "moor": return (await import("./texte/moor.json")).default as unknown as Record<string, WesenText>;
    case "caves": return (await import("./texte/caves.json")).default as unknown as Record<string, WesenText>;
    case "mountains": return (await import("./texte/mountains.json")).default as unknown as Record<string, WesenText>;
    case "desert": return (await import("./texte/desert.json")).default as unknown as Record<string, WesenText>;
    case "sea": return (await import("./texte/sea.json")).default as unknown as Record<string, WesenText>;
    case "rainforest": return (await import("./texte/rainforest.json")).default as unknown as Record<string, WesenText>;
    case "ice": return (await import("./texte/ice.json")).default as unknown as Record<string, WesenText>;
    case "sky": return (await import("./texte/sky.json")).default as unknown as Record<string, WesenText>;
    default: return kulturTexte(region);
  }
}

export const WERTE: { key: Wert; name: Text; icon: string }[] = [
  { key: "phy", name: { de: "Stärke", en: "Strength" }, icon: "💪" },
  { key: "mag", name: { de: "Magie", en: "Magic" }, icon: "✨" },
  { key: "int", name: { de: "Köpfchen", en: "Wits" }, icon: "🧠" },
  { key: "elu", name: { de: "Tarnung", en: "Stealth" }, icon: "🌫️" },
  { key: "soc", name: { de: "Charme", en: "Charm" }, icon: "💬" },
];

/** Die sechs Kampfklassen mit Farbe und Fähigkeit (Duellregeln »Drei Orte«, design-plan.md). */
export const KLASSEN: Record<Klasse, { name: Text; icon: string; farbe: string; faehigkeit: Text; regel: Text }> = {
  beast: { name: { de: "Tier", en: "Beast" }, icon: "🐾", farbe: "#b45309", faehigkeit: { de: "Rudel", en: "Pack" },
    regel: { de: "+2, wenn ein weiteres Tier am selben Ort liegt.", en: "+2 if you have another Beast at the same place." } },
  wild: { name: { de: "Wildnis", en: "Wild" }, icon: "🍃", farbe: "#15803d", faehigkeit: { de: "Heimvorteil", en: "Home ground" },
    regel: { de: "+2 am Heimatort: erster gewählter Ort, sonst ein gelosten.", en: "+2 at home place: first place you chose, otherwise a drawn one." } },
  folk: { name: { de: "Volk", en: "Folk" }, icon: "🧙", farbe: "#1d4ed8", faehigkeit: { de: "Kniff", en: "Trick" },
    regel: { de: "Beim Ausspielen darfst du eine deiner anderen Karten versetzen.", en: "When played, you may move one of your other cards." } },
  spirit: { name: { de: "Geist", en: "Spirit" }, icon: "👻", farbe: "#6d28d9", faehigkeit: { de: "Spuk", en: "Haunt" },
    regel: { de: "Einmal je Runde kehrt ein Geist von einem verlorenen Ort auf die Hand zurück.", en: "Once per round, a Spirit at a place you lost returns to your hand." } },
  shadow: { name: { de: "Schatten", en: "Shadow" }, icon: "🌑", farbe: "#334155", faehigkeit: { de: "Fluch", en: "Curse" },
    regel: { de: "Beim Ausspielen bekommt die stärkste Gegnerkarte dort −2.", en: "When played, the strongest enemy card there gets −2." } },
  divine: { name: { de: "Göttlich", en: "Divine" }, icon: "☀️", farbe: "#ca8a04", faehigkeit: { de: "Segen", en: "Blessing" },
    regel: { de: "Deine anderen Karten dort bekommen +1.", en: "Your other cards there get +1." } },
};

/** Gegenstände für Hilfe-Begegnungen (Kennungen wie in data/bestiarium/pruefung/ANLEITUNG.md). */
export const GEGENSTAENDE: Record<string, { name: Text; icon: string }> = {
  brei: { name: { de: "Schüssel Brei", en: "Bowl of porridge" }, icon: "🥣" },
  milch: { name: { de: "Kanne Milch", en: "Jug of milk" }, icon: "🥛" },
  brot: { name: { de: "Brot", en: "Bread" }, icon: "🍞" },
  honig: { name: { de: "Honig", en: "Honey" }, icon: "🍯" },
  apfel: { name: { de: "Apfel", en: "Apple" }, icon: "🍎" },
  kraeuter: { name: { de: "Heilkräuter", en: "Healing herbs" }, icon: "🌿" },
  kerze: { name: { de: "Kerze", en: "Candle" }, icon: "🕯️" },
  laterne: { name: { de: "Laterne", en: "Lantern" }, icon: "🏮" },
  werkzeug: { name: { de: "Hammer", en: "Hammer" }, icon: "🔨" },
  wolle: { name: { de: "Wollknäuel", en: "Ball of wool" }, icon: "🧶" },
  korn: { name: { de: "Kornsack", en: "Sack of grain" }, icon: "🌾" },
  blume: { name: { de: "Blume", en: "Flower" }, icon: "🌼" },
  glocke: { name: { de: "Glocke", en: "Bell" }, icon: "🔔" },
  schluessel: { name: { de: "Schlüssel", en: "Key" }, icon: "🗝️" },
  muenze: { name: { de: "Münze", en: "Coin" }, icon: "🪙" },
  ei: { name: { de: "Ei", en: "Egg" }, icon: "🥚" },
  fisch: { name: { de: "Fisch", en: "Fish" }, icon: "🐟" },
  holz: { name: { de: "Feuerholz", en: "Firewood" }, icon: "🪵" },
};

/** Texte eines Kulturdorfs: die geprüften Texte seiner Wesen, aus den Dateien der Regionen, in denen sie vorher geführt wurden */
async function kulturTexte(region: string): Promise<Record<string, WesenText>> {
  if (!KULTUR_REGIONEN[region] && region !== UNTERWELT) return {};
  const wesen = KARTEN.filter(k => k.region === region && k.herkunft);
  const quellen = [...new Set(wesen.map(k => k.herkunft!))];
  const aus: Record<string, WesenText> = {};
  for (const q of quellen) {
    const alle = await texteLaden(q);
    for (const k of wesen) if (k.herkunft === q && alle[k.id]) aus[k.id] = alle[k.id];
  }
  return aus;
}
