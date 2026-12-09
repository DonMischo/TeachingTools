/**
 * Regionskarte des Bestiariums: Raster (karten/<region>.json, von scripts/bestiarium/*_raster.py),
 * Wegfindung und wo Wesen, Gegenstände und Dorfleute stehen. Alles reproduzierbar je Region,
 * damit man sich sagen kann »der Kobold steht bei der Mühle«.
 */
import DORF from "./karten/village.json";
import WALD from "./karten/forest.json";
import MYTHISCH from "./karten/mythic_forest.json";
import FINSTER from "./karten/dark_forest.json";
import BURG from "./karten/castle.json";
import FRIEDHOF from "./karten/graveyard.json";
import GEWAESSER from "./karten/waters.json";
import MOOR from "./karten/moor.json";
import GEBIRGE from "./karten/mountains.json";
import { SPIELBARE_REGIONEN, type Karte, type WesenText } from "./daten";
import type { Stand } from "./stand";

export type Punkt = [number, number];
export interface RegionKarte {
  breite: number;
  hoehe: number;
  raster: string[];
  /** Gebiet → Rechteck [x0, y0, x1, y1] einschließlich */
  gebiete: Record<string, [number, number, number, number]>;
  objekte: { art: string; x: number; y: number }[];
  start: Punkt;
  bild: string;
}

export const KARTEN_DER_REGIONEN: Record<string, RegionKarte> = {
  village: DORF as unknown as RegionKarte,
  forest: WALD as unknown as RegionKarte,
  mythic_forest: MYTHISCH as unknown as RegionKarte,
  dark_forest: FINSTER as unknown as RegionKarte,
  castle: BURG as unknown as RegionKarte,
  graveyard: FRIEDHOF as unknown as RegionKarte,
  waters: GEWAESSER as unknown as RegionKarte,
  moor: MOOR as unknown as RegionKarte,
  mountains: GEBIRGE as unknown as RegionKarte,
};

// s Pflaster, x/y Knochen, u Höhlenboden
const BEGEHBAR = new Set([".", ",", "b", "f", ":", "*", "s", "x", "y", "u"]);
export const begehbar = (k: RegionKarte, [x, y]: Punkt) => BEGEHBAR.has(k.raster[y]?.[x] ?? "T");

export function gebietVon(k: RegionKarte, [x, y]: Punkt): string | undefined {
  for (const [g, [x0, y0, x1, y1]] of Object.entries(k.gebiete)) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return g;
  return undefined;
}

