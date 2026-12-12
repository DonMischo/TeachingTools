/**
 * Aussehen der Spielfigur in der Kachelansicht: Geschlecht, Haut, Frisur und Haarfarbe, Kleidung mit drei Farben, Zubehör.
 * Die Schichten dazu erzeugt scripts/bestiarium/figuren_teile.py (public/bestiarium/figuren/teile/); zusammengesetzt wird in
 * components/bestiarium/figurBogen.ts. Gespeichert wird ein kurzer Text („v2.w.1.lang.3.kleid.4.2.1.keins“); die acht alten Figuren
 * („wanderer“ …) sind Vorlagen mit derselben Kennung.
 */
export type Geschlecht = "m" | "w";
export interface FigurLook {
  g: Geschlecht;
  haut: number; haar: string; haarfarbe: number;
  kleid: string; ober: number; zier: number; hose: number;
  zub: string;
}
type Text2 = { de: string; en: string };
export interface FarbeInfo { hex: string; name: Text2 }
export interface WahlInfo { id: string; name: Text2 }

const f = (hex: string, de: string, en: string): FarbeInfo => ({ hex, name: { de, en } });
export const HAUTTOENE: FarbeInfo[] = [
  f("#f6e0cc", "Sehr hell", "Very light"), f("#e8d4b2", "Hell", "Light"), f("#d8b088", "Mittel", "Medium"),
  f("#c8a070", "Gebräunt", "Tanned"), f("#a87c50", "Braun", "Brown"), f("#7a5234", "Dunkelbraun", "Dark brown"),
];
export const HAARFARBEN: FarbeInfo[] = [
  f("#2a2018", "Schwarz", "Black"), f("#4a3226", "Dunkelbraun", "Dark brown"), f("#6a4834", "Braun", "Brown"), f("#a8442c", "Rot", "Red"),
  f("#c8923c", "Dunkelblond", "Dark blond"), f("#e0c060", "Blond", "Blond"), f("#d0d0d8", "Grau", "Grey"), f("#34344a", "Blauschwarz", "Blue-black"),
  f("#4c7ac4", "Blau", "Blue"), f("#c85a9a", "Rosa", "Pink"), f("#4ca868", "Grün", "Green"),
];
export const OBERFARBEN: FarbeInfo[] = [
  f("#c43c3c", "Rot", "Red"), f("#d8802c", "Orange", "Orange"), f("#d8c03c", "Gelb", "Yellow"), f("#3c8a4c", "Grün", "Green"), f("#3c9a9a", "Türkis", "Teal"),
  f("#3c64c4", "Blau", "Blue"), f("#8a4cc4", "Violett", "Purple"), f("#d870a8", "Rosa", "Pink"), f("#f0f0e8", "Weiß", "White"), f("#8a8a98", "Grau", "Grey"),
  f("#4a4a58", "Anthrazit", "Charcoal"), f("#8a6a44", "Braun", "Brown"),
];
export const ZIERFARBEN: FarbeInfo[] = [
  f("#e0c040", "Gold", "Gold"), f("#f0f0e8", "Weiß", "White"), f("#c43c3c", "Rot", "Red"), f("#3c64c4", "Blau", "Blue"), f("#3c8a4c", "Grün", "Green"),
  f("#8a4cc4", "Violett", "Purple"), f("#4a3226", "Braun", "Brown"), f("#2a2a34", "Schwarz", "Black"), f("#d870a8", "Rosa", "Pink"), f("#8a8a98", "Silber", "Silver"),
];
export const HOSENFARBEN: FarbeInfo[] = [
  f("#5586b9", "Blau", "Blue"), f("#383858", "Nachtblau", "Navy"), f("#8a6a44", "Braun", "Brown"), f("#4a3a30", "Dunkelbraun", "Dark brown"),
  f("#46705a", "Grün", "Green"), f("#6a6a78", "Grau", "Grey"), f("#a85a44", "Ziegel", "Brick"), f("#d8c8a0", "Sand", "Sand"),
];

