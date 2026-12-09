/**
 * Gegenstände des Bestiariums: Gaben für Wesen (die 18 aus den Bitten), Fundstücke zum Handeln und Ausrüstung.
 * Jeder Gegenstand hat eine Seltenheit (gewöhnlich bis legendär) und einen Wert in Talern.
 * Ausrüstung wirkt im Kartenduell »Drei Orte«: Sie zählt an einem bestimmten Ort dauerhaft zur eigenen Summe,
 * sobald dort eine eigene Karte liegt (ein leerer Ort lässt sich mit Ausrüstung allein nicht gewinnen).
 */
import { GEGENSTAENDE, type Text } from "./daten";
import type { OrtArt } from "./duell";
import type { Stand } from "./stand";
import { DORFLEUTE, erreichbar, streue, zufallAus, type Punkt, type RegionKarte } from "./welt";

export type Seltenheit = "gewoehnlich" | "ungewoehnlich" | "magisch" | "episch" | "legendaer";
export const SELTENHEITEN: Seltenheit[] = ["gewoehnlich", "ungewoehnlich", "magisch", "episch", "legendaer"];
export const SELTENHEIT: Record<Seltenheit, { name: Text; farbe: string; glanz: boolean }> = {
  gewoehnlich: { name: { de: "Gewöhnlich", en: "Common" }, farbe: "#9ca3af", glanz: false },
  ungewoehnlich: { name: { de: "Ungewöhnlich", en: "Uncommon" }, farbe: "#22c55e", glanz: false },
  magisch: { name: { de: "Magisch", en: "Magical" }, farbe: "#3b82f6", glanz: true },
  episch: { name: { de: "Episch", en: "Epic" }, farbe: "#a855f7", glanz: true },
  legendaer: { name: { de: "Legendär", en: "Legendary" }, farbe: "#f59e0b", glanz: true },
};

export type DingArt = "gabe" | "ware" | "ausruestung";
export interface Ding {
  name: Text; icon: string; seltenheit: Seltenheit; art: DingArt;
  /** Wert in Talern: Kaufpreis beim Händler; verkauft bringt es die Hälfte */
  preis: number;
  text?: Text;
  /** Ausrüstung: so viel zählt sie an diesem Ort des Duells dazu (»alle« = an jedem Ort) */
  bonus?: { ort: OrtArt | "alle"; wert: number };
}

const PREIS_GABE: Record<string, number> = { brei: 4, milch: 4, brot: 3, honig: 6, apfel: 2, kraeuter: 5, kerze: 4, laterne: 8, werkzeug: 9, wolle: 4, korn: 5, blume: 2, glocke: 7, schluessel: 8, muenze: 6, ei: 2, fisch: 4, holz: 3 };
const GABEN: Record<string, Ding> = Object.fromEntries(Object.entries(GEGENSTAENDE).map(([id, g]) => [id, {
  ...g, seltenheit: "gewoehnlich" as Seltenheit, art: "gabe" as DingArt, preis: PREIS_GABE[id] ?? 4,
  text: { de: "Eine Gabe: Manches Wesen bittet darum.", en: "A gift: some creature will ask for it." },
}]));

const ware = (icon: string, de: string, en: string, seltenheit: Seltenheit, preis: number, tde: string, ten: string): Ding =>
  ({ icon, name: { de, en }, seltenheit, art: "ware", preis, text: { de: tde, en: ten } });
const ruest = (icon: string, de: string, en: string, seltenheit: Seltenheit, preis: number, ort: OrtArt | "alle", wert: number): Ding =>
  ({ icon, name: { de, en }, seltenheit, art: "ausruestung", preis, bonus: { ort, wert } });

/** Fundstücke: liegen in der Welt, Händler zahlen gut dafür */
const WAREN: Record<string, Ding> = {
  kiesel: ware("🪨", "Glatter Flusskiesel", "Smooth river pebble", "gewoehnlich", 3, "Liegt gut in der Hand. Kinder sammeln so etwas.", "Sits well in the hand. Children collect these."),
  feder: ware("🪶", "Bunte Feder", "Bright feather", "gewoehnlich", 4, "Von welchem Vogel sie stammt, weiß niemand so genau.", "Nobody quite knows which bird it came from."),
  bernstein: ware("🟠", "Bernstein", "Amber", "ungewoehnlich", 14, "Versteinertes Harz. Mit etwas Glück steckt ein Insekt darin.", "Fossil resin. With luck there is an insect inside."),
  kleeblatt: ware("🍀", "Vierblättriges Kleeblatt", "Four-leaf clover", "ungewoehnlich", 12, "Gilt in vielen Ländern als Glücksbringer.", "A lucky charm in many countries."),
  silberring: ware("💍", "Silberring", "Silver ring", "ungewoehnlich", 18, "Schlicht, aber echt. Wer ihn wohl verloren hat?", "Plain but real. Who might have lost it?"),
  bergkristall: ware("💎", "Bergkristall", "Rock crystal", "magisch", 38, "Klar wie Wasser. Früher hielt man ihn für Eis, das nie mehr taut.", "Clear as water. People once thought it was ice that would never thaw."),
  perle: ware("⚪", "Flussperle", "River pearl", "magisch", 44, "Eine Muschel hat Jahre daran gearbeitet.", "A mussel worked on it for years."),
  mondstein: ware("🌙", "Mondstein", "Moonstone", "magisch", 50, "Schimmert, als wäre etwas Mondlicht darin gefangen.", "Shimmers as if a little moonlight were caught inside."),
  runenstein: ware("🗿", "Runenstein", "Rune stone", "episch", 120, "Uralte Zeichen. Gelehrte würden viel dafür geben.", "Ancient signs. Scholars would give a lot for it."),
  sternsplitter: ware("🌠", "Sternsplitter", "Star splinter", "episch", 140, "Ein Stück Meteorit: Eisen, das vom Himmel fiel.", "A piece of meteorite: iron that fell from the sky."),
  phoenixfeder: ware("🔥", "Phönixfeder", "Phoenix feather", "legendaer", 400, "Sie wird nie kalt. In vielen Sagen steht der Phönix für den Neuanfang.", "It never goes cold. In many tales the phoenix stands for a new beginning."),
};

