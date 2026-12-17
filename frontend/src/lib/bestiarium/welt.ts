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
import HOEHLEN from "./karten/caves.json";
import GEBIRGE from "./karten/mountains.json";
import UNTERWELT_KARTE from "./karten/underworld.json";
import { HIMMELSTORE } from "./himmel";
import WUESTE_KARTE from "./karten/desert.json";
import MEER_KARTE from "./karten/sea.json";
import REGENWALD_KARTE from "./karten/rainforest.json";
import EIS_KARTE from "./karten/ice.json";
import HIMMEL_KARTE from "./karten/sky.json";
import DORF_JAPAN from "./karten/village_japan.json";
import DORF_AFRICA from "./karten/village_africa.json";
import DORF_OCEANIA from "./karten/village_oceania.json";
import DORF_SOUTHEAST_ASIA from "./karten/village_southeast_asia.json";
import DORF_STEPPE from "./karten/village_steppe.json";
import DORF_AMERICAS from "./karten/village_americas.json";
import DORF_CHINA from "./karten/village_china.json";
import DORF_INDIA from "./karten/village_india.json";
import DORF_MIDDLE_EAST from "./karten/village_middle_east.json";
import { KULTUR_LEUTE, ROLLEN } from "./kulturleute";
import { KULTURDOERFER } from "./kulturdaten";
import STADT_KARTE from "./karten/city.json";
import INNEN from "./karten/innen.json";
import { SPIELBARE_REGIONEN, type Karte, type Text, type WesenText } from "./daten";
import type { Stand } from "./stand";

export type Punkt = [number, number];
/** Feld vor einer Tür: wer darauf tritt, wechselt nach `ziel` (Innenraum oder zurück nach draußen auf `an`). */
export interface Tuer { p: Punkt; ziel: string; an?: Punkt; name?: Text; /** Treppe in ein anderes Geschoss desselben Hauses */ treppe?: "auf" | "ab" }
/** Randfeld eines Weges in die Nachbarregion; man kommt dort auf `an` heraus. */
export interface Ausgang { p: Punkt; ziel: string; an: Punkt }
export interface RegionKarte {
  breite: number;
  hoehe: number;
  raster: string[];
  /** Höhenstufe je Feld (Ziffern 0–3, topografie.py); an den Stufenkanten liegen Klippen »K« (sperren) und Treppen »/« im Raster */
  stufen?: string[];
  /** Das Raster ohne Klippen und Treppen (nur für topografie.py und die Maler) */
  raster_eben?: string[];
  /** Gebiet → Rechteck [x0, y0, x1, y1] einschließlich */
  gebiete: Record<string, [number, number, number, number]>;
  objekte: { art: string; x: number; y: number }[];
  start: Punkt;
  bild: string;
  /** Teleportstein der Karte */
  stein?: Punkt;
  ausgaenge?: Ausgang[];
  /** Das Raster vor dem Zuwachsen geschlossener Wege (umland.ts), nur auf Karten mit so einem Stumpf; siehe platzKarte */
  platzRaster?: string[];
  tueren?: Tuer[];
  /** nur Innenräume: zu welcher Region und welchem Gebiet sie gehören, wie sie heißen */
  innen?: unknown;
  region?: string;
  /** Licht und Felsfarbe einer anderen Region (Höhlen im Gebirge sehen aus wie »caves«) */
  stimmung?: string;
  gebiet?: string;
  name?: Text;
  /** Kulturdörfer: Platz der Dorfleute je Rolle (vom Karten-Generator gesucht) */
  leute?: Record<string, Punkt>;
  /** Karte mit Umland (umland.ts): Rechteck des handgebauten Kerns [x, y, Breite, Höhe] */
  kern?: [number, number, number, number];
  /** Höhlen und Minen: Felder mit Grubengleis (begehbar; 2D gemalt, in 3D die Gleise der Tropfsteinhöhle) */
  gleise?: Punkt[];
  /** Unterwelt: Wasser ab dieser Spalte ist Glut (2D gemalt in karte_malen.py, 3D in hoehlenwelt.ts) */
  glut_ab?: number;
  /** Unterwelt: ab dieser Spalte (Kernkarte) beginnt Hel, die nordische Unterwelt (bis glut_ab); Wasser dort ist Eis */
  hel_ab?: number;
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
  caves: HOEHLEN as unknown as RegionKarte,
  mountains: GEBIRGE as unknown as RegionKarte,
  underworld: UNTERWELT_KARTE as unknown as RegionKarte,
  desert: WUESTE_KARTE as unknown as RegionKarte,
  sea: MEER_KARTE as unknown as RegionKarte,
  rainforest: REGENWALD_KARTE as unknown as RegionKarte,
  ice: EIS_KARTE as unknown as RegionKarte,
  sky: HIMMEL_KARTE as unknown as RegionKarte,
  // Kulturdörfer (kulturdaten.ts)
  village_japan: DORF_JAPAN as unknown as RegionKarte,
  village_africa: DORF_AFRICA as unknown as RegionKarte,
  village_oceania: DORF_OCEANIA as unknown as RegionKarte,
  village_southeast_asia: DORF_SOUTHEAST_ASIA as unknown as RegionKarte,
  village_steppe: DORF_STEPPE as unknown as RegionKarte,
  village_americas: DORF_AMERICAS as unknown as RegionKarte,
  village_china: DORF_CHINA as unknown as RegionKarte,
  village_india: DORF_INDIA as unknown as RegionKarte,
  village_middle_east: DORF_MIDDLE_EAST as unknown as RegionKarte,
};

// Himmelstore (himmel.ts): Die Bögen kommen hier in die Karten, damit ein neu gerasterter Kartenstand sie nicht verliert
for (const tor of HIMMELSTORE) KARTEN_DER_REGIONEN[tor.ort].objekte.push({ art: "ruinenbogen", x: tor.x, y: tor.y });

/** Die Hauptstadt: Knotenpunkt aller Teleportsteine, kein eigenes Kapitel. */
export const STADT = "city";
export const STADT_NAME: Text = { de: "Aldermark, die Hauptstadt", en: "Aldermark, the capital" };
/** Alle Karten, auf denen man stehen kann: Regionen, Hauptstadt, Innenräume. */
export const ORTE: Record<string, RegionKarte> = {
  ...KARTEN_DER_REGIONEN,
  [STADT]: STADT_KARTE as unknown as RegionKarte,
  ...(INNEN as unknown as Record<string, RegionKarte>),
};
/** Region, zu der ein Ort gehört (ein Innenraum zählt zu seiner Region). */
export const regionVon = (ort: string) => ORTE[ort]?.region ?? ort;
export const ortName = (ort: string): Text | undefined => (ort === STADT ? STADT_NAME : ORTE[ort]?.name);

// s Pflaster, x/y Knochen, u Höhlenboden
const BEGEHBAR = new Set([".", ",", "b", "f", ":", "*", "s", "x", "y", "u", "/"]);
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

