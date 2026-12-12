/**
 * Kulturdörfer, reine Daten (ohne die Karten): welche Dörfer es gibt, wer wo wohnt und welche schon gebaut sind. Getrennt von kulturen.ts,
 * damit daten.ts die Wesen umziehen kann, ohne sich selbst einzubinden.
 */
import type { Text } from "./daten";

export interface Kulturdorf {
  /** Kennung der Region (zugleich Ort, Kartendatei und Textdatei) */
  region: string;
  name: Text;
  /** Kulturen aus den Daten (wesen.json), deren Wesen hier wohnen */
  kulturen: string[];
  /** wie die Häuser aussehen sollen (Leitfaden für Karte und 3D-Bauten) */
  bauweise: { de: string; en: string };
  /** Dachfarben aus der Palette der 3D-Bühne (drei/szene.ts: DACH) für Wohnhäuser */
  dach: string[];
  /** Baumarten rund um das Dorf (Gewichte, Namen wie in drei/szene.ts) */
  baeume: Record<string, number>;
  /** Regionen, mit denen das Dorf durch Wege am Kartenrand verbunden wird */
  nachbarn: string[];
}

/** Ostasien trennt das Dorf nach Land: diese Wesen gehören nach China, Korea und Vietnam; der Rest Ostasiens (Japan, Ainu, Okinawa) nach Japan */
const FESTLAND = new Set([
  "nian", "jiangshi", "huli-jing", "baigujing", "pixiu", "qilin", "fenghuang", "taotie", "hundun", "jingwei", "xiangliu", "bai-ze", "n-ba",
  "heibai-wuchang", "shuigui", "diaosigui", "gu", "kui", "yeren", "zhulong", "yinglong", "bifang", "meng-po", "long-chinese-dragon",
  "dragon-human-form", "jiaoren", "sun-wukong", "moon-rabbit", "tiangou", "sh-s",
  // Korea
  "dokkaebi", "gumiho", "jeoseung-saja", "haetae", "cheonyeo-gwishin", "bulgasari", "imugi", "samjoko", "dalgyal-gwishin", "jangseung", "girl-in-red",
  // Vietnam und Taiwan
  "thu-ng-lu-ng", "ma-tr-i", "ma-x", "c-ng-thi", "kim-quy", "mo-sin-a", "utux", "ta-ai",
]);