/** Ausrüstung: je Ort des Duells eine in drei Stufen, dazu ein legendäres Stück */
const AUSRUESTUNG: Record<string, Ding> = {
  lederhandschuhe: ruest("🧤", "Lederhandschuhe", "Leather gloves", "ungewoehnlich", 40, "arena", 1),
  rundschild: ruest("🛡️", "Rundschild", "Round shield", "magisch", 110, "arena", 2),
  drachenschild: ruest("🐲", "Drachenschild", "Dragon shield", "episch", 280, "arena", 3),
  zauberkreide: ruest("🖍️", "Zauberkreide", "Spell chalk", "ungewoehnlich", 40, "kreis", 1),
  zauberstab: ruest("🪄", "Zauberstab", "Wand", "magisch", 110, "kreis", 2),
  sternenstab: ruest("🌟", "Sternenstab", "Star staff", "episch", 280, "kreis", 3),
  raetselbuch: ruest("📓", "Rätselbüchlein", "Riddle booklet", "ungewoehnlich", 40, "stein", 1),
  eulenbrille: ruest("👓", "Eulenbrille", "Owl glasses", "magisch", 110, "stein", 2),
  denkerkrone: ruest("👑", "Krone der Denkerin", "Thinker's crown", "episch", 280, "stein", 3),
  filzschuhe: ruest("🥿", "Filzschuhe", "Felt shoes", "ungewoehnlich", 40, "pfad", 1),
  nebelumhang: ruest("🧥", "Nebelumhang", "Mist cloak", "magisch", 110, "pfad", 2),
  schattenmantel: ruest("🦇", "Schattenmantel", "Shadow mantle", "episch", 280, "pfad", 3),
  marktgloeckchen: ruest("🛎️", "Marktglöckchen", "Market bell", "ungewoehnlich", 40, "markt", 1),
  silberfloete: ruest("🎶", "Silberflöte", "Silver flute", "magisch", 110, "markt", 2),
  goldlaute: ruest("🪕", "Goldene Laute", "Golden lute", "episch", 280, "markt", 3),
  lesezeichen: ruest("🔖", "Lexis Lesezeichen", "Lexi's bookmark", "legendaer", 900, "alle", 1),
};

export const DINGE: Record<string, Ding> = { ...GABEN, ...WAREN, ...AUSRUESTUNG };
export const ding = (id: string): Ding | undefined => DINGE[id];
export const verkaufspreis = (id: string) => Math.max(1, Math.floor((DINGE[id]?.preis ?? 2) / 2));

/** Wie viele Ausrüstungsstücke man gleichzeitig trägt */
export const PLAETZE = 3;
/** Höchster Bonus je Ort */
export const BONUS_GRENZE = 3;

/** Tasche gestapelt: gleiche Gegenstände zusammen, seltene zuerst */
export function stapel(tasche: string[]): { id: string; anzahl: number }[] {
  const n = new Map<string, number>();
  for (const id of tasche) n.set(id, (n.get(id) ?? 0) + 1);
  return [...n].map(([id, anzahl]) => ({ id, anzahl }))
    .sort((a, b) => SELTENHEITEN.indexOf(DINGE[b.id]?.seltenheit ?? "gewoehnlich") - SELTENHEITEN.indexOf(DINGE[a.id]?.seltenheit ?? "gewoehnlich") || a.id.localeCompare(b.id));
}

/** Bonus der angelegten Ausrüstung je Ort des Duells (höchstens BONUS_GRENZE) */
export function duellBonus(s: Stand): Partial<Record<OrtArt, number>> {
  const b: Partial<Record<OrtArt, number>> = {};
  const alle: OrtArt[] = ["arena", "kreis", "stein", "pfad", "markt"];
  for (const id of s.ausruestung ?? []) {
    const bo = DINGE[id]?.bonus;
    if (!bo) continue;
    for (const o of bo.ort === "alle" ? alle : [bo.ort]) b[o] = Math.min(BONUS_GRENZE, (b[o] ?? 0) + bo.wert);
  }
  return b;
}