const w = (id: string, de: string, en: string): WahlInfo => ({ id, name: { de, en } });
export const HAARFORMEN: WahlInfo[] = [
  w("kurz", "Kurz", "Short"), w("kahl", "Glatze", "Bald"), w("locken", "Locken", "Curls"), w("lang", "Lang", "Long"), w("zopf", "Zopf", "Ponytail"),
  w("dutt", "Dutt", "Bun"), w("igel", "Stachelig", "Spiky"), w("pagen", "Bob", "Bob"), w("hahn", "Irokese", "Mohawk"),
];
export const KLEIDER: WahlInfo[] = [
  w("hemd", "Hemd", "Shirt"), w("streifen", "Ringelhemd", "Striped shirt"), w("weste", "Weste", "Vest"), w("schuerze", "Schürze", "Apron"),
  w("kleid", "Kleid", "Dress"), w("robe", "Robe", "Robe"), w("mantel", "Mantel", "Coat"), w("ruestung", "Rüstung", "Armour"),
];
export const ZUBEHOER: WahlInfo[] = [
  w("keins", "Nichts", "None"), w("brille", "Brille", "Glasses"), w("bart", "Vollbart", "Beard"), w("schnauz", "Schnurrbart", "Moustache"),
  w("band", "Stirnband", "Headband"), w("kappe", "Kappe", "Cap"), w("spitzhut", "Spitzhut", "Pointed hat"), w("krone", "Krone", "Crown"),
  w("umhang", "Umhang", "Cape"), w("schal", "Schal", "Scarf"),
];

/** Kleidung, die Rüstung, Kleid usw. ist: die Oberfarbe färbt dort nur Teile (Stahl ist fest) */
export const STAHL_KLEIDER = ["ruestung"];

const LISTEN = { haut: HAUTTOENE.length, haarfarbe: HAARFARBEN.length, ober: OBERFARBEN.length, zier: ZIERFARBEN.length, hose: HOSENFARBEN.length };
const ids = (l: WahlInfo[]) => l.map(x => x.id);

export function kodiere(l: FigurLook): string {
  return ["v2", l.g, l.haut, l.haar, l.haarfarbe, l.kleid, l.ober, l.zier, l.hose, l.zub].join(".");
}

const zahl = (s: string | undefined, max: number, std: number) => { const n = Number(s); return Number.isInteger(n) && n >= 0 && n < max ? n : std; };
const aus = (s: string | undefined, l: WahlInfo[], std: string) => (s && ids(l).includes(s) ? s : std);

/** Text → Aussehen; alte Kennungen („wanderer“) und Unlesbares werden zur passenden Vorlage bzw. zur ersten */
export function leseLook(text: string | undefined | null): FigurLook {
  if (text && text.startsWith("v2.")) {
    const [, g, haut, haar, hf, kleid, ober, zier, hose, zub] = text.split(".");
    return {
      g: g === "w" ? "w" : "m", haut: zahl(haut, LISTEN.haut, 1), haar: aus(haar, HAARFORMEN, "kurz"), haarfarbe: zahl(hf, LISTEN.haarfarbe, 2),
      kleid: aus(kleid, KLEIDER, "hemd"), ober: zahl(ober, LISTEN.ober, 0), zier: zahl(zier, LISTEN.zier, 0), hose: zahl(hose, LISTEN.hose, 0), zub: aus(zub, ZUBEHOER, "keins"),
    };
  }
  const v = VORLAGEN.find(x => x.id === text) ?? VORLAGEN[0];
  return { ...v.look };
}

export interface Vorlage { id: string; name: Text2; look: FigurLook }
const L = (g: Geschlecht, haut: number, haar: string, haarfarbe: number, kleid: string, ober: number, zier: number, hose: number, zub = "keins"): FigurLook =>
  ({ g, haut, haar, haarfarbe, kleid, ober, zier, hose, zub });
const v = (id: string, de: string, en: string, look: FigurLook): Vorlage => ({ id, name: { de, en }, look });