/** Die Dörfer, in der Reihenfolge ihrer Stufe (leichte zuerst); `stufe` setzt `kulturStufe` aus den Wesen */
export const KULTURDOERFER: Kulturdorf[] = [
  { region: "village_oceania", name: { de: "Inseldorf der Südsee", en: "South Sea island village" }, kulturen: ["Oceania"],
    bauweise: { de: "Pfahlhäuser mit Palmdach, Gemeinschaftshaus mit Schnitzwerk, Kanus am Strand", en: "Stilt houses with palm roofs, a carved meeting house, canoes on the beach" },
    dach: ["stroh", "braun"],
    baeume: { weide: 4, linde: 4, birke: 1 }, nachbarn: ["waters"] },
  { region: "village_africa", name: { de: "Lehmdorf der Savanne", en: "Savanna clay village" }, kulturen: ["Africa"],
    bauweise: { de: "Runde Lehmhütten mit Strohdach, Versammlungsbaum, Speicher auf Stelzen", en: "Round clay huts with thatched roofs, a gathering tree, granaries on stilts" },
    dach: ["stroh", "braun", "orange"],
    baeume: { linde: 3, weide: 2, herbst: 3, eiche: 1 }, nachbarn: ["waters"] },
  { region: "village_southeast_asia", name: { de: "Dorf am Reisfeld", en: "Rice paddy village" }, kulturen: ["Southeast Asia"],
    bauweise: { de: "Pfahlhäuser aus Bambus, Reisterrassen, kleine Schreine, Wasserbüffel", en: "Bamboo stilt houses, rice terraces, small shrines, water buffalo" },
    dach: ["stroh", "gruen", "kupfer"],
    baeume: { weide: 3, linde: 4, kirsche: 1, birke: 1 }, nachbarn: ["moor"] },
  { region: "village_japan", name: { de: "Bergdorf in Japan", en: "Mountain village in Japan" }, kulturen: ["East Asia"],
    bauweise: { de: "Holzhäuser mit Ziegeldach, Torii und Schrein, Steinlaternen, Teehaus am Teich", en: "Timber houses with tiled roofs, torii and shrine, stone lanterns, a tea house by a pond" },
    dach: ["schiefer", "braun", "blau"],
    baeume: { kirsche: 4, tanne: 4, herbst: 2, birke: 1, linde: 1 }, nachbarn: ["forest", "mountains", "village_china"] },
  { region: "village_china", name: { de: "Dorf am Gelben Fluss", en: "Village on the Yellow River" }, kulturen: ["East Asia"],
    bauweise: { de: "Hofhäuser mit geschwungenen Dächern, rote Pfosten, Pailou-Tor, Pagode am Hang", en: "Courtyard houses with curved roofs, red pillars, a pailou gate, a pagoda on the slope" },
    dach: ["rot", "orange", "gruen"],
    baeume: { kirsche: 3, weide: 3, linde: 2, tanne: 2 }, nachbarn: ["village_japan"] },
  { region: "village_steppe", name: { de: "Jurtenlager der Steppe", en: "Yurt camp of the steppe" }, kulturen: ["Russia and Siberia", "Central Asia and Mongolia", "Arctic"],
    bauweise: { de: "Jurten und Blockhäuser, Rentiergehege, Schamanenpfahl, Feuerstelle in der Mitte", en: "Yurts and log cabins, a reindeer pen, a shaman's pole, a fire in the middle" },
    dach: ["stroh", "braun", "schiefer"],
    baeume: { tanne: 5, birke: 3, herbst: 1 }, nachbarn: ["mountains"] },
  { region: "village_india", name: { de: "Tempeldorf in Indien", en: "Temple village in India" }, kulturen: ["South Asia", "Himalaya and Tibet"],
    bauweise: { de: "Hofhäuser mit Flachdach, Tempelturm mit Kuppel, Stufenbrunnen, bunte Girlanden", en: "Courtyard houses with flat roofs, a domed temple tower, a stepwell, colourful garlands" },
    dach: ["orange", "kupfer", "violett"],
    baeume: { linde: 4, herbst: 2, weide: 2, eiche: 1 }, nachbarn: ["caves"] },
  { region: "village_middle_east", name: { de: "Oase und Basar", en: "Oasis and bazaar" }, kulturen: ["Middle East", "Caucasus"],
    bauweise: { de: "Flachdachhäuser aus hellem Lehm, Kuppeln und Minarett, Basargassen, Karawanserei", en: "Flat-roofed houses of pale clay, domes and a minaret, bazaar lanes, a caravanserai" },
    dach: ["stroh", "kupfer", "blau"],
    baeume: { linde: 2, herbst: 3, weide: 1 }, nachbarn: ["castle"] },
  { region: "village_americas", name: { de: "Dorf der Weiten Länder", en: "Village of the wide lands" }, kulturen: ["Americas", "Caribbean"],
    bauweise: { de: "Langhäuser und Tipis, Totempfähle, Maisfelder, Hängematten und bunte Holzhäuser am Strand", en: "Longhouses and tipis, totem poles, maize fields, hammocks and colourful beach houses" },
    dach: ["rot", "braun", "gruen"],
    baeume: { eiche: 3, tanne: 3, herbst: 2, birke: 2 }, nachbarn: ["forest"] },
];


/** Nur für diese Dörfer ist Karte, Kunst und Text fertig; für alle anderen bleiben die Wesen in ihren bisherigen Regionen */
export const GEBAUT: string[] = KULTURDOERFER.map(d => d.region);

/** Zu welchem Kulturdorf ein Wesen gehört (null: europäische und neue Sagen bleiben im europäischen Dorf und den übrigen Regionen) */
export function dorfFuer(w: { id: string; kultur: string }): string | null {
  if (w.kultur === "East Asia") return FESTLAND.has(w.id) ? "village_china" : "village_japan";
  return KULTURDOERFER.find(x => x.kulturen.includes(w.kultur) && x.region !== "village_japan" && x.region !== "village_china")?.region ?? null;
}