const N4: Punkt[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Kürzester Weg über begehbare Felder (Breitensuche), ohne Startfeld. `ziel` darf besetzt sein
 * (ein Wesen): dann endet der Weg davor. Kein Weg: leere Liste.
 */
export function weg(k: RegionKarte, von: Punkt, ziel: Punkt, besetzt?: Set<string>): Punkt[] {
  const key = (p: Punkt) => `${p[0]},${p[1]}`;
  const zk = key(ziel);
  const vor = new Map<string, string | null>([[key(von), null]]);
  const q: Punkt[] = [von];
  let ende: string | null = null;
  while (q.length) {
    const p = q.shift()!;
    const pk = key(p);
    if (pk === zk) { ende = pk; break; }
    for (const [dx, dy] of N4) {
      const n: Punkt = [p[0] + dx, p[1] + dy];
      const nk = key(n);
      if (vor.has(nk)) continue;
      if (nk === zk && besetzt?.has(nk)) { vor.set(nk, pk); ende = pk; q.length = 0; break; }
      if (!begehbar(k, n) || besetzt?.has(nk)) continue;
      vor.set(nk, pk);
      q.push(n);
    }
  }
  if (ende === null) return [];
  const pfad: Punkt[] = [];
  for (let c: string | null = ende; c && c !== key(von); c = vor.get(c) ?? null) {
    const [x, y] = c.split(",").map(Number);
    pfad.unshift([x, y]);
  }
  return pfad;
}

/** Kleiner fester Zufall (mulberry32) aus einem Text. */
export function zufallAus(text: string): () => number {
  let a = 0;
  for (let i = 0; i < text.length; i++) a = (Math.imul(a, 31) + text.charCodeAt(i)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const abstand = (a: Punkt, b: Punkt) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

/** Freie Felder für Figuren: Gras oder Feld, nicht auf Wegen/Brücken, nicht am Start, frei nach unten (Figur steht davor). */
/** Boden, auf dem Wesen und Gegenstände stehen dürfen (keine Wege und Brücken). */
const STELLPLATZ = new Set([".", "f", ":", "*", "s", "u"]);
function plaetze(k: RegionKarte, gebiet?: string): Punkt[] {
  const r: Punkt[] = [];
  for (let y = 1; y < k.hoehe - 1; y++) for (let x = 1; x < k.breite - 1; x++) {
    const z = k.raster[y][x];
    if (!STELLPLATZ.has(z)) continue;
    if (abstand([x, y], k.start) < 3) continue;
    if (gebiet && gebietVon(k, [x, y]) !== gebiet) continue;
    // mindestens zwei begehbare Nachbarn, sonst steht es in einer Sackgasse am Waldrand
    if (N4.filter(([dx, dy]) => begehbar(k, [x + dx, y + dy])).length < 3) continue;
    r.push([x, y]);
  }
  return r;
}

/** Fester Platz jedes Wesens der Region in seinem Gebiet (keine zwei direkt nebeneinander). */
export function wesenPlaetze(k: RegionKarte, region: string, wesen: Karte[]): Map<string, Punkt> {
  const rnd = zufallAus(region + ":wesen");
  const belegt: Punkt[] = [];
  const out = new Map<string, Punkt>();
  const freiVon = (p: Punkt) => belegt.every(b => abstand(b, p) > 1);
  for (const w of [...wesen].sort((a, b) => a.id.localeCompare(b.id))) {
    const kandidaten = plaetze(k, w.gebiet).filter(freiVon);
    const pool = kandidaten.length ? kandidaten : plaetze(k).filter(freiVon);
    if (!pool.length) continue;
    const p = pool[Math.floor(rnd() * pool.length)];
    belegt.push(p);
    out.set(w.id, p);
  }
  return out;
}

/** Wie viele Wesen gleichzeitig unterwegs sind: man soll suchen, nicht in einer Menge stehen. */
export const UNTERWEGS = 12;

/**
 * Welche Wesen sind gerade auf der Karte? Noch nicht getroffene, deren Begegnung schon spielbar ist,
 * Gerüchte zuerst, sonst in fester Reihenfolge. Wer getroffen ist, macht Platz für das nächste.
 */
export function unterwegs(region: string, wesen: Karte[], s: Stand, spielbar: (k: Karte) => boolean, n = UNTERWEGS): Karte[] {
  const rnd = zufallAus(region + ":reihe");
  const reihe = [...wesen].sort((a, b) => a.id.localeCompare(b.id)).map(w => ({ w, r: rnd() }));
  const offen = reihe.filter(({ w }) => spielbar(w) && !(s.karten[w.id] === "getroffen" || s.karten[w.id] === "studiert"));
  offen.sort((a, b) => Number(s.karten[b.w.id] === "geruecht") - Number(s.karten[a.w.id] === "geruecht") || a.r - b.r);
  return offen.slice(0, n).map(x => x.w);
}

/** Gegenstände für die Bitten der Wesen: je Wesen mit `hilfe` einer, weit weg von ihm. */
export function gegenstandPlaetze(k: RegionKarte, region: string, texte: Record<string, WesenText>, wesenOrt: Map<string, Punkt>): { schluessel: string; gegenstand: string; p: Punkt }[] {
  const rnd = zufallAus(region + ":dinge");
  const frei = plaetze(k).filter(p => [...wesenOrt.values()].every(w => abstand(w, p) > 1));
  const out: { schluessel: string; gegenstand: string; p: Punkt }[] = [];
  for (const id of Object.keys(texte).sort()) {
    const h = texte[id].hilfe;
    const w = wesenOrt.get(id);
    if (!h || !w) continue;
    const weit = frei.filter(p => abstand(p, w) >= 8 && out.every(o => abstand(o.p, p) > 1));
    const pool = weit.length ? weit : frei;
    if (!pool.length) continue;
    out.push({ schluessel: `${region}:${id}`, gegenstand: h.gegenstand, p: pool[Math.floor(rnd() * pool.length)] });
  }
  return out;
}

/** Dorfleute, die Gerüchte erzählen: feste Figuren an Wegen. */
export const DORFLEUTE: Record<string, { id: string; figur: string; p: Punkt; name: { de: string; en: string } }[]> = {
  village: [
    { id: "lexi", figur: "mage", p: [29, 7], name: { de: "Lexi, die Bibliothekarin", en: "Lexi, the librarian" } },
    { id: "baeckerin", figur: "townsfolk_f", p: [8, 10], name: { de: "Bäckerin Ruth", en: "Ruth the baker" } },
    { id: "schmied", figur: "townsfolk_m", p: [17, 26], name: { de: "Schmied Anton", en: "Anton the smith" } },
    { id: "haendler", figur: "merchant", p: [24, 33], name: { de: "Händler Kemal", en: "Kemal the trader" } },
    { id: "baeuerin", figur: "alchemist", p: [44, 24], name: { de: "Bäuerin Grete", en: "Grete the farmer" } },
    { id: "hueter", figur: "king", p: [31, 27], name: { de: "Dorfhüter Barnabas", en: "Barnabas, keeper of the village" } },
  ],
  forest: [
    { id: "foersterin", figur: "alchemist", p: [10, 9], name: { de: "Försterin Hanna", en: "Hanna the forester" } },
    { id: "holzfaeller", figur: "townsfolk_m", p: [16, 31], name: { de: "Holzfäller Piet", en: "Piet the woodcutter" } },
    { id: "sammlerin", figur: "townsfolk_f", p: [26, 18], name: { de: "Pilzsammlerin Mila", en: "Mila the mushroom picker" } },
    { id: "koehler", figur: "merchant", p: [40, 30], name: { de: "Köhler Jonas", en: "Jonas the charcoal burner" } },
    { id: "hueter", figur: "king", p: [44, 14], name: { de: "Waldhüterin Ylva", en: "Ylva, keeper of the forest" } },
  ],
  mythic_forest: [
    { id: "druide", figur: "alchemist", p: [32, 12], name: { de: "Druide Bran", en: "Bran the druid" } },
    { id: "spielmann", figur: "townsfolk_m", p: [12, 14], name: { de: "Spielmann Fin", en: "Fin the minstrel" } },
    { id: "kraeuterkundige", figur: "townsfolk_f", p: [7, 20], name: { de: "Kräuterkundige Elin", en: "Elin the herbalist" } },
    { id: "hueter", figur: "king", p: [34, 20], name: { de: "Hainhüterin Morwen", en: "Morwen, keeper of the groves" } },
  ],
  dark_forest: [
    { id: "jaegerin", figur: "townsfolk_f", p: [13, 9], name: { de: "Jägerin Edda", en: "Edda the hunter" } },
    { id: "kraeuterweib", figur: "alchemist", p: [14, 22], name: { de: "Kräuterweib Agnes", en: "Agnes the wise woman" } },
    { id: "koehlerin", figur: "merchant", p: [27, 13], name: { de: "Laternenträger Oskar", en: "Oskar the lantern bearer" } },
    { id: "hueter", figur: "king", p: [36, 21], name: { de: "Nachtwächter Rurik", en: "Rurik, the night watchman" } },
  ],
  castle: [
    { id: "kastellan", figur: "merchant", p: [27, 23], name: { de: "Kastellan Gerold", en: "Gerold the castellan" } },
    { id: "ritterin", figur: "townsfolk_f", p: [41, 10], name: { de: "Ritterin Adelheid", en: "Adelheid the knight" } },
    { id: "schatzsucher", figur: "townsfolk_m", p: [7, 21], name: { de: "Schatzsucher Kuno", en: "Kuno the treasure hunter" } },
    { id: "chronistin", figur: "mage", p: [24, 10], name: { de: "Chronistin Irmgard", en: "Irmgard the chronicler" } },
    { id: "hueter", figur: "king", p: [42, 22], name: { de: "Burgherrin Mechthild", en: "Lady Mechthild of the castle" } },
  ],
  graveyard: [
    { id: "totengraeber", figur: "townsfolk_m", p: [14, 14], name: { de: "Totengräber Wendel", en: "Wendel the gravedigger" } },
    { id: "steinmetzin", figur: "townsfolk_f", p: [16, 21], name: { de: "Steinmetzin Hedwig", en: "Hedwig the stonemason" } },
    { id: "laternenfrau", figur: "alchemist", p: [25, 17], name: { de: "Laternenfrau Ottilie", en: "Ottilie of the lanterns" } },
    { id: "faehrmann", figur: "merchant", p: [35, 20], name: { de: "Fährmann Kasimir", en: "Kasimir the ferryman" } },
    { id: "hueter", figur: "king", p: [47, 27], name: { de: "Schwellenhüter Ansgar", en: "Ansgar, keeper of the threshold" } },
  ],
  waters: [
    { id: "fischerin", figur: "townsfolk_f", p: [43, 4], name: { de: "Fischerin Marit", en: "Marit the fisher" } },
    { id: "mueller", figur: "merchant", p: [19, 22], name: { de: "Müller Bendix", en: "Bendix the miller" } },
    { id: "faehrfrau", figur: "alchemist", p: [27, 12], name: { de: "Fährfrau Lene", en: "Lene the ferrywoman" } },
    { id: "angler", figur: "townsfolk_m", p: [8, 22], name: { de: "Angler Ole", en: "Ole the angler" } },
    { id: "hueter", figur: "king", p: [38, 14], name: { de: "Seehüterin Wilma", en: "Wilma, keeper of the lake" } },
  ],
  moor: [
    { id: "torfstecherin", figur: "townsfolk_f", p: [10, 17], name: { de: "Torfstecherin Gesa", en: "Gesa the peat cutter" } },
    { id: "vogelkundler", figur: "mage", p: [20, 9], name: { de: "Vogelkundler Hinnerk", en: "Hinnerk the birdwatcher" } },
    { id: "schaefer", figur: "townsfolk_m", p: [44, 20], name: { de: "Schäfer Jost", en: "Jost the shepherd" } },
    { id: "hueter", figur: "king", p: [37, 11], name: { de: "Steinkreishüterin Brigid", en: "Brigid, keeper of the stones" } },
  ],
  mountains: [
    { id: "hirtin", figur: "townsfolk_f", p: [4, 8], name: { de: "Hirtin Vroni", en: "Vroni the herder" } },
    { id: "saeumer", figur: "merchant", p: [15, 10], name: { de: "Säumer Florian", en: "Florian the muleteer" } },
    { id: "bergfuehrer", figur: "townsfolk_m", p: [25, 15], name: { de: "Bergführer Toni", en: "Toni the mountain guide" } },
    { id: "kristallsucherin", figur: "alchemist", p: [30, 20], name: { de: "Kristallsucherin Afra", en: "Afra the crystal seeker" } },
    { id: "hueter", figur: "king", p: [43, 13], name: { de: "Gipfelhüter Ragnar", en: "Ragnar, keeper of the peaks" } },
  ],
};

/**
 * Reisen: Wer den Hüter einer Region besiegt, dem öffnen sich ihre Nachbarregionen (Design-Plan »Story«).
 * Der Wegweiser steht in jeder spielbaren Region nahe dem Eingang.
 */
export const WEGWEISER: Record<string, Punkt> = { village: [2, 24], forest: [2, 19], mythic_forest: [2, 13], dark_forest: [2, 15], castle: [2, 15], graveyard: [2, 17], waters: [2, 16], moor: [2, 17], mountains: [2, 17] };
export const NACHBARN: Record<string, string[]> = {
  village: ["forest", "castle", "graveyard", "waters"],
  forest: ["village", "mythic_forest", "dark_forest", "moor", "mountains"],
  castle: ["village", "graveyard", "mountains"],
  graveyard: ["village", "castle", "caves"],
  waters: ["village", "sea", "moor"],
  mythic_forest: ["forest", "dark_forest"],
  dark_forest: ["forest", "mythic_forest", "caves"],
  moor: ["forest", "waters"],
  mountains: ["forest", "castle", "caves", "ice"],
};

/** Ein Reiseziel: offen (Hüter einer Nachbarregion besiegt), schon gebaut (Seiten geprüft) und von hier aus erreichbar. */
export function reiseZiele(s: Stand, hier: string): { region: string; offen: boolean; gebaut: boolean; ueber?: string }[] {
  const besiegt = s.hueter ?? [];
  const ziele = new Set([...(NACHBARN[hier] ?? []), ...besiegt.flatMap(r => NACHBARN[r] ?? []), ...besiegt, "village"]);
  ziele.delete(hier);
  return [...ziele].map(region => {
    const ueber = besiegt.find(r => r === region || NACHBARN[r]?.includes(region));
    return { region, offen: region === "village" || !!ueber, gebaut: (SPIELBARE_REGIONEN as readonly string[]).includes(region), ueber: ueber ?? hier };
  }).sort((a, b) => Number(b.offen && b.gebaut) - Number(a.offen && a.gebaut));
}