/** Vorlagen: die ersten acht heißen wie die alten Figuren, die übrigen sind neu (Männer und Frauen gemischt) */
export const VORLAGEN: Vorlage[] = [
  v("wanderer", "Wanderer", "Wanderer", L("m", 1, "kurz", 2, "hemd", 0, 0, 0)),
  v("waldlaeufer", "Waldläufer", "Ranger", L("m", 2, "igel", 5, "weste", 3, 2, 2, "kappe")),
  v("magierin", "Magierin", "Mage", L("w", 0, "lang", 7, "robe", 6, 0, 1, "spitzhut")),
  v("haendler", "Händler", "Trader", L("m", 1, "kurz", 5, "mantel", 5, 0, 3, "schnauz")),
  v("schmiedin", "Schmiedin", "Smith", L("w", 3, "zopf", 0, "schuerze", 1, 6, 3)),
  v("gelehrter", "Gelehrter", "Scholar", L("m", 4, "kurz", 6, "robe", 2, 3, 5, "brille")),
  v("heilerin", "Heilerin", "Healer", L("w", 1, "pagen", 3, "kleid", 8, 4, 4, "band")),
  v("dieb", "Schatten", "Shadow", L("m", 1, "kurz", 6, "streifen", 10, 7, 1, "schal")),
  v("ritter", "Ritter", "Knight", L("m", 2, "kurz", 1, "ruestung", 9, 0, 5, "keins")),
  v("ritterin", "Ritterin", "Lady knight", L("w", 2, "zopf", 4, "ruestung", 9, 2, 5, "keins")),
  v("koenigin", "Königin", "Queen", L("w", 0, "locken", 1, "kleid", 6, 0, 1, "krone")),
  v("koenig", "König", "King", L("m", 1, "kurz", 6, "mantel", 2, 0, 5, "krone")),
  v("baeuerin", "Bäuerin", "Farmer", L("w", 2, "dutt", 4, "schuerze", 7, 1, 2, "band")),
  v("bauer", "Bauer", "Farmer", L("m", 3, "kurz", 4, "weste", 11, 2, 2, "kappe")),
  v("barde", "Bänkelsänger", "Bard", L("m", 2, "locken", 3, "streifen", 2, 2, 6, "kappe")),
  v("saengerin", "Sängerin", "Singer", L("w", 4, "locken", 9, "kleid", 7, 0, 1, "band")),
  v("fischer", "Fischer", "Fisher", L("m", 3, "hahn", 0, "streifen", 5, 1, 7, "bart")),
  v("alchemistin", "Alchemistin", "Alchemist", L("w", 1, "dutt", 10, "mantel", 4, 1, 3, "brille")),
  v("einsiedler", "Einsiedler", "Hermit", L("m", 0, "kahl", 6, "robe", 11, 6, 3, "bart")),
  v("abenteurerin", "Abenteurerin", "Adventurer", L("w", 5, "zopf", 3, "weste", 3, 6, 6, "umhang")),
];
export const STANDARD_LOOK = kodiere(VORLAGEN[0].look);

/** Beim Zufall: Frauen- und Männerlooks, damit man schnell etwas Neues sieht */
export function zufallsLook(g: Geschlecht, wuerfel: () => number = Math.random): FigurLook {
  const z = (n: number) => Math.floor(wuerfel() * n);
  const pick = (l: WahlInfo[]) => l[z(l.length)].id;
  const kleider = g === "w" ? KLEIDER : KLEIDER.filter(k => k.id !== "kleid");
  return { g, haut: z(LISTEN.haut), haar: pick(HAARFORMEN), haarfarbe: z(LISTEN.haarfarbe), kleid: pick(kleider), ober: z(LISTEN.ober), zier: z(LISTEN.zier), hose: z(LISTEN.hose), zub: pick(ZUBEHOER) };
}

/** Schichten eines Aussehens in der Reihenfolge von unten nach oben (Dateinamen ohne .png unter figuren/teile/) */
export const schichten = (l: FigurLook) => [`koerper_${l.g}`, `kleid_${l.kleid}`, `haar_${l.haar}`, `zub_${l.zub}`];