/** Name und Gebiete der Kulturdörfer (die Rechtecke stehen in den Karten: wald, schrein, farm, homes, teich) */
export const KULTUR_REGIONEN: Record<string, { name: Text; gebiete: Record<string, Text> }> = {
  village_japan: {
    name: { de: "Bergdorf in Japan", en: "Mountain village in Japan" },
    gebiete: {
      wald: { de: "Bambushain", en: "Bamboo grove" }, schrein: { de: "Schreinhang", en: "Shrine slope" }, farm: { de: "Reisfelder", en: "Rice fields" },
      homes: { de: "Dorfstraße", en: "Village street" }, teich: { de: "Teich und Teehaus", en: "Pond and tea house" },
    },
  },
  village_africa: {
    name: { de: "Lehmdorf der Savanne", en: "Savanna clay village" },
    gebiete: {
      wald: { de: "Buschland", en: "Bushland" }, schrein: { de: "Versammlungsbaum", en: "Gathering tree" }, farm: { de: "Hirsefelder", en: "Millet fields" },
      homes: { de: "Rundhütten", en: "Round huts" }, teich: { de: "Wasserloch", en: "Waterhole" },
    },
  },
  village_oceania: {
    name: { de: "Inseldorf der Südsee", en: "South Sea island village" },
    gebiete: {
      wald: { de: "Palmenhain", en: "Palm grove" }, schrein: { de: "Gemeinschaftshaus", en: "Meeting house" }, farm: { de: "Taro-Gärten", en: "Taro gardens" },
      homes: { de: "Pfahlhäuser", en: "Stilt houses" }, teich: { de: "Lagune", en: "Lagoon" },
    },
  },
  village_southeast_asia: {
    name: { de: "Dorf am Reisfeld", en: "Rice paddy village" },
    gebiete: {
      wald: { de: "Dschungelrand", en: "Jungle edge" }, schrein: { de: "Tempelhain", en: "Temple grove" }, farm: { de: "Reisterrassen", en: "Rice terraces" },
      homes: { de: "Bambushäuser", en: "Bamboo houses" }, teich: { de: "Teich der Büffel", en: "Buffalo pond" },
    },
  },
  village_steppe: {
    name: { de: "Jurtenlager der Steppe", en: "Yurt camp of the steppe" },
    gebiete: {
      wald: { de: "Taigarand", en: "Taiga edge" }, schrein: { de: "Schamanenhügel", en: "Shaman's hill" }, farm: { de: "Weideland", en: "Pasture" },
      homes: { de: "Jurtenring", en: "Ring of yurts" }, teich: { de: "Fluss und Furt", en: "River and ford" },
    },
  },
  village_americas: {
    name: { de: "Dorf der Weiten Länder", en: "Village of the wide lands" },
    gebiete: {
      wald: { de: "Wald der Ahnen", en: "Forest of the ancestors" }, schrein: { de: "Totemplatz", en: "Totem square" }, farm: { de: "Maisfelder", en: "Maize fields" },
      homes: { de: "Langhaus und Tipis", en: "Longhouse and tipis" }, teich: { de: "See und Kanus", en: "Lake and canoes" },
    },
  },
  village_china: {
    name: { de: "Dorf am Gelben Fluss", en: "Village on the Yellow River" },
    gebiete: {
      wald: { de: "Bambushain", en: "Bamboo grove" }, schrein: { de: "Pagodenhang", en: "Pagoda slope" }, farm: { de: "Reisfelder", en: "Rice fields" },
      homes: { de: "Hofhäuser", en: "Courtyard houses" }, teich: { de: "Lotusteich", en: "Lotus pond" },
    },
  },
  village_india: {
    name: { de: "Tempeldorf in Indien", en: "Temple village in India" },
    gebiete: {
      wald: { de: "Mangohain", en: "Mango grove" }, schrein: { de: "Tempelhof", en: "Temple court" }, farm: { de: "Felder", en: "Fields" },
      homes: { de: "Hofhäuser", en: "Courtyard houses" }, teich: { de: "Stufenbrunnen", en: "Stepwell" },
    },
  },
  village_middle_east: {
    name: { de: "Oase und Basar", en: "Oasis and bazaar" },
    gebiete: {
      wald: { de: "Palmengarten", en: "Palm garden" }, schrein: { de: "Moschee und Brunnen", en: "Mosque and fountain" }, farm: { de: "Dattelgärten", en: "Date gardens" },
      homes: { de: "Basargassen", en: "Bazaar lanes" }, teich: { de: "Oasenquelle", en: "Oasis spring" },
    },
  },
};

/**
 * In welches Gebiet eines Kulturdorfs ein Wesen zieht, je nach der Gegend, in der es vorher wohnte (Wald → Hain, Friedhof → Heiligtum, Wasser → Teich …).
 * Was nicht zugeordnet ist, wohnt in den Häusern des Dorfs.
 */
const HERKUNFT: Record<string, string> = { village: "homes", forest: "wald", dark_forest: "wald", mythic_forest: "wald", waters: "teich", moor: "teich", graveyard: "schrein", castle: "schrein", mountains: "schrein", caves: "schrein" };
export const GEBIET_NACH_HERKUNFT: Record<string, Record<string, string>> = Object.fromEntries(KULTURDOERFER.map(d => [d.region, HERKUNFT]));
/**
 * Aus diesen Regionen ziehen Wesen in ihr Kulturdorf um: aus den überfüllten (Dorf und Wald) und aus dem Gewässer (die Dörfer liegen an Fluss und Teich).
 * Wesen der anderen Landschaften (Friedhof, Burg, Gebirge, Höhlen, Moor …) bleiben dort, wo ihre Umgebung passt.
 */
export const UMZUG_AUS = ["village", "forest", "waters"];
