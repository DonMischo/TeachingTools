/**
 * Baupläne und Lageregeln je Stadttyp (Grundlage für den Aufbau »klassisch«):
 * Welche wichtigen Orte eine Stadt hat — Forum, Markt, Burg, Zeche, Bahnhof … —,
 * in welcher Epoche sie dazukommen und wo sie gut stehen. Steht ein Ort
 * schlecht (zu steil, zu weit vom Fluss …), wirkt er nur halb.
 */
import { hoeheBei, istWasser, neigungBei, wasserAbstand, type Gelaende } from "@/lib/gelaende/gelaende";
import { abstand, type P } from "./geometrie";
import type { BauTyp, Stil, ZonenTyp } from "./modell";
import { flussAbstand } from "./standort";

export interface Ort { bau: BauTyp; p: P }
export interface Bewertung { ok: boolean; text: string }
type Regel = ((g: Gelaende, p: P, orte: Ort[]) => Bewertung) & { beschreibung: string };
const regel = (beschreibung: string, f: (g: Gelaende, p: P, orte: Ort[]) => Bewertung): Regel => Object.assign(f, { beschreibung });

export interface Schluessel {
  bau: BauTyp;
  /** ab welcher Stufe verfügbar */
  stufe: number;
  /** Einwohner, die dieser Ort trägt (bei guter Lage) */
  kap: number;
  /** harte Regel: sonst darf man hier nicht bauen */
  muss?: Regel;
  /** weiche Regeln: jede verfehlte halbiert die Wirkung */
  soll: Regel[];
  /** höchstens so oft */
  max?: number;
}

export interface Stufe { name: string; jahr: number; ab: number; braucht: BauTyp[] }
export type Muster = "raster" | "organisch" | "faecher" | "stern";
export interface BauPlan { stufen: Stufe[]; orte: Schluessel[]; muster: Muster; kern: ZonenTyp; block: number; /** Mitte der Wohnstadt (sonst der erste Ort) */ zentrum?: BauTyp }

// ---------------------------------------------------------------- Regeln