/** Legt ein Stück an (es muss in der Tasche sein und noch nicht angelegt) oder wieder ab. */
export function anlegen(s: Stand, id: string): Stand {
  const an = s.ausruestung ?? [];
  if (an.includes(id)) return { ...s, ausruestung: an.filter(x => x !== id) };
  if (DINGE[id]?.art !== "ausruestung" || !s.tasche.includes(id) || an.length >= PLAETZE) return s;
  return { ...s, ausruestung: [...an, id] };
}

/** Kauft einen Gegenstand, wenn die Taler reichen. */
export function kaufen(s: Stand, id: string): Stand {
  const d = DINGE[id];
  if (!d || (s.taler ?? 0) < d.preis) return s;
  return { ...s, taler: (s.taler ?? 0) - d.preis, tasche: [...s.tasche, id] };
}

/** Verkauft ein Stück aus der Tasche zum halben Wert. Angelegte Ausrüstung legt man dabei ab, wenn es das letzte Stück war. */
export function verkaufen(s: Stand, id: string): Stand {
  const i = s.tasche.indexOf(id);
  if (i < 0) return s;
  const tasche = [...s.tasche.slice(0, i), ...s.tasche.slice(i + 1)];
  const ausruestung = tasche.includes(id) ? s.ausruestung : (s.ausruestung ?? []).filter(x => x !== id);
  return { ...s, tasche, ausruestung, taler: (s.taler ?? 0) + verkaufspreis(id) };
}

/** Was ein Laden führt */
export type Laden = "waren" | "ausruestung" | "schaetze";
export function sortiment(laden: Laden): string[] {
  if (laden === "waren") return Object.keys(GABEN);
  if (laden === "ausruestung") return Object.keys(AUSRUESTUNG).filter(id => ["ungewoehnlich", "magisch"].includes(AUSRUESTUNG[id].seltenheit));
  return Object.keys(AUSRUESTUNG).filter(id => ["episch", "legendaer"].includes(AUSRUESTUNG[id].seltenheit));
}

/** Taler für ein gewonnenes Duell: je Stern des Gegners fünf, der Hüter eines Kapitels dreißig */
export const duellLohn = (sterne: number, hueter = false) => (hueter ? 30 : 5 * sterne);

const FUND: [Seltenheit, number][] = [["gewoehnlich", 0.34], ["ungewoehnlich", 0.36], ["magisch", 0.2], ["episch", 0.08], ["legendaer", 0.02]];

/**
 * Fundstücke einer Karte: wenige feste Stellen, an denen etwas liegt (einmal aufhebbar). Welche Seltenheit, würfelt
 * die Karte fest aus — seltene Stücke glänzen, gewöhnliche liegen still.
 */
export function fundstuecke(ort: string, k: RegionKarte, belegt: Punkt[], leute: Punkt[] = (DORFLEUTE[ort] ?? []).map(n => n.p)): { schluessel: string; gegenstand: string; p: Punkt }[] {
  const rnd = zufallAus(ort + ":funde");
  const frei: Punkt[] = [];
  const da = erreichbar(k);
  for (let y = 1; y < k.hoehe - 1; y++) for (let x = 1; x < k.breite - 1; x++) {
    if (!".:*u".includes(k.raster[y][x]) || !da[y * k.breite + x]) continue;
    const nah = (q: Punkt, d: number) => Math.max(Math.abs(q[0] - x), Math.abs(q[1] - y)) < d;
    if (nah(k.start, 3) || (k.stein && nah(k.stein, 2)) || k.tueren?.some(t => nah(t.p, 2)) || k.ausgaenge?.some(a => nah(a.an, 2))) continue;
    frei.push([x, y]);
  }
  // Poisson-Scheiben: Abstand zu Leuten, Wesen und anderen Gegenständen, untereinander weit gestreut
  const besetzt: Punkt[] = [...belegt, ...leute];
  const anzahl = k.innen ? (rnd() < 0.45 ? 1 : 0) : Math.max(3, Math.round((k.breite * k.hoehe) / 380));
  const out: { schluessel: string; gegenstand: string; p: Punkt }[] = [];
  for (let n = 0; n < anzahl; n++) {
    const p = streue(frei, besetzt, rnd, k.innen ? [3, 2, 1.5] : [9, 7, 5, 3.5, 2.5]);
    if (!p) break;
    besetzt.push(p);
    let w = rnd(), seltenheit: Seltenheit = "gewoehnlich";
    for (const [s, anteil] of FUND) { if (w < anteil) { seltenheit = s; break; } w -= anteil; }
    const pool = Object.keys(WAREN).filter(id => WAREN[id].seltenheit === seltenheit);
    out.push({ schluessel: `${ort}:fund${n}`, gegenstand: pool[Math.floor(rnd() * pool.length)], p });
  }
  return out;
}