const ERREICHBAR = new WeakMap<RegionKarte, Uint8Array>();
/** Felder, die man vom Start der Karte aus zu Fuß erreicht (1 = erreichbar), als Feld y·Breite + x */
export function erreichbar(k: RegionKarte): Uint8Array {
  let da = ERREICHBAR.get(k);
  if (da) return da;
  da = new Uint8Array(k.breite * k.hoehe);
  const q = [k.start[1] * k.breite + k.start[0]];
  da[q[0]] = 1;
  for (let n = 0; n < q.length; n++) {
    const x = q[n] % k.breite, y = (q[n] - x) / k.breite;
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= k.breite || ny >= k.hoehe || da[ny * k.breite + nx] || !begehbar(k, [nx, ny])) continue;
      da[ny * k.breite + nx] = 1;
      q.push(ny * k.breite + nx);
    }
  }
  ERREICHBAR.set(k, da);
  return da;
}

const abstand = (a: Punkt, b: Punkt) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

/** Freie Felder für Figuren: Gras oder Feld, nicht auf Wegen/Brücken, nicht am Start, frei nach unten (Figur steht davor). */
const VOR_DEM_ZUWACHS = new WeakMap<RegionKarte, RegionKarte>();
/**
 * Worauf Plätze gewürfelt werden: das Raster von vor dem Zuwachsen. Aus den freien Feldern wird der Reihe nach gezogen, schon
 * wenige geänderte Felder würden sonst Wesen und Fundstücke der ganzen Karte umsetzen.
 */
export function platzKarte(k: RegionKarte): RegionKarte {
  if (!k.platzRaster) return k;
  let p = VOR_DEM_ZUWACHS.get(k);
  if (!p) VOR_DEM_ZUWACHS.set(k, p = { ...k, raster: k.platzRaster, platzRaster: undefined });
  return p;
}

/** Boden, auf dem Wesen und Gegenstände stehen dürfen (keine Wege und Brücken). */
const STELLPLATZ = new Set([".", "f", ":", "*", "s", "u"]);
export function plaetze(karte: RegionKarte, gebiet?: string): Punkt[] {
  const k = platzKarte(karte);
  const r: Punkt[] = [];
  const da = erreichbar(k);
  for (let y = 1; y < k.hoehe - 1; y++) for (let x = 1; x < k.breite - 1; x++) {
    const z = k.raster[y][x];
    if (!STELLPLATZ.has(z) || !da[y * k.breite + x]) continue;
    if (abstand([x, y], k.start) < 3) continue;
    if (k.stein && abstand([x, y], k.stein) < 2) continue;
    if (k.tueren?.some(t => abstand([x, y], t.p) < 2) || k.ausgaenge?.some(a => abstand([x, y], a.an) < 2)) continue;
    if (gebiet && gebietVon(k, [x, y]) !== gebiet) continue;
    // mindestens zwei begehbare Nachbarn, sonst steht es in einer Sackgasse am Waldrand
    if (N4.filter(([dx, dy]) => begehbar(k, [x + dx, y + dy])).length < 3) continue;
    r.push([x, y]);
  }
  return r;
}