const r1 = (n: number) => n.toFixed(0);
/** Neigung der Baufläche als Ganzes: größter Höhenunterschied quer über 70 m (Kleinrelief zählt nicht) */
export function flaechenNeigung(g: Gelaende, p: P, r = 35): number {
  let m = 0;
  for (let k = 0; k < 4; k++) {
    const w = (k / 4) * Math.PI, dx = Math.cos(w) * r, dy = Math.sin(w) * r;
    m = Math.max(m, Math.abs(hoeheBei(g, p.x + dx, p.y + dy) - hoeheBei(g, p.x - dx, p.y - dy)) / (2 * r));
  }
  return m * 100;
}
const flach = (max: number): Regel => regel(`eben: höchstens ${max} % Gefälle über die Baufläche (70 m)`, (g, p) => {
  const n = flaechenNeigung(g, p);
  return { ok: n <= max, text: n <= max ? `eben genug (${r1(n)} % Gefälle über 70 m)` : `zu steil: ${r1(n)} % Gefälle über 70 m, gut bis ${max} %` };
});
const amFluss = (min: number, max: number): Regel => regel(`${min}–${max} m vom Fluss (nah, aber hochwassersicher)`, (g, p) => {
  const d = flussAbstand(g, p);
  if (!Number.isFinite(d)) return { ok: true, text: "kein Fluss auf der Karte" };
  return { ok: d >= min && d <= max, text: d < min ? `zu nah am Fluss (${r1(d)} m, Hochwasser)` : d > max ? `zu weit vom Fluss (${r1(d)} m, gut bis ${max} m)` : `${r1(d)} m zum Fluss` };
});
const amWasser = (max: number): Regel => regel(`direkt am Wasser (höchstens ${max} m)`, (g, p) => {
  const d = wasserAbstand(g, p.x, p.y);
  return { ok: d <= max, text: d <= max ? "direkt am Wasser" : `${r1(d)} m bis zum Wasser — muss ans Ufer` };
});
const nah = (b: BauTyp, max: number, name: string): Regel => regel(`höchstens ${max} m bis ${name}`, (_g, p, orte) => {
  const o = orte.filter(x => x.bau === b);
  if (!o.length) return { ok: false, text: `${name} fehlt noch` };
  const d = Math.min(...o.map(x => abstand(x.p, p)));
  return { ok: d <= max, text: d <= max ? `nah an ${name}` : `${r1(d)} m bis ${name} — höchstens ${max} m` };
});
const fern = (b: BauTyp, min: number, name: string): Regel => regel(`mindestens ${min} m Abstand zu ${name}`, (_g, p, orte) => {
  const o = orte.filter(x => x.bau === b);
  if (!o.length) return { ok: true, text: `kein ${name} in der Nähe` };
  const d = Math.min(...o.map(x => abstand(x.p, p)));
  return { ok: d >= min, text: d >= min ? `genug Abstand zu ${name}` : `zu nah an ${name} (${r1(d)} m, mindestens ${min} m)` };
});
const erhoeht = (dz: number): Regel => regel(`erhöht: mindestens ${dz} m über der Stadt`, (g, p, orte) => {
  const k = orte[0]?.p;
  if (!k) return { ok: true, text: "" };
  const h = hoeheBei(g, p.x, p.y) - hoeheBei(g, k.x, k.y);
  return { ok: h >= dz, text: h >= dz ? `${r1(h)} m über der Stadt` : `nur ${r1(h)} m über der Stadt — gut ab ${dz} m` };
});
const quelleHoeher: Regel = regel("eine Quelle liegt mindestens 12 m höher (Gefälle fürs Aquädukt)", (g, p) => {
  const hp = hoeheBei(g, p.x, p.y);
  let best = -Infinity;
  if (g.quelle) best = hoeheBei(g, g.quelle.x, g.quelle.y) - hp;
  for (let k = 0; k < 24 && best < 12; k++) for (const r of [900, 1500, 2200]) {
    const q = { x: p.x + Math.cos(k / 24 * Math.PI * 2) * r, y: p.y + Math.sin(k / 24 * Math.PI * 2) * r };
    if (q.x > 0 && q.y > 0 && q.x < g.breite && q.y < g.breite) best = Math.max(best, hoeheBei(g, q.x, q.y) - hp);
  }
  return { ok: best >= 12, text: best >= 12 ? "eine Quelle liegt höher — das Aquädukt hat Gefälle" : "keine höhere Quelle in 2 km — kein Gefälle fürs Aquädukt" };
});
const beiMerkmal = (k: "erz" | "kohle", max: number, name: string): Regel => regel(`über dem ${name} (höchstens ${max} m)`, (g, p) => {
  const m = g[k];
  if (!m) return { ok: true, text: `kein ${name} geplant — überall möglich` };
  const d = abstand(m, p);
  return { ok: d <= max, text: d <= max ? `über dem ${name}` : `${r1(d)} m vom ${name} entfernt` };
});
const land: Regel = regel("an Land", (g, p) => ({ ok: !istWasser(g, p.x, p.y) && p.x > 0 && p.y > 0 && p.x < g.breite && p.y < g.breite, text: "nicht im Wasser" }));

// ---------------------------------------------------------------- Baupläne

const S = (bau: BauTyp, stufe: number, kap: number, soll: Regel[], extra: Partial<Schluessel> = {}): Schluessel => ({ bau, stufe, kap, soll, ...extra });

export const BAUPLAENE: Record<Stil, BauPlan> = {
  roemisch: {
    muster: "raster", kern: "insulae", block: 80,
    stufen: [
      { name: "Kolonie", jahr: -15, ab: 0, braucht: ["forum", "tempel"] },
      { name: "Blütezeit", jahr: 150, ab: 4000, braucht: ["thermen", "castellum", "amphitheater"] },
      { name: "Stadt heute", jahr: 2025, ab: 14000, braucht: [] },
    ],
    orte: [
      S("forum", 0, 2500, [flach(5), amFluss(150, 800)], { max: 1 }),
      S("tempel", 0, 1200, [nah("forum", 150, "Forum")]),
      S("castellum", 1, 3000, [quelleHoeher, nah("forum", 600, "Forum")], { max: 1 }),
      S("thermen", 1, 2000, [nah("castellum", 500, "Wasserverteiler")]),
      S("amphitheater", 1, 2000, [fern("forum", 380, "Forum"), flach(8)]),
      S("hafen", 1, 2500, [amWasser(40)], { muss: amWasser(80) }),
      S("bahnhof", 2, 10000, [fern("forum", 450, "Forum"), flach(3)]),
    ],
  },
  europaeisch: {
    muster: "organisch", kern: "altstadt", block: 70,
    stufen: [
      { name: "Siedlung an der Furt", jahr: 950, ab: 0, braucht: ["markt", "burg"] },
      { name: "Marktstadt", jahr: 1300, ab: 2500, braucht: ["kirche", "rathaus", "muehle"] },
      { name: "Industriestadt", jahr: 1880, ab: 9000, braucht: ["bahnhof", "fabrik"] },
      { name: "Moderne", jahr: 2000, ab: 25000, braucht: [] },
    ],
    orte: [
      S("markt", 0, 2000, [flach(6), amFluss(80, 450)], { max: 1 }),
      S("burg", 0, 800, [erhoeht(15), nah("markt", 900, "Markt")], { max: 1 }),
      S("kirche", 1, 1500, [nah("markt", 120, "Markt")]),
      S("rathaus", 1, 1500, [nah("markt", 80, "Markt")], { max: 1 }),
      S("muehle", 1, 1200, [amWasser(30)], { muss: amWasser(80) }),
      S("hafenkontor", 1, 2500, [amWasser(20), nah("markt", 600, "Markt")], { muss: amWasser(50) }),
      S("kloster", 1, 1000, [fern("markt", 200, "Markt")]),
      S("bahnhof", 2, 8000, [fern("markt", 450, "Markt"), flach(3)]),
      S("fabrik", 2, 6000, [nah("bahnhof", 700, "Bahnhof")]),
      S("einkauf", 3, 6000, [fern("markt", 1200, "Markt")]),
      S("schule", 3, 4000, [fern("markt", 700, "Markt")]),
    ],
  },
  amerikanisch: {
    muster: "raster", kern: "kleinstadt", block: 110,
    stufen: [
      { name: "Eisenbahnstadt", jahr: 1870, ab: 0, braucht: ["depot", "silo", "gericht"] },
      { name: "Straßenbahnstadt", jahr: 1910, ab: 4000, braucht: ["fabrik", "kirche"] },
      { name: "Autostadt", jahr: 1960, ab: 15000, braucht: ["einkauf", "hochhaus"] },
      { name: "Sprawl", jahr: 2000, ab: 35000, braucht: [] },
    ],
    orte: [
      S("depot", 0, 2000, [flach(3)], { max: 1 }),
      S("silo", 0, 800, [nah("depot", 250, "Depot")]),
      S("gericht", 0, 1500, [nah("depot", 400, "Depot")], { max: 1 }),
      S("kirche", 1, 2000, [nah("gericht", 600, "Courthouse")]),
      S("fabrik", 1, 6000, [nah("depot", 800, "Depot")]),
      S("hochhaus", 2, 8000, [nah("gericht", 300, "Courthouse")]),
      S("einkauf", 2, 9000, [fern("gericht", 1200, "Courthouse")]),
      S("buero", 3, 9000, [fern("gericht", 1500, "Courthouse")]),
    ],
  },
  residenz: {
    muster: "faecher", kern: "residenz", block: 75,
    stufen: [
      { name: "Gründung", jahr: 1715, ab: 0, braucht: ["schloss", "kirche"] },
      { name: "Ausbau", jahr: 1800, ab: 5000, braucht: ["markt", "rathaus", "theater"] },
      { name: "Industrie und Moderne", jahr: 1950, ab: 16000, braucht: [] },
    ],
    orte: [
      S("schloss", 0, 3000, [flach(3)], { max: 1 }),
      S("kirche", 0, 1500, [nah("schloss", 500, "Schloss")]),
      S("markt", 1, 2500, [nah("schloss", 700, "Schloss"), fern("schloss", 250, "Schloss")], { max: 1 }),
      S("rathaus", 1, 1500, [nah("markt", 120, "Markt")], { max: 1 }),
      S("theater", 1, 1500, [nah("schloss", 400, "Schloss")]),
      S("kaserne", 1, 2000, [fern("schloss", 300, "Schloss")]),
      S("hafenkontor", 1, 2500, [amWasser(20)], { muss: amWasser(50) }),
      S("bahnhof", 2, 9000, [fern("schloss", 700, "Schloss"), flach(3)]),
    ],
  },
  festung: {
    muster: "stern", kern: "festung", block: 66,
    stufen: [
      { name: "Festung", jahr: 1700, ab: 0, braucht: ["paradeplatz", "kaserne", "kirche"] },
      { name: "Entfestigung", jahr: 1880, ab: 6000, braucht: ["bahnhof"] },
      { name: "heute", jahr: 2025, ab: 15000, braucht: [] },
    ],
    orte: [
      S("paradeplatz", 0, 2500, [flach(3)], { max: 1 }),
      S("kaserne", 0, 1500, [nah("paradeplatz", 300, "Paradeplatz")]),
      S("kirche", 0, 1500, [nah("paradeplatz", 250, "Paradeplatz")]),
      S("zitadelle", 0, 1000, [erhoeht(8)], { max: 1 }),
      S("hafenkontor", 1, 2500, [amWasser(20)], { muss: amWasser(50) }),
      S("bahnhof", 1, 8000, [fern("paradeplatz", 600, "Paradeplatz")]),
      S("einkauf", 2, 6000, [fern("paradeplatz", 1000, "Paradeplatz")]),
    ],
  },
  sozialistisch: {
    muster: "raster", kern: "tradition", zentrum: "aufmarschplatz", block: 120,
    stufen: [
      { name: "Erste sozialistische Stadt", jahr: 1955, ab: 0, braucht: ["werk", "aufmarschplatz", "kulturhaus"] },
      { name: "Plattenbau", jahr: 1980, ab: 8000, braucht: ["kaufhalle", "poliklinik", "schule"] },
      { name: "Schrumpfung", jahr: 2015, ab: 22000, braucht: [] },
    ],
    orte: [
      S("werk", 0, 6000, [amFluss(100, 600), flach(3)], { max: 1 }),
      S("aufmarschplatz", 0, 2000, [fern("werk", 800, "Werk"), flach(4)], { max: 1 }),
      S("kulturhaus", 0, 1500, [nah("aufmarschplatz", 200, "Zentralen Platz")]),
      S("kaufhalle", 1, 4000, [fern("aufmarschplatz", 500, "Zentralen Platz")]),
      S("schule", 1, 4000, [fern("aufmarschplatz", 500, "Zentralen Platz")]),
      S("poliklinik", 1, 3000, [nah("aufmarschplatz", 600, "Zentralen Platz")]),
    ],
  },
  lateinamerika: {
    muster: "raster", kern: "kolonial", block: 110,
    stufen: [
      { name: "Kolonialstadt", jahr: 1580, ab: 0, braucht: ["plaza", "kathedrale", "cabildo"] },
      { name: "Wachstum und Industrie", jahr: 1930, ab: 6000, braucht: ["fabrik"] },
      { name: "Megastadt", jahr: 2020, ab: 25000, braucht: [] },
    ],
    orte: [
      S("plaza", 0, 2500, [flach(5)], { max: 1 }),
      S("kathedrale", 0, 1500, [nah("plaza", 140, "Plaza")], { max: 1 }),
      S("cabildo", 0, 1500, [nah("plaza", 140, "Plaza")], { max: 1 }),
      S("fabrik", 1, 8000, [fern("plaza", 700, "Plaza")]),
      S("hochhaus", 2, 9000, [nah("plaza", 1500, "Plaza"), fern("plaza", 500, "Plaza")]),
      S("einkauf", 2, 6000, [fern("plaza", 1200, "Plaza")]),
    ],
  },
  orientalisch: {
    muster: "organisch", kern: "medina", block: 50,
    stufen: [
      { name: "Medina", jahr: 900, ab: 0, braucht: ["moschee", "kasbah"] },
      { name: "Handelsstadt", jahr: 1400, ab: 4000, braucht: ["hammam", "karawanserei"] },
      { name: "Ville nouvelle und heute", jahr: 1950, ab: 14000, braucht: [] },
    ],
    orte: [
      S("moschee", 0, 3000, [amFluss(100, 900), flach(8)], { max: 1 }),
      S("kasbah", 0, 1500, [erhoeht(5), nah("moschee", 600, "Moschee")], { max: 1 }),
      S("hammam", 1, 1500, [nah("moschee", 150, "Moschee")]),
      S("karawanserei", 1, 2500, [fern("moschee", 250, "Moschee")]),
      S("bahnhof", 2, 8000, [fern("moschee", 700, "Moschee")]),
    ],
  },
  bergmann: {
    muster: "organisch", kern: "bergstadt", zentrum: "markt", block: 60,
    stufen: [
      { name: "Berggeschrei", jahr: 1170, ab: 0, braucht: ["schacht"] },
      { name: "Planmäßige Bergstadt", jahr: 1500, ab: 2500, braucht: ["markt", "kirche", "bergamt", "huettenwerk"] },
      { name: "Bahn im Tal", jahr: 1900, ab: 8000, braucht: ["bahnhof"] },
      { name: "heute", jahr: 2025, ab: 14000, braucht: [] },
    ],
    orte: [
      S("schacht", 0, 1500, [beiMerkmal("erz", 250, "Erzgang")], { max: 4 }),
      S("markt", 1, 2500, [flach(10), nah("schacht", 650, "Schacht")], { max: 1 }),
      S("kirche", 1, 1500, [nah("markt", 150, "Markt")]),
      S("bergamt", 1, 1000, [nah("markt", 200, "Markt")], { max: 1 }),
      S("huettenwerk", 1, 2000, [amWasser(60)]),
      S("bahnhof", 2, 6000, [flach(3), amFluss(40, 400)]),
      S("universitaet", 3, 5000, [nah("markt", 900, "Markt")]),
    ],
  },
  industrie: {
    muster: "raster", kern: "gruenderzeit", zentrum: "kirche", block: 100,
    stufen: [
      { name: "Dorf und Zeche", jahr: 1840, ab: 0, braucht: ["kirche", "zechenturm"] },
      { name: "Hochindustrialisierung", jahr: 1890, ab: 4000, braucht: ["hochofen", "kanalhafen", "bahnhof"] },
      { name: "Zechensterben", jahr: 1965, ab: 20000, braucht: ["schule"] },
      { name: "Strukturwandel", jahr: 2025, ab: 35000, braucht: [] },
    ],
    orte: [
      S("kirche", 0, 1200, [amFluss(80, 600)], { max: 1 }),
      S("zechenturm", 0, 5000, [beiMerkmal("kohle", 700, "Kohlefeld"), fern("kirche", 400, "Dorf")], { max: 4 }),
      S("hochofen", 1, 9000, [amFluss(40, 300), flach(3)], { max: 2 }),
      S("kanalhafen", 1, 3000, [nah("zechenturm", 300, "Zeche")]),
      S("bahnhof", 1, 6000, [nah("kirche", 900, "Ortskern")]),
      S("schule", 2, 6000, [fern("kirche", 800, "Ortskern")]),
      S("universitaet", 3, 8000, [fern("zechenturm", 300, "Zeche")]),
    ],
  },
  hafen: {
    muster: "organisch", kern: "kontor", zentrum: "markt", block: 60,
    stufen: [
      { name: "Hansestadt", jahr: 1250, ab: 0, braucht: ["kai", "markt", "kirche", "zollhaus"] },
      { name: "Freihafen", jahr: 1890, ab: 6000, braucht: ["werft", "bahnhof", "leuchtturm"] },
      { name: "Containerhafen und heute", jahr: 1990, ab: 22000, braucht: [] },
    ],
    orte: [
      S("kai", 0, 3000, [amWasser(25), flach(5)], { muss: amWasser(70), max: 4 }),
      S("markt", 0, 2000, [nah("kai", 350, "Kai")], { max: 1 }),
      S("kirche", 0, 1500, [nah("markt", 150, "Markt")]),
      S("zollhaus", 0, 1500, [nah("kai", 150, "Kai")], { max: 1 }),
      S("werft", 1, 5000, [amWasser(30), fern("markt", 500, "Markt")], { muss: amWasser(70) }),
      S("leuchtturm", 1, 500, [amWasser(80), fern("markt", 600, "Markt")], { max: 1 }),
      S("bahnhof", 1, 7000, [nah("markt", 1200, "Markt")]),
      S("einkauf", 2, 7000, [fern("markt", 1000, "Markt")]),
    ],
  },
  tech: {
    muster: "raster", kern: "kleinstadt", zentrum: "depot", block: 100,
    stufen: [
      { name: "Tal der Obstgärten", jahr: 1900, ab: 0, braucht: ["depot"] },
      { name: "Universität und Forschungspark", jahr: 1955, ab: 3000, braucht: ["universitaet", "forschungspark"] },
      { name: "Silicon Valley", jahr: 1985, ab: 12000, braucht: ["techzentrale", "einkauf"] },
      { name: "heute", jahr: 2025, ab: 30000, braucht: [] },
    ],
    orte: [
      S("depot", 0, 2500, [flach(3)], { max: 1 }),
      S("universitaet", 1, 5000, [fern("depot", 900, "Bahnhof"), flach(4)], { max: 1 }),
      S("forschungspark", 1, 5000, [nah("universitaet", 700, "Universität")]),
      S("techzentrale", 2, 10000, [fern("depot", 900, "Bahnhof")]),
      S("rechenzentrum", 2, 3000, [fern("depot", 1200, "Bahnhof")]),
      S("einkauf", 2, 9000, [fern("depot", 1000, "Bahnhof")]),
    ],
  },
};