const weite = (a: Punkt, b: Punkt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Poisson-Scheiben-Streuung: Ein neuer Platz hält zu allem schon Belegten einen Mindestabstand; findet sich keiner,
 * wird der Abstand schrittweise kleiner. So stehen Wesen, Leute und Gegenstände locker verteilt statt aufeinander.
 */
export function streue(kandidaten: Punkt[], belegt: Punkt[], rnd: () => number, radien: number[]): Punkt | undefined {
  for (const r of radien) {
    const pool = kandidaten.filter(p => belegt.every(b => weite(b, p) >= r));
    if (pool.length) return pool[Math.floor(rnd() * pool.length)];
  }
  return undefined;
}

/** Wo auf dieser Karte Leute stehen (dort liegt nichts und steht kein Wesen) */
const leuteAuf = (ort: string): Punkt[] => (DORFLEUTE[ort] ?? []).map(n => n.p);

/** Fester Platz jedes Wesens der Region in seinem Gebiet, locker gestreut und mit Abstand zu den Dorfleuten. */
export function wesenPlaetze(k: RegionKarte, region: string, wesen: Karte[], leute: Punkt[] = leuteAuf(region)): Map<string, Punkt> {
  const rnd = zufallAus(region + ":wesen");
  const belegt: Punkt[] = [...leute];
  const out = new Map<string, Punkt>();
  const alle = plaetze(k);
  for (const w of [...wesen].sort((a, b) => a.id.localeCompare(b.id))) {
    const imGebiet = alle.filter(p => gebietVon(k, p) === w.gebiet);
    const p = streue(imGebiet, belegt, rnd, [4, 3, 2.3, 1.5]) ?? streue(alle, belegt, rnd, [3, 2, 1.5]);
    if (!p) continue;
    belegt.push(p);
    out.set(w.id, p);
  }
  return out;
}

/** Wie viele Wesen höchstens in einem Innenraum wohnen. */
const JE_RAUM = 2;

/**
 * Wo steht jedes Wesen der Region: draußen (wesenPlaetze) oder in einem Haus seines Gebiets?
 * Je Innenraum ziehen bis zu zwei Wesen des passenden Gebiets ein — Hausgeister wohnen im Haus.
 */
export function wesenOrte(region: string, wesen: Karte[]): Map<string, { ort: string; p: Punkt }> {
  const out = new Map<string, { ort: string; p: Punkt }>();
  const k = KARTEN_DER_REGIONEN[region];
  if (!k) return out;
  for (const [id, p] of wesenPlaetze(k, region, wesen)) out.set(id, { ort: region, p });
  const rnd = zufallAus(region + ":innen");
  const raeume = Object.entries(ORTE).filter(([, r]) => r.region === region && r.gebiet).sort(([a], [b]) => a.localeCompare(b));
  for (const [ort, raum] of raeume) {
    const draussen = wesen.filter(w => w.gebiet === raum.gebiet && out.get(w.id)?.ort === region).sort((a, b) => a.id.localeCompare(b.id));
    const frei = plaetze(raum).filter(p => leuteAuf(ort).every(n => weite(n, p) >= 2));
    const hoechstens = raum.innen ? JE_RAUM : 6;   // eine Höhle im Berg ist groß: dort wohnen mehr
    for (let i = 0; i < hoechstens && draussen.length && frei.length; i++) {
      const w = draussen.splice(Math.floor(rnd() * draussen.length), 1)[0];
      const j = Math.floor(rnd() * frei.length);
      const p = frei[j];
      for (let n = frei.length - 1; n >= 0; n--) if (abstand(frei[n], p) <= 1) frei.splice(n, 1);
      out.set(w.id, { ort, p });
    }
  }
  return out;
}

/** Feld neben dem Teleportstein, auf dem man ankommt. */
export function ankunftAmStein(k: RegionKarte): Punkt {
  if (!k.stein) return k.start;
  const [x, y] = k.stein;
  return ([[x, y + 1], [x + 1, y], [x - 1, y], [x, y - 1]] as Punkt[]).find(p => begehbar(k, p)) ?? k.start;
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

/** In welchem Raum (Vorlage des Innenraums) ein Gegenstand natürlich liegt: Hammer in der Schmiede, Milch in der Küche … */
const IM_HAUS: Record<string, string[]> = {
  werkzeug: ["schmiede"], brot: ["backstube"], honig: ["backstube", "wohnhaus"], milch: ["wohnhaus", "huette", "scheune"],
  brei: ["wohnhaus", "huette", "wirtshaus"], ei: ["scheune"], korn: ["muehle", "scheune"], wolle: ["wohnhaus", "huette"],
  kerze: ["wohnhaus", "kapelle", "huette"], glocke: ["kapelle"], muenze: ["wirtshaus"], schluessel: ["wohnhaus", "turm"],
  laterne: ["schmiede", "turm", "scheune"], holz: ["schmiede", "huette"],
};
/** Draußen: Zeichen auf dem Feld (selbst) oder in der Nachbarschaft (nah), Objekte in der Nähe (objekt) */
const DRAUSSEN: Record<string, { selbst?: string; nah?: string; objekt?: string[] }> = {
  apfel: { nah: "T" }, blume: { selbst: "*" }, kraeuter: { nah: "TD*" }, fisch: { nah: "~l" }, holz: { objekt: ["stumpf", "stamm"], nah: "T" },
  korn: { nah: "f" },
};

/** Felder (draußen), auf denen ein Gegenstand natürlich liegt; leer, wenn die Karte nichts Passendes hat */
function natuerlichDraussen(k: RegionKarte, id: string, frei: Punkt[]): Punkt[] {
  const r = DRAUSSEN[id];
  if (!r) return [];
  return frei.filter(([x, y]) => {
    if (r.selbst && !r.selbst.includes(k.raster[y][x])) return false;
    if (!r.nah && !r.objekt) return true;
    let da = false;
    if (r.nah) for (let dy = -1; dy <= 1 && !da; dy++) for (let dx = -1; dx <= 1; dx++) if (r.nah.includes(k.raster[y + dy]?.[x + dx] ?? " ")) { da = true; break; }
    return da || (!!r.objekt && k.objekte.some(o => r.objekt!.includes(o.art) && abstand([o.x + 1, o.y + 1], [x, y]) <= 3));
  });
}

/** Felder im Innenraum, auf denen etwas liegen kann: Boden neben einem Möbelstück, nicht an der Tür */
function innenFelder(k: RegionKarte): Punkt[] {
  const da = erreichbar(k);
  const r: Punkt[] = [];
  for (let y = 1; y < k.hoehe - 1; y++) for (let x = 1; x < k.breite - 1; x++) {
    if (k.raster[y][x] !== "." || !da[y * k.breite + x]) continue;
    if (k.tueren?.some(t => abstand([x, y], t.p) < 2)) continue;
    let moebel = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (k.raster[y + dy]?.[x + dx] === "M") moebel = true;
    if (moebel) r.push([x, y]);
  }
  return r;
}

/**
 * Gegenstände für die Bitten der Wesen: je Wesen mit `hilfe` einer, weit weg von ihm. Wo es zu der Sache passt, liegt sie
 * dort, wo man sie natürlich findet: der Hammer in der Schmiede, die Milch im Haus, der Fisch am Wasser, das Feuerholz am Stumpf.
 * `ort` fehlt für Stücke, die draußen auf der Regionskarte liegen, sonst ist es der Innenraum.
 */
export function gegenstandPlaetze(karte: RegionKarte, region: string, texte: Record<string, WesenText>, wesenOrt: Map<string, Punkt>, leute: Punkt[] = leuteAuf(region)): { schluessel: string; gegenstand: string; p: Punkt; ort?: string }[] {
  const k = platzKarte(karte);
  const rnd = zufallAus(region + ":dinge");
  // nichts liegt auf oder neben Leuten und Wesen; untereinander halten die Gegenstände Abstand (Poisson-Scheiben)
  const belegt: Punkt[] = [...leute, ...wesenOrt.values()];
  const frei = plaetze(k);
  const raeume = Object.entries(ORTE).filter(([id, o]) => o.region === region && id !== region && !/-ogd+$/.test(id) && o.innen);
  const innenBelegt = new Map<string, Punkt[]>();
  const out: { schluessel: string; gegenstand: string; p: Punkt; ort?: string }[] = [];
  for (const id of Object.keys(texte).sort()) {
    const h = texte[id].hilfe;
    const w = wesenOrt.get(id);
    if (!h || !w) continue;
    const schluessel = `${region}:${id}`;
    // 1. im passenden Raum
    const passend = raeume.filter(([, o]) => IM_HAUS[h.gegenstand]?.includes((o.innen as { vorlage: string }).vorlage));
    if (passend.length) {
      const [raumId, raum] = passend[Math.floor(rnd() * passend.length)];
      const bel = innenBelegt.get(raumId) ?? [];
      const p = streue(innenFelder(raum), bel, rnd, [3, 2, 1]);
      if (p) {
        bel.push(p);
        innenBelegt.set(raumId, bel);
        out.push({ schluessel, gegenstand: h.gegenstand, p, ort: raumId });
        continue;
      }
    }
    // 2. draußen an einer passenden Stelle (Wasser, Bäume, Wiese, Stumpf …), weit weg vom Wesen
    const natuerlich = natuerlichDraussen(k, h.gegenstand, frei);
    const weit = (natuerlich.length ? natuerlich : frei).filter(p => abstand(p, w) >= 8);
    const p = streue(weit, belegt, rnd, [4, 3, 2.3]) ?? streue(natuerlich.length ? natuerlich : frei, belegt, rnd, [3, 2.3, 1.5]) ?? streue(frei, belegt, rnd, [3, 2.3, 1.5]);
    if (!p) continue;
    belegt.push(p);
    out.push({ schluessel, gegenstand: h.gegenstand, p });
  }
  return out;
}

/** Dorfleute, die Gerüchte erzählen: feste Figuren an Wegen. */
export const DORFLEUTE: Record<string, { id: string; figur: string; /** 3D-Figur aus den NPC-Modellen (<beruf>_<m|w>, siehe scripts/avatare/npcs.py); ohne Angabe die Figur zur Pixelfigur */ look?: string; p: Punkt; name: { de: string; en: string }; satz?: { de: string; en: string }; /** führt einen Laden */ laden?: "waren" | "ausruestung" | "schaetze" | "grund" | "schmiede" | "arena" | "koeder" }[]> = {
  city: [
    { id: "wache", figur: "townsfolk_m", look: "waechter_m", p: [36, 45], name: { de: "Torwächter Hartmut", en: "Hartmut the gate guard" },
      satz: { de: "Durch das Südtor kommst du ins Dorf. Jede Region hat einen blauen Stein: Berühr ihn, dann bringt er dich jederzeit hierher zurück.", en: "The south gate leads to the village. Every region has a blue stone: touch it, and it will bring you back here any time." } },
    { id: "pruefer", figur: "king", look: "adlige_m", p: [43, 25], name: { de: "Stufenprüfer Alderic", en: "Alderic the examiner" },
      satz: { de: "Ich prüfe, wer reif für die nächste Stufe ist. Wer die drei Hüter einer Stufe geschlagen hat, tritt bei mir zur Prüfung an.", en: "I test who is ready for the next level. Whoever has beaten the three keepers of a level faces me in the examination." } },
    { id: "marktfrau", figur: "townsfolk_f", look: "haendler_w", p: [35, 29], name: { de: "Marktfrau Jorinde", en: "Jorinde the market woman" }, laden: "waren",
      satz: { de: "Die Große Bibliothek steht drüben, östlich vom Kanal, unter der grünen Kuppel. Oben im Norden thront die Burg. Lexi wartet dort auf die verlorenen Seiten.", en: "The Great Library stands east of the canal, under the green dome. Lexi is waiting there for the lost pages." } },
    { id: "spielmann", figur: "merchant", look: "barde_m", p: [40, 29], name: { de: "Bänkelsänger Veit", en: "Veit the ballad singer" },
      satz: { de: "Hinter jedem Tor liegt ein anderes Land: Wälder, Burgen, stille Seen. Wer den Hüter einer Gegend schlägt, dem öffnen sich ihre Wege.", en: "Beyond every gate lies another land: forests, castles, quiet lakes. Beat the keeper of a region and its roads open to you." } },
    { id: "vogt", figur: "king", look: "adlige_m", p: [40, 16], name: { de: "Burgvogt Leuthold", en: "Leuthold the castle steward" },
      satz: { de: "Willkommen auf der Burg Aldermark. Im Rittersaal hängen die Banner aller Gegenden, in denen Seiten des Bestiariums verstreut liegen.", en: "Welcome to Aldermark Castle. In the great hall hang the banners of every land where pages of the bestiary lie scattered." } },
    { id: "studentin", figur: "townsfolk_f", look: "gelehrte_w", p: [46, 17], name: { de: "Studentin Mira", en: "Mira the student" } },
    { id: "fischhaendlerin", figur: "townsfolk_f", look: "fischer_w", p: [37, 25], name: { de: "Fischhändlerin Sunniva", en: "Sunniva the fishmonger" } },
    { id: "strassenmusikerin", figur: "townsfolk_f", look: "barde_w", p: [19, 24], name: { de: "Straßenmusikerin Lio", en: "Lio the street musician" } },
    { id: "stadtwache", figur: "townsfolk_m", look: "waechter_m", p: [33, 16], name: { de: "Stadtwache Bertram", en: "Bertram the city guard" } },
    { id: "hausierer", figur: "merchant", look: "haendler_m", p: [46, 30], name: { de: "Hausierer Pit", en: "Pit the peddler" }, laden: "grund" },
    { id: "fallensteller", figur: "townsfolk_m", look: "jaeger_m", p: [26, 15], name: { de: "Fallensteller Rufus", en: "Rufus the trapper" }, laden: "koeder" },
    { id: "arenameister", figur: "townsfolk_m", look: "waechter_m", p: [29, 31], name: { de: "Arenameister Brutus", en: "Brutus the arena master" }, laden: "arena" },
  ],
  "city-burg0": [],
  "city-gildenhaus0": [
    { id: "gildenmeister", figur: "king", look: "haendler_m", p: [9, 7], name: { de: "Gildenmeister Ortwin", en: "Ortwin the guild master" }, laden: "schaetze" },
  ],
  "city-schmiede0": [
    { id: "ruestmeisterin", figur: "townsfolk_f", look: "schmied_w", p: [9, 7], name: { de: "Rüstmeisterin Brunhild", en: "Brunhild the armourer" }, laden: "ausruestung" },
    { id: "schmied", figur: "townsfolk_m", look: "schmied_m", p: [13, 6], name: { de: "Schmied Hagen", en: "Hagen the smith" }, laden: "schmiede" },
  ],
  "city-bibliothek0": [
    { id: "lexi", figur: "mage", p: [11, 6], name: { de: "Lexi, die Bibliothekarin", en: "Lexi, the librarian" } },
  ],
  village: [
    { id: "lexi", figur: "townsfolk_m", look: "gelehrte_m", p: [29, 7], name: { de: "Theo, der Dorfbibliothekar", en: "Theo, the village librarian" } },
    { id: "baeckerin", figur: "townsfolk_f", look: "baecker_w", p: [8, 10], name: { de: "Bäckerin Ruth", en: "Ruth the baker" } },
    { id: "schmied", figur: "townsfolk_m", look: "schmied_m", p: [17, 26], name: { de: "Schmied Anton", en: "Anton the smith" } },
    { id: "haendler", figur: "merchant", look: "haendler_m", p: [24, 33], name: { de: "Händler Kemal", en: "Kemal the trader" }, laden: "waren" },
    { id: "baeuerin", figur: "alchemist", look: "bauer_w", p: [44, 24], name: { de: "Bäuerin Grete", en: "Grete the farmer" } },
    { id: "hueter", figur: "bes_hueter_village", look: "waechter_m", p: [31, 27], name: { de: "Dorfhüter Barnabas", en: "Barnabas, keeper of the village" } },
    { id: "fischer", figur: "townsfolk_m", look: "fischer_m", p: [28, 19], name: { de: "Fischer Matti", en: "Matti the fisher" } },
    { id: "saengerin", figur: "townsfolk_f", look: "barde_w", p: [34, 14], name: { de: "Sängerin Pippa", en: "Pippa the singer" } },
    { id: "kraeuterfrau", figur: "alchemist", look: "heiler_w", p: [42, 16], name: { de: "Kräuterfrau Lotte", en: "Lotte the herb woman" } },
  ],
  forest: [
    { id: "foersterin", figur: "alchemist", look: "jaeger_w", p: [10, 9], name: { de: "Försterin Hanna", en: "Hanna the forester" } },
    { id: "sammlerin", figur: "townsfolk_f", look: "heiler_w", p: [26, 18], name: { de: "Pilzsammlerin Mila", en: "Mila the mushroom picker" } },
    { id: "jaeger", figur: "townsfolk_m", look: "jaeger_m", p: [40, 30], name: { de: "Jäger Konrad", en: "Konrad the hunter" } },
    { id: "hueter", figur: "bes_hueter_forest", look: "druide_w", p: [44, 14], name: { de: "Waldhüterin Ylva", en: "Ylva, keeper of the forest" } },
  ],
  village_japan: [
    { id: "hueter", figur: "bes_hueter_village_japan", look: "druide_w", p: [19, 12], name: { de: "Schreinhüterin Haruka", en: "Haruka, keeper of the shrine" },
      satz: { de: "Der Schrein ist älter als das Dorf. Wer hier etwas sucht, sollte leise sein und mit offenen Augen gehen.", en: "The shrine is older than the village. If you seek something here, walk quietly and keep your eyes open." } },
    { id: "priester", figur: "alchemist", look: "gelehrte_m", p: [16, 11], name: { de: "Schreinwächter Daichi", en: "Daichi the shrine guardian" },
      satz: { de: "Unter dem Torii geht man in die Welt der Geister hinüber. Verneige dich, bevor du das Tor durchquerst.", en: "Beneath the torii you step into the world of spirits. Bow before you pass through the gate." } },
    { id: "teemeisterin", figur: "townsfolk_f", look: "haendler_w", p: [43, 24], name: { de: "Teemeisterin Sachiko", en: "Sachiko the tea mistress" }, laden: "waren",
      satz: { de: "Setz dich einen Augenblick. Wer Tee trinkt, hört, was das Dorf flüstert: Füchse, Katzen und alte Schirme, die nachts herumgehen.", en: "Sit for a moment. Whoever drinks tea hears what the village whispers: foxes, cats and old umbrellas that wander by night." } },
    { id: "reisbauer", figur: "townsfolk_m", look: "bauer_m", p: [45, 9], name: { de: "Reisbauer Kenji", en: "Kenji the rice farmer" },
      satz: { de: "Auf den Feldern steht ein Strohmann, der mir nicht gehört. Und im Fluss badet etwas, das kein Fisch ist.", en: "A scarecrow stands in my fields that is not mine. And something is bathing in the river that is no fish." } },
    { id: "holzfaeller", figur: "townsfolk_m", look: "jaeger_m", p: [5, 8], name: { de: "Holzfäller Tarō", en: "Tarō the woodcutter" },
      satz: { de: "Im Bambushain bleibt man nie allein. Es klopft, wo kein Specht sitzt, und es lacht, wo niemand steht.", en: "You are never alone in the bamboo grove. Something knocks where no woodpecker sits and laughs where nobody stands." } },
  ],
  mythic_forest: [
    { id: "druide", figur: "alchemist", look: "druide_m", p: [32, 12], name: { de: "Druide Bran", en: "Bran the druid" } },
    { id: "spielmann", figur: "townsfolk_m", look: "barde_m", p: [12, 14], name: { de: "Spielmann Fin", en: "Fin the minstrel" } },
    { id: "kraeuterkundige", figur: "townsfolk_f", look: "heiler_w", p: [7, 20], name: { de: "Kräuterkundige Elin", en: "Elin the herbalist" } },
    { id: "hueter", figur: "bes_hueter_mythic_forest", look: "druide_w", p: [34, 20], name: { de: "Hainhüterin Morwen", en: "Morwen, keeper of the groves" } },
    { id: "faehrtenleserin", figur: "townsfolk_f", look: "jaeger_w", p: [22, 16], name: { de: "Fährtenleserin Nia", en: "Nia the tracker" } },
    { id: "sternenseher", figur: "mage", look: "gelehrte_m", p: [20, 8], name: { de: "Sternenseher Liran", en: "Liran the stargazer" } },
  ],
  dark_forest: [
    { id: "jaegerin", figur: "townsfolk_f", look: "jaeger_w", p: [13, 9], name: { de: "Jägerin Edda", en: "Edda the hunter" } },
    { id: "kraeuterweib", figur: "alchemist", look: "heiler_w", p: [14, 22], name: { de: "Kräuterweib Agnes", en: "Agnes the wise woman" } },
    { id: "koehlerin", figur: "merchant", look: "laternentraeger_m", p: [27, 13], name: { de: "Laternenträger Oskar", en: "Oskar the lantern bearer" } },
    { id: "hueter", figur: "bes_hueter_dark_forest", look: "waechter_m", p: [36, 21], name: { de: "Nachtwächter Rurik", en: "Rurik, the night watchman" } },
    { id: "kerzenzieher", figur: "merchant", look: "laternentraeger_m", p: [20, 17], name: { de: "Kerzenzieher Ambros", en: "Ambros the chandler" } },
    { id: "jaeger", figur: "townsfolk_m", look: "jaeger_m", p: [22, 25], name: { de: "Jäger Benno", en: "Benno the hunter" } },
  ],
  castle: [
    { id: "kastellan", figur: "merchant", look: "waechter_m", p: [27, 23], name: { de: "Kastellan Gerold", en: "Gerold the castellan" } },
    { id: "ritterin", figur: "townsfolk_f", look: "waechter_w", p: [41, 10], name: { de: "Ritterin Adelheid", en: "Adelheid the knight" } },
    { id: "schatzsucher", figur: "townsfolk_m", look: "forscher_m", p: [7, 21], name: { de: "Schatzsucher Kuno", en: "Kuno the treasure hunter" } },
    { id: "chronistin", figur: "mage", look: "gelehrte_w", p: [24, 10], name: { de: "Chronistin Irmgard", en: "Irmgard the chronicler" } },
    { id: "hueter", figur: "bes_hueter_castle", look: "adlige_w", p: [42, 22], name: { de: "Burgherrin Mechthild", en: "Lady Mechthild of the castle" } },
    { id: "torwaechterin", figur: "townsfolk_f", look: "waechter_w", p: [20, 17], name: { de: "Torwächterin Fenja", en: "Fenja the gatekeeper" } },
    { id: "hofdame", figur: "townsfolk_f", look: "adlige_w", p: [31, 16], name: { de: "Hofdame Rosalind", en: "Rosalind, lady of the court" } },
    { id: "schreiber", figur: "townsfolk_m", look: "gelehrte_m", p: [19, 25], name: { de: "Schreiber Tomas", en: "Tomas the scribe" } },
  ],
  graveyard: [
    { id: "totengraeber", figur: "townsfolk_m", look: "bauer_m", p: [14, 14], name: { de: "Totengräber Wendel", en: "Wendel the gravedigger" } },
    { id: "steinmetzin", figur: "townsfolk_f", look: "schmied_w", p: [16, 21], name: { de: "Steinmetzin Hedwig", en: "Hedwig the stonemason" } },
    { id: "laternenfrau", figur: "alchemist", look: "laternentraeger_w", p: [25, 17], name: { de: "Laternenfrau Ottilie", en: "Ottilie of the lanterns" } },
    { id: "faehrmann", figur: "merchant", look: "fischer_m", p: [35, 20], name: { de: "Fährmann Kasimir", en: "Kasimir the ferryman" } },
    { id: "hueter", figur: "bes_hueter_graveyard", look: "waechter_m", p: [47, 27], name: { de: "Schwellenhüter Ansgar", en: "Ansgar, keeper of the threshold" } },
    { id: "kerzenmacherin", figur: "alchemist", look: "laternentraeger_w", p: [25, 25], name: { de: "Kerzenmacherin Lioba", en: "Lioba the candle maker" } },
    { id: "kuester", figur: "townsfolk_m", look: "gelehrte_m", p: [32, 12], name: { de: "Küster Emmerich", en: "Emmerich the sexton" } },
  ],
  waters: [
    { id: "fischerin", figur: "townsfolk_f", look: "fischer_w", p: [43, 4], name: { de: "Fischerin Marit", en: "Marit the fisher" } },
    { id: "mueller", figur: "merchant", look: "baecker_m", p: [19, 22], name: { de: "Müller Bendix", en: "Bendix the miller" } },
    { id: "faehrfrau", figur: "alchemist", look: "haendler_w", p: [27, 12], name: { de: "Fährfrau Lene", en: "Lene the ferrywoman" } },
    { id: "angler", figur: "townsfolk_m", look: "fischer_m", p: [8, 22], name: { de: "Angler Ole", en: "Ole the angler" } },
    { id: "hueter", figur: "bes_hueter_waters", look: "adlige_w", p: [38, 14], name: { de: "Seehüterin Wilma", en: "Wilma, keeper of the lake" } },
    { id: "baeckerin", figur: "townsfolk_f", look: "baecker_w", p: [27, 20], name: { de: "Bäckerin Wanda", en: "Wanda the baker" } },
    { id: "faehrjunge", figur: "townsfolk_m", look: "fischer_m", p: [19, 14], name: { de: "Fährjunge Tjark", en: "Tjark the ferry boy" } },
  ],
  moor: [
    { id: "schaeferin", figur: "townsfolk_f", look: "bauer_w", p: [6, 17], name: { de: "Schäferin Imke", en: "Imke the shepherd" } },
    { id: "steinkundiger", figur: "mage", look: "gelehrte_m", p: [13, 12], name: { de: "Steinkundiger Alrik", en: "Alrik, reader of stones" } },
    { id: "torfstecher", figur: "townsfolk_m", look: "bauer_m", p: [30, 17], name: { de: "Torfstecher Hein", en: "Hein the peat cutter" } },
    { id: "kraeuterfrau", figur: "alchemist", look: "heiler_w", p: [41, 27], name: { de: "Moorhexe Gesche", en: "Gesche of the marsh" } },
    { id: "hueter", figur: "bes_hueter_moor", look: "druide_m", p: [47, 17], name: { de: "Moorhüter Fokko", en: "Fokko, keeper of the moor" } },
    { id: "kraeutersammler", figur: "townsfolk_m", look: "heiler_m", p: [22, 18], name: { de: "Kräutersammler Torben", en: "Torben the herb gatherer" } },
    { id: "wanderin", figur: "townsfolk_f", look: "jaeger_w", p: [26, 25], name: { de: "Wanderin Svea", en: "Svea the wanderer" } },
  ],
  caves: [
    { id: "steigerin", figur: "townsfolk_f", look: "forscher_w", p: [4, 17], name: { de: "Steigerin Barbara", en: "Barbara the pit boss" } },
    { id: "hauer", figur: "townsfolk_m", look: "forscher_m", p: [13, 17], name: { de: "Hauer Jost", en: "Jost the miner" } },
    { id: "hoehlenforscherin", figur: "alchemist", look: "forscher_w", p: [29, 8], name: { de: "Höhlenforscherin Runa", en: "Runa the caver" } },
    { id: "lampentraeger", figur: "merchant", look: "laternentraeger_m", p: [33, 31], name: { de: "Lampenträger Till", en: "Till the lamp bearer" } },
    { id: "hueter", figur: "bes_hueter_caves", look: "waechter_w", p: [47, 17], name: { de: "Berghüterin Skadi", en: "Skadi, keeper of the mountain" } },
    { id: "haendlerin", figur: "merchant", look: "haendler_w", p: [28, 19], name: { de: "Händlerin Perle", en: "Perle the trader" } },
    { id: "schmiedin", figur: "townsfolk_f", look: "schmied_w", p: [25, 31], name: { de: "Schmiedin Dora", en: "Dora the smith" } },
  ],
  mountains: [
    { id: "sennerin", figur: "townsfolk_f", look: "bauer_w", p: [8, 6], name: { de: "Sennerin Vroni", en: "Vroni the herdswoman" } },
    { id: "bergfuehrer", figur: "townsfolk_m", look: "forscher_m", p: [13, 18], name: { de: "Bergführer Kaspar", en: "Kaspar the mountain guide" } },
    { id: "erzhaendler", figur: "merchant", look: "haendler_m", p: [21, 24], name: { de: "Erzhändler Ruprecht", en: "Ruprecht the ore trader" } },
    { id: "einsiedler", figur: "mage", look: "druide_m", p: [34, 17], name: { de: "Einsiedler Anselm", en: "Anselm the hermit" } },
    { id: "hueter", figur: "bes_hueter_mountains", look: "waechter_w", p: [47, 17], name: { de: "Gipfelhüterin Alma", en: "Alma, keeper of the peaks" } },
    { id: "gamsjaeger", figur: "townsfolk_m", look: "jaeger_m", p: [21, 16], name: { de: "Gamsjäger Lenz", en: "Lenz the chamois hunter" } },
    { id: "huettenwirtin", figur: "townsfolk_f", look: "baecker_w", p: [29, 24], name: { de: "Hüttenwirtin Resi", en: "Resi the hut landlady" } },
  ],
  // Wüste (Stufe 4): von der Oase und vom Dorf in Afrika aus; Plätze wie LEUTE in scripts/bestiarium/wueste_raster.py
  desert: [
    { id: "haendler", figur: "merchant", look: "haendler_m", p: [13, 21], name: { de: "Karawanenhändler Idris", en: "Idris the caravan trader" }, laden: "waren",
      satz: { de: "Salz gegen Gold, Gold gegen Wasser. In der Wüste ist ein Schluck mehr wert als ein Sack Münzen, und ein Wort mehr als beides.", en: "Salt for gold, gold for water. In the desert a sip is worth more than a sack of coins, and a word more than both." } },
    { id: "oasenwaechterin", figur: "townsfolk_f", look: "heiler_w", p: [25, 15], name: { de: "Oasenwächterin Layla", en: "Layla the oasis keeper" },
      satz: { de: "Wer an der Quelle lügt, dem trocknet sie aus. Das erzählt man sich, und ich habe es nie ausprobiert.", en: "Whoever lies at the spring finds it dry. So they say, and I have never tried it." } },
    { id: "tempelwaechter", figur: "mage", look: "gelehrte_m", p: [46, 16], name: { de: "Tempelwächter Khafre", en: "Khafre the temple guard" },
      satz: { de: "Die Sphinx fragt, und wer falsch antwortet, bleibt. Seit tausend Jahren hat sie noch jedem zugehört.", en: "The sphinx asks, and whoever answers wrong stays. For a thousand years she has listened to everyone." } },
    { id: "savannenjaeger", figur: "townsfolk_m", look: "jaeger_m", p: [38, 33], name: { de: "Savannenjäger Jabari", en: "Jabari the savanna hunter" },
      satz: { de: "Am Wasserloch trinken alle in Frieden, auch die, die sich sonst jagen. Das ist das älteste Gesetz hier.", en: "At the waterhole everyone drinks in peace, even those who hunt each other. That is the oldest law here." } },
    { id: "hueter", figur: "bes_hueter_desert", look: "adlige_w", p: [55, 8], name: { de: "Dünenhüterin Samira", en: "Samira, keeper of the dunes" } },
  ],
  // Regenwald (Stufe 4): von den Dörfern in Südostasien und Amerika aus; Plätze wie RAINFOREST_LEUTE in scripts/bestiarium/regionen_raster.py
  rainforest: [
    { id: "haendler", figur: "merchant", look: "haendler_w", p: [12, 36], name: { de: "Flusshändlerin Marisol", en: "Marisol the river trader" }, laden: "waren",
      satz: { de: "Was der Fluss bringt, verkaufe ich. Was er mitnimmt, vermisst niemand mehr. Nimm dich an den Ufern vor den Wurzeln in Acht.", en: "What the river brings I sell. What it takes nobody misses any more. Mind the roots on the banks." } },
    { id: "forscherin", figur: "mage", look: "forscher_w", p: [24, 20], name: { de: "Forscherin Amara", en: "Amara the explorer" },
      satz: { de: "In einem einzigen Baum wohnen mehr Arten als in ganz Europa. Ich zähle sie, seit Jahren, und werde nie fertig.", en: "A single tree is home to more species than all of Europe. I have counted them for years and will never finish." } },
    { id: "flusswaechter", figur: "townsfolk_m", look: "waechter_m", p: [27, 37], name: { de: "Flusswächter Tupa", en: "Tupa the river warden" },
      satz: { de: "Die Brücke ist aus Lianen und hält länger als jede aus Stein. Du musst ihr nur vertrauen, nicht hinunterschauen.", en: "The bridge is made of vines and outlasts any of stone. You only have to trust it and not look down." } },
    { id: "schamane", figur: "mage", look: "druide_m", p: [47, 14], name: { de: "Schamane Ixtli", en: "Ixtli the shaman" },
      satz: { de: "Der Wald hört dich schon, bevor du ihn hörst. Sprich leise, und er antwortet.", en: "The forest hears you before you hear it. Speak softly and it answers." } },
    { id: "hueter", figur: "bes_hueter_rainforest", look: "druide_w", p: [57, 28], name: { de: "Kronenhüterin Naira", en: "Naira, keeper of the canopy" } },
  ],
  // Meer (Stufe 4): vom Gewässer und vom Dorf in Ozeanien aus; Plätze wie SEA_LEUTE
  sea: [
    { id: "haendler", figur: "merchant", look: "haendler_m", p: [13, 21], name: { de: "Hafenhändler Marek", en: "Marek the harbour trader" }, laden: "waren",
      satz: { de: "Alles, was über das Meer kommt, ist gesalzen, gewürzt oder gestohlen. Ich weiß nie, was davon.", en: "Everything that comes across the sea is salted, spiced or stolen. I never know which." } },
    { id: "fischerin", figur: "townsfolk_f", look: "fischer_w", p: [9, 33], name: { de: "Fischerin Ingrid", en: "Ingrid the fisher" },
      satz: { de: "Das Netz fängt, was es fängt. Wer mehr will, als das Meer gibt, kommt mit leerem Boot zurück.", en: "The net catches what it catches. Whoever wants more than the sea gives returns with an empty boat." } },
    { id: "kapitaen", figur: "townsfolk_m", look: "adlige_m", p: [33, 12], name: { de: "Kapitän Barnabas", en: "Captain Barnabas" },
      satz: { de: "Ein Schiff ist nur so gut wie die Geschichten seiner Mannschaft. Meine kenne ich alle, und keine stimmt.", en: "A ship is only as good as its crew's stories. I know all of mine, and none is true." } },
    { id: "leuchtturmwaerter", figur: "mage", look: "gelehrte_m", p: [44, 12], name: { de: "Leuchtturmwärter Olaf", en: "Olaf the lighthouse keeper" },
      satz: { de: "Nachts schaue ich hinaus und manchmal schaut etwas zurück. Das Licht lasse ich trotzdem brennen.", en: "At night I look out and sometimes something looks back. I keep the light burning anyway." } },
    { id: "hueter", figur: "bes_hueter_sea", look: "fischer_w", p: [55, 27], name: { de: "Wellenhüterin Nerea", en: "Nerea, keeper of the waves" } },
  ],
  // Eis (Stufe 5): vom Gebirge und vom Jurtenlager der Steppe aus; Plätze wie ICE_LEUTE
  ice: [
    { id: "haendler", figur: "merchant", look: "haendler_m", p: [12, 21], name: { de: "Pelzhändler Bjarne", en: "Bjarne the fur trader" }, laden: "waren",
      satz: { de: "Im Winter zählt nur, was warm hält. Gold friert, Pelz nicht.", en: "In winter only what keeps you warm counts. Gold freezes, fur does not." } },
    { id: "fallenstellerin", figur: "townsfolk_f", look: "jaeger_w", p: [30, 12], name: { de: "Fallenstellerin Aino", en: "Aino the trapper" },
      satz: { de: "Im Schnee verrät jeder seine Spur. Ich lese sie, bevor das Tier weiß, dass es eine gelegt hat.", en: "In the snow everyone gives away their trail. I read it before the animal knows it left one." } },
    { id: "eisfischer", figur: "townsfolk_m", look: "fischer_m", p: [36, 31], name: { de: "Eisfischer Kalle", en: "Kalle the ice fisher" },
      satz: { de: "Man bohrt ein Loch, setzt sich hin und wartet. Wer das kann, hat im Leben alles Wichtige gelernt.", en: "You drill a hole, sit down and wait. Whoever can do that has learned everything that matters." } },
    { id: "schamanin", figur: "mage", look: "druide_w", p: [49, 12], name: { de: "Schamanin Sedna", en: "Sedna the shaman" },
      satz: { de: "Unter dem Eis liegt eine zweite Welt. Wenn es knackt, ruft sie.", en: "Beneath the ice lies a second world. When it cracks, it is calling." } },
    { id: "hueter", figur: "bes_hueter_ice", look: "waechter_w", p: [58, 35], name: { de: "Gletscherhüterin Anuk", en: "Anuk, keeper of the glacier" } },
  ],
  // Himmel (Stufe 5): nur durch das Himmelstor (himmel.ts); Plätze wie SKY_LEUTE
  sky: [
    { id: "haendler", figur: "merchant", look: "haendler_w", p: [12, 29], name: { de: "Wolkenhändlerin Zephyra", en: "Zephyra the cloud trader" }, laden: "waren",
      satz: { de: "Ich handle mit Dingen, die leichter sind als Luft. Die Preise dagegen sind schwer.", en: "I trade in things lighter than air. The prices, however, are heavy." } },
    { id: "wolkenhirtin", figur: "townsfolk_f", look: "bauer_w", p: [24, 14], name: { de: "Wolkenhirtin Iris", en: "Iris the cloud herder" },
      satz: { de: "Jede Wolke hat ihren Kopf. Die kleinen ziehen mit dem Wind, die großen dagegen, nur um zu zeigen, dass sie es können.", en: "Every cloud has a mind of its own. The small ones drift with the wind, the big ones against it, just to show they can." } },
    { id: "torwaechter", figur: "townsfolk_m", look: "waechter_m", p: [35, 21], name: { de: "Torwächter Gabriel", en: "Gabriel the gatekeeper" },
      satz: { de: "Das Tor steht offen, und trotzdem kommt nicht jeder hindurch. Es liegt nicht am Tor.", en: "The gate stands open, and still not everyone gets through. It is not the gate's doing." } },
    { id: "mondwaechter", figur: "mage", look: "gelehrte_w", p: [50, 9], name: { de: "Mondwächterin Selene", en: "Selene the moon keeper" },
      satz: { de: "Ich putze den Mond, wenn er trüb wird, und ordne die Sterne neu, wenn jemand sie verrückt hat.", en: "I polish the moon when it clouds over and rearrange the stars when someone has moved them." } },
    { id: "hueter", figur: "bes_hueter_sky", look: "adlige_w", p: [56, 21], name: { de: "Himmelshüterin Aurelia", en: "Aurelia, keeper of the heavens" } },
  ],
  // Unterwelt (Stufe 5): nur durch den Ritualkreis auf dem Friedhof (unterwelt.ts); Plätze wie LEUTE in scripts/bestiarium/unterwelt_raster.py
  underworld: [
    { id: "faehrmann", figur: "merchant", look: "fischer_m", p: [8, 22], name: { de: "Fährmann Charis", en: "Charis the ferryman" }, laden: "waren",
      satz: { de: "Früher hat man den Toten eine Münze unter die Zunge gelegt, als Fährgeld. Du lebst noch, also zahlst du mit Fragen.", en: "People used to put a coin under the tongue of the dead as the ferry fare. You are still alive, so you pay with questions." } },
    { id: "seelenfuehrerin", figur: "mage", look: "gelehrte_w", p: [24, 12], name: { de: "Seelenführerin Ianthe", en: "Ianthe the soul guide" },
      satz: { de: "In fast jeder Kultur bringt jemand die Seelen hinüber: ein Hund, ein Fährmann, ein Bote in Schwarz und Weiß.", en: "In almost every culture someone guides the souls across: a dog, a ferryman, a messenger in black and white." } },
    { id: "knochenleser", figur: "alchemist", look: "druide_m", p: [32, 26], name: { de: "Knochenleser Morten", en: "Morten the bone reader" },
      satz: { de: "Das hier ist Hels Halle. Wer nicht im Kampf fiel, kam in den Nebel. Hör genau hin: Unter dem Eis nagt Nidhöggr an den Wurzeln der Welt.", en: "This is Hel's hall. Whoever did not fall in battle came into the mist. Listen closely: beneath the ice, Nidhogg gnaws at the roots of the world." } },
    { id: "glutwaechter", figur: "townsfolk_m", look: "schmied_m", p: [42, 10], name: { de: "Glutwächter Brann", en: "Brann the ember warden" },
      satz: { de: "Bleib vom Glutsee weg. Was dort unten liegt, hat sich selbst in den Schwanz gebissen, um nicht wieder aufzuwachen.", en: "Keep away from the ember lake. What lies down there bit its own tail so it would not wake again." } },
    { id: "hueter", figur: "bes_hueter_underworld", look: "adlige_w", p: [49, 19], name: { de: "Schattenfürstin Nyx", en: "Nyx, princess of shadows" } },
  ],
};

// Kulturdörfer: Dorfleute aus kulturleute.ts, Plätze aus der Karte
for (const [region, leute] of Object.entries(KULTUR_LEUTE)) {
  const k = KARTEN_DER_REGIONEN[region];
  DORFLEUTE[region] = ROLLEN.map(r => ({ id: r, figur: leute[r].figur, look: leute[r].look, p: (k.leute?.[r] ?? k.start) as Punkt, name: leute[r].name, satz: leute[r].satz, ...(r === "haendler" ? { laden: "waren" as const } : {}) }));
}

/**
 * Reisen: Wer den Hüter einer Region besiegt, dem öffnen sich die Wege am Kartenrand in ihre Nachbarregionen
 * (Design-Plan »Story«). In jeder Region steht nahe dem Eingang ein Teleportstein (früher der Wegweiser):
 * Wer ihn berührt hat, kann von jedem anderen Stein dorthin springen; die Hauptstadt ist immer erreichbar.
 */
export const WEGWEISER: Record<string, Punkt> = Object.fromEntries(Object.entries(KARTEN_DER_REGIONEN).map(([r, k]) => [r, k.stein ?? k.start]));
export const NACHBARN: Record<string, string[]> = {
  village: ["forest", "castle", "graveyard", "waters"],
  forest: ["village", "dark_forest", "moor", "mountains", "village_japan"],
  castle: ["village", "graveyard", "mountains"],
  graveyard: ["village", "castle", "caves"],
  waters: ["village", "sea", "moor"],
  mythic_forest: ["mountains"],   // Endspiel-Gebiet: Der Weg öffnet sich erst, wenn der Hüter des Gebirges besiegt ist
  dark_forest: ["forest", "caves"],
  moor: ["forest", "waters"],
  caves: ["graveyard", "dark_forest"],
  underworld: [],   // kein Weg am Kartenrand: nur durch den Ritualkreis auf dem Friedhof
  mountains: ["forest", "castle", "mythic_forest", "village_japan"],
  village_japan: ["forest", "mountains"],
  desert: ["village_middle_east", "village_africa"],   // Stufe 4: von der Oase und vom Dorf in Afrika aus
  rainforest: ["village_southeast_asia", "village_americas"],   // Stufe 4
  sea: ["waters", "village_oceania"],                          // Stufe 4: vom Hafen aus, mit dem Boot
  ice: ["mountains", "village_steppe"],                        // Stufe 5
  sky: ["mountains"],                                          // Stufe 5: kein Weg (OHNE_WEG), zählt nur für Decks und Verliese
};

// Kulturdörfer: Nachbarn aus kulturdaten.ts, in beide Richtungen
for (const d of KULTURDOERFER) {
  NACHBARN[d.region] = [...new Set([...(NACHBARN[d.region] ?? []), ...d.nachbarn])];
  for (const n of d.nachbarn) NACHBARN[n] = [...new Set([...(NACHBARN[n] ?? []), d.region])];
}

/**
 * Wege gelten in beide Richtungen, auch wenn NACHBARN nur eine nennt (die neuen Gebiete wie Wüste oder Eis). NACHBARN selbst bleibt
 * so: Daraus ziehen auch die Gegnerdecks und die Angreifer der Verliese ihre Wesen.
 */
/**
 * Dorthin führt kein Weg am Kartenrand: in den Himmel nur das Himmelstor (himmel.ts). Die Kartendateien behalten den Pfad zum Rand,
 * weil Umland und Verstecke daran hängen; der Ausgang fällt weg (weltbau.ts), das Stück hinter dem Rundweg wächst zu (umland.ts).
 */
export const OHNE_WEG = new Set(["sky"]);
export const WEGE: Record<string, string[]> = Object.fromEntries(Object.keys(NACHBARN).map(r =>
  [r, OHNE_WEG.has(r) ? [] : [...new Set([...NACHBARN[r], ...Object.keys(NACHBARN).filter(o => NACHBARN[o].includes(r))])].filter(o => !OHNE_WEG.has(o))]));

/** Darf man den Weg am Kartenrand von `hier` nach `ziel` schon gehen? Hauptstadt und Dorf sind immer verbunden. */
export function wegOffen(s: Stand, hier: string, ziel: string): boolean {
  if (hier === STADT || ziel === STADT) return true;
  return reiseZiele(s, hier).some(z => z.region === ziel && z.offen && z.gebaut);
}

/**
 * Ziele eines Teleportsteins: die Hauptstadt immer, Regionen, sobald man ihren Stein berührt hat. Der Stein, an dem man steht,
 * ist mit `hier` dabei (die Liste zeigt ihn, man reist aber nicht dorthin).
 */
export function steinZiele(s: Stand, hier: string): { ort: string; aktiv: boolean; hier: boolean }[] {
  const aktiv = new Set([STADT, ...(s.steine ?? [])]);
  return [STADT, ...SPIELBARE_REGIONEN].map(ort => ({ ort, aktiv: aktiv.has(ort) || ort === hier, hier: ort === hier }));
}

/** Ein Reiseziel: offen (Hüter einer Nachbarregion besiegt), schon gebaut (Seiten geprüft) und von hier aus erreichbar. */
export function reiseZiele(s: Stand, hier: string): { region: string; offen: boolean; gebaut: boolean; ueber?: string }[] {
  const besiegt = s.hueter ?? [];
  const ziele = new Set([...(WEGE[hier] ?? []), ...besiegt.flatMap(r => WEGE[r] ?? []), ...besiegt, "village"]);
  ziele.delete(hier);
  for (const o of OHNE_WEG) ziele.delete(o);
  return [...ziele].map(region => {
    const ueber = besiegt.find(r => r === region || WEGE[r]?.includes(region));
    return { region, offen: region === "village" || !!ueber, gebaut: (SPIELBARE_REGIONEN as readonly string[]).includes(region), ueber: ueber ?? hier };
  }).sort((a, b) => Number(b.offen && b.gebaut) - Number(a.offen && a.gebaut));
}