// ---------------------------------------------------------------- Bewerten

export interface Pruefung { erlaubt: boolean; faktor: number; gruende: Bewertung[] }

/** Wie gut steht ein Ort von Typ b bei p? */
export function pruefeOrt(g: Gelaende, stil: Stil, b: BauTyp, p: P, orte: Ort[]): Pruefung {
  const s = BAUPLAENE[stil].orte.find(x => x.bau === b);
  if (!s) return { erlaubt: false, faktor: 0, gruende: [{ ok: false, text: "gehört nicht zu diesem Stadttyp" }] };
  const hart = [land(g, p, orte), ...(s.muss ? [s.muss(g, p, orte)] : [])];
  if (neigungBei(g, p.x, p.y) > 45) hart.push({ ok: false, text: "viel zu steil zum Bauen" });
  const andere = orte.filter(o => !(o.p.x === p.x && o.p.y === p.y));
  if (s.max && andere.filter(o => o.bau === b).length >= s.max) hart.push({ ok: false, text: `höchstens ${s.max}× möglich` });
  const soll = b === "bahnhof" || b === "depot" ? [...s.soll, fern(b, 700, "anderen Bahnhof")] : s.soll;
  const weich = soll.map(r => r(g, p, andere)).filter(x => x.text);
  const erlaubt = hart.every(x => x.ok);
  const faktor = erlaubt ? Math.pow(0.5, weich.filter(x => !x.ok).length) : 0;
  return { erlaubt, faktor, gruende: [...hart.filter(x => !x.ok), ...weich] };
}

/** Was eine gute Lage für diesen Ort ausmacht (vor dem Setzen) */
export function lageRegeln(stil: Stil, b: BauTyp): { muss: string[]; soll: string[] } {
  const s = BAUPLAENE[stil].orte.find(x => x.bau === b);
  if (!s) return { muss: [], soll: [] };
  return { muss: ["an Land", ...(s.muss ? [s.muss.beschreibung] : [])], soll: s.soll.map(r => r.beschreibung) };
}
