/**
 * Die Welt einer Sitzung: alle Karten mit ihrem prozeduralen Umland (umland.ts), gebaut aus einer Saat.
 * In einer Sitzung ist die Saat der Sitzungscode — die Lehrkraft startet die Sitzung und legt damit die Landschaft fest,
 * alle Spielerinnen und Spieler teilen sie. Ohne Sitzung gilt die feste Saat »aldermark«.
 *
 * Hier steht auch, wo Wesen zu finden sind. Die Welt soll sich nach Suchen und Entdecken anfühlen:
 *  - Jede Region hat Standorte: Verstecke im Umland (uralter Baum, Wurzelhöhle, Quelle …) und wenige Plätze im Kern.
 *  - Jedes Wesen gehört fest zu einem Standort, der zu seiner Klasse passt. An einem Standort zeigt sich immer nur eines;
 *    ist es gesammelt, rückt das nächste nach. So stehen nie viele Wesen beieinander.
 *  - Seltenere Wesen (zwei und drei Sterne) zeigen sich erst, wenn man im Dorf ein Gerücht über sie gehört hat.
 *  - Scheue Wesen fliehen an einen anderen Standort, wenn man auf sie zurennt (flucht).
 */
import type { Karte, Klasse, Sprache } from "./daten";
import type { Stand } from "./stand";
import { BIOTOP, erweitere, type BiotopArt, type Umland } from "./umland";
import { DORFLEUTE, erreichbar, gebietVon, KARTEN_DER_REGIONEN, ORTE, plaetze, STADT, streue, zufallAus, type Punkt, type RegionKarte } from "./welt";

export const STANDARD_SAAT = "aldermark";

export interface Welt {
  saat: string;
  /** alle Karten, Regionen mit Umland; Punkte sind schon verschoben */
  orte: Record<string, RegionKarte>;
  leute: typeof DORFLEUTE;
  umland: Record<string, Umland>;
}

const WELTEN = new Map<string, Welt>();

export function weltFuer(saat: string = STANDARD_SAAT): Welt {
  const fertig = WELTEN.get(saat);
  if (fertig) return fertig;
  const umland: Record<string, Umland> = {};
  for (const [r, k] of Object.entries(KARTEN_DER_REGIONEN)) umland[r] = erweitere(k, r, saat);
  /** Wo kommt man an, wenn man von `von` nach `nach` wandert? Auf dem Weg, der drüben zurückführt, zwei Felder vom Rand. */
  const ankunft = (von: string, nach: string, alt: Punkt): Punkt => {
    const u = umland[nach];
    if (!u) return alt;
    const pfad = u.pfade[von];
    return pfad && pfad.length >= 3 ? pfad[pfad.length - 3] : [alt[0] + u.dx, alt[1] + u.dy];
  };
  const orte: Record<string, RegionKarte> = {};
  for (const [id, k] of Object.entries(ORTE)) {
    const u = umland[id];
    if (u) orte[id] = { ...u.karte, ausgaenge: u.karte.ausgaenge?.map(a => ({ ...a, an: ankunft(id, a.ziel, a.an) })) };
    else if (id === STADT) orte[id] = { ...k, ausgaenge: k.ausgaenge?.map(a => ({ ...a, an: ankunft(id, a.ziel, a.an) })) };
    else orte[id] = { ...k, tueren: k.tueren?.map(t => { const z = umland[t.ziel]; return z && t.an ? { ...t, an: [t.an[0] + z.dx, t.an[1] + z.dy] as Punkt } : t; }) };
  }
  const leute: typeof DORFLEUTE = {};
  for (const [ort, liste] of Object.entries(DORFLEUTE)) {
    const u = umland[ort];
    leute[ort] = u ? liste.map(n => ({ ...n, p: [n.p[0] + u.dx, n.p[1] + u.dy] as Punkt })) : liste;
  }
  const welt: Welt = { saat, orte, leute, umland };
  WELTEN.set(saat, welt);
  if (WELTEN.size > 4) WELTEN.delete(WELTEN.keys().next().value as string);
  return welt;
}

// ── Wesen ──

/** Seltenere Wesen zeigen sich erst, wenn man ein Gerücht über sie gehört hat. */
export const brauchtGeruecht = (k: Karte) => k.sterne >= 2;

/** Welche Verstecke zu welcher Klasse passen (das erste am besten) */
const VORLIEBE: Record<Klasse, BiotopArt[]> = {
  beast: ["wurzelhoehle", "hohlstamm", "dickicht", "hoehleneingang", "felsnadel", "tropfstein"],
  wild: ["uralt", "baumhoehle", "pilzring", "dickicht", "quelle", "kristall"],
  folk: ["steinkreis", "ruinenbogen", "hoehleneingang", "pilzring", "wurzelhoehle", "tropfstein"],
  spirit: ["quelle", "uralt", "steinkreis", "ruinenbogen", "baumhoehle", "kristall"],
  shadow: ["hoehleneingang", "ruinenbogen", "dickicht", "tropfstein", "wurzelhoehle", "hohlstamm"],
  divine: ["felsnadel", "steinkreis", "quelle", "kristall", "uralt", "pilzring"],
};

/** Ein Ort, an dem sich Wesen zeigen: ein Versteck im Umland, ein Platz im Kern oder ein Innenraum */
export interface Standort { nr: number; ort: string; p: Punkt; art?: BiotopArt; gebiet?: string }
export interface Zuhause { ort: string; p: Punkt; standort: number; art?: BiotopArt; gebiet?: string }

const PLAN = new Map<string, { standorte: Standort[]; heim: Map<string, Zuhause>; reihe: Map<number, string[]> }>();
const hashText = (t: string) => { let a = 0; for (let i = 0; i < t.length; i++) a = (Math.imul(a, 31) + t.charCodeAt(i)) | 0; return a >>> 0; };

/**
 * Standorte einer Region und welches Wesen zu welchem gehört. Fest je Welt und Region.
 * Hausgeister wohnen im Haus (bis zu zwei je Innenraum ihres Gebiets), die übrigen zu sechs Zehnteln an Verstecken im
 * Umland, sonst an Plätzen im Kern in ihrem Gebiet. Die Wesen eines Standorts stehen in fester Reihenfolge an.
 */
export function wesenPlan(welt: Welt, region: string, wesen: Karte[]) {
  const key = `${welt.saat}:${region}:${wesen.length}`;
  const fertig = PLAN.get(key);
  if (fertig) return fertig;
  const k = welt.orte[region], u = welt.umland[region];
  const standorte: Standort[] = [];
  const heim = new Map<string, Zuhause>();
  const reihe = new Map<number, string[]>();
  if (!k || !u) return { standorte, heim, reihe };
  const leute = (welt.leute[region] ?? []).map(n => n.p);
  for (const v of u.verstecke) standorte.push({ nr: standorte.length, ort: region, p: v.platz, art: v.art });
  // Plätze im Kern: je Gebiet wenige, weit auseinander
  const rnd = zufallAus(`${welt.saat}:${region}:kern`);
  const belegt: Punkt[] = [...leute];
  const [kx, ky, kb, kh] = k.kern ?? [0, 0, k.breite, k.hoehe];
  const imKern = (p: Punkt) => p[0] >= kx && p[1] >= ky && p[0] < kx + kb && p[1] < ky + kh;
  const frei = plaetze(k).filter(imKern);
  for (const gebiet of Object.keys(k.gebiete).sort()) {
    const dort = frei.filter(p => gebietVon(k, p) === gebiet);
    for (let n = 0; n < 3; n++) {
      const p = streue(dort, belegt, rnd, [10, 8, 6]);
      if (!p) break;
      belegt.push(p);
      standorte.push({ nr: standorte.length, ort: region, p, gebiet });
    }
  }
  const sortiert = [...wesen].sort((a, b) => a.id.localeCompare(b.id));
  // Hausgeister: je Innenraum bis zu zwei Wesen des passenden Gebiets
  const rndInnen = zufallAus(region + ":innen");
  const raeume = Object.entries(welt.orte).filter(([, r]) => r.region === region && r.gebiet).sort(([a], [b]) => a.localeCompare(b));
  for (const [ort, raum] of raeume) {
    const kandidaten = sortiert.filter(w => w.gebiet === raum.gebiet && !heim.has(w.id));
    const plaetzeInnen = plaetze(raum).filter(p => (welt.leute[ort] ?? []).every(n => Math.hypot(n.p[0] - p[0], n.p[1] - p[1]) >= 2));
    for (let i = 0; i < 2 && kandidaten.length && plaetzeInnen.length; i++) {
      const w = kandidaten.splice(Math.floor(rndInnen() * kandidaten.length), 1)[0];
      const p = plaetzeInnen[Math.floor(rndInnen() * plaetzeInnen.length)];
      for (let n = plaetzeInnen.length - 1; n >= 0; n--) if (Math.max(Math.abs(plaetzeInnen[n][0] - p[0]), Math.abs(plaetzeInnen[n][1] - p[1])) <= 1) plaetzeInnen.splice(n, 1);
      const nr = standorte.length;
      standorte.push({ nr, ort, p, gebiet: raum.gebiet });
      heim.set(w.id, { ort, p, standort: nr, gebiet: raum.gebiet });
      reihe.set(nr, [w.id]);
    }
  }
  // alle übrigen: an den Standort mit den wenigsten Wartenden, der zu ihnen passt
  const last = (s: Standort) => reihe.get(s.nr)?.length ?? 0;
  const draussen = standorte.filter(s => s.ort === region);
  for (const w of sortiert) {
    if (heim.has(w.id)) continue;
    const h = hashText(`${welt.saat}:${w.id}`);
    const lieb = VORLIEBE[w.klasse] ?? [];
    let wahl = (h % 10 < 6 ? draussen.filter(s => s.art && lieb.includes(s.art)) : draussen.filter(s => s.gebiet === w.gebiet));
    if (!wahl.length) wahl = draussen.filter(s => s.gebiet === w.gebiet);
    if (!wahl.length) wahl = draussen;
    if (!wahl.length) continue;
    const rang = (s: Standort) => last(s) * 100 + (s.art ? Math.max(0, lieb.indexOf(s.art)) * 3 : 0) + ((h >>> 8) + s.nr * 7) % 3;
    const s = wahl.reduce((a, b) => (rang(b) < rang(a) ? b : a));
    heim.set(w.id, { ort: s.ort, p: s.p, standort: s.nr, art: s.art, gebiet: s.gebiet });
    reihe.set(s.nr, [...(reihe.get(s.nr) ?? []), w.id]);
  }
  const plan = { standorte, heim, reihe };
  PLAN.set(key, plan);
  if (PLAN.size > 24) PLAN.delete(PLAN.keys().next().value as string);
  return plan;
}

/** Wie viele Wesen sich draußen in einer Region gleichzeitig zeigen: man soll suchen, nicht in einer Menge stehen. */
export const UNTERWEGS = 12;

export interface Sichtbar { karte: Karte; ort: string; p: Punkt; art?: BiotopArt; geflohen?: boolean }

/**
 * Welche Wesen zeigen sich gerade und wo? An jedem Standort das erste seiner Reihe, das noch nicht gesammelt ist,
 * dessen Begegnung spielbar ist und das sich zeigen darf (Gerücht gehört, wenn es eines braucht); Gerüchte zuerst.
 * Draußen höchstens `UNTERWEGS` zugleich. `flucht` zählt je Wesen, wie oft es geflohen ist: Es steht dann an einem
 * anderen, gerade freien Standort.
 */
export function sichtbareWesen(welt: Welt, region: string, wesen: Karte[], s: Stand, spielbar: (k: Karte) => boolean, flucht: Record<string, number> = {}): Sichtbar[] {
  const plan = wesenPlan(welt, region, wesen);
  const nachId = new Map(wesen.map(w => [w.id, w]));
  const offen = (id: string) => {
    const k = nachId.get(id), st = s.karten[id];
    return !!k && st !== "getroffen" && st !== "studiert" && spielbar(k) && (!brauchtGeruecht(k) || st === "geruecht");
  };
  const drinnen: Sichtbar[] = [], draussen: (Sichtbar & { rang: number; nr: number })[] = [];
  const rnd = zufallAus(`${welt.saat}:${region}:reihe`);
  const rang = new Map([...nachId.keys()].sort().map(id => [id, rnd()]));
  for (const so of plan.standorte) {
    const wartend = (plan.reihe.get(so.nr) ?? []).filter(offen);
    if (!wartend.length) continue;
    const id = wartend.find(x => s.karten[x] === "geruecht") ?? wartend[0];
    const karte = nachId.get(id)!;
    if (so.ort !== region) drinnen.push({ karte, ort: so.ort, p: so.p });
    else draussen.push({ karte, ort: so.ort, p: so.p, art: so.art, rang: (s.karten[id] === "geruecht" ? 0 : 1) + (rang.get(id) ?? 0), nr: so.nr });
  }
  draussen.sort((a, b) => a.rang - b.rang);
  const gezeigt = draussen.slice(0, UNTERWEGS);
  // Geflohene Wesen stehen an einem Standort, an dem sich gerade niemand zeigt (möglichst weit weg von ihrem alten)
  const besetzt = new Set(gezeigt.map(g => g.nr));
  const freie = plan.standorte.filter(so => so.ort === region && !besetzt.has(so.nr));
  for (const g of gezeigt) {
    const n = flucht[g.karte.id];
    if (!n || !freie.length) continue;
    const weit = [...freie].sort((a, b) => Math.hypot(b.p[0] - g.p[0], b.p[1] - g.p[1]) - Math.hypot(a.p[0] - g.p[0], a.p[1] - g.p[1])).slice(0, Math.max(1, Math.ceil(freie.length / 2)));
    const neu = weit[(n - 1) % weit.length];
    freie.splice(freie.indexOf(neu), 1);
    g.p = neu.p; g.art = neu.art; g.geflohen = true;
  }
  return [...drinnen, ...gezeigt.map(({ karte, ort, p, art, geflohen }) => ({ karte, ort, p, art, geflohen }))];
}

const RICHTUNG = [
  { de: "im Norden", en: "in the north" }, { de: "im Nordosten", en: "in the north-east" }, { de: "im Osten", en: "in the east" }, { de: "im Südosten", en: "in the south-east" },
  { de: "im Süden", en: "in the south" }, { de: "im Südwesten", en: "in the south-west" }, { de: "im Westen", en: "in the west" }, { de: "im Nordwesten", en: "in the north-west" },
];
/** Himmelsrichtung eines Punktes von einem anderen aus (0 = Norden, im Uhrzeigersinn in Achteln) */
export function achtel(von: Punkt, nach: Punkt): number {
  const dx = nach[0] - von[0], dy = nach[1] - von[1];
  const ost = dx > 0 ? 1 : dx < 0 ? -1 : 0, sued = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const steil = Math.abs(dy) > 2.4 * Math.abs(dx), flach = Math.abs(dx) > 2.4 * Math.abs(dy);
  if (steil || ost === 0) return sued > 0 ? 4 : 0;
  if (flach || sued === 0) return ost > 0 ? 2 : 6;
  return ost > 0 ? (sued > 0 ? 3 : 1) : sued > 0 ? 5 : 7;
}
export const PFEILE = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];

/** Wo ein Wesen zuletzt gesehen wurde: »an einer Wurzelhöhle im Nordwesten« oder das Gebiet */
export function fundort(welt: Welt, region: string, wesen: Karte[], k: Karte, sprache: Sprache, gebietName: (g: string) => string): string {
  const h = wesenPlan(welt, region, wesen).heim.get(k.id);
  if (!h) return gebietName(k.gebiet);
  const karte = welt.orte[region];
  if (h.ort !== region) return `${gebietName(h.gebiet ?? k.gebiet)} (${sprache === "de" ? "in einem Haus" : "inside a house"})`;
  if (!h.art) return gebietName(h.gebiet ?? k.gebiet);
  const [kx, ky, kb, kh] = karte.kern ?? [0, 0, karte.breite, karte.hoehe];
  return `${BIOTOP[h.art].bei[sprache]} ${RICHTUNG[achtel([kx + kb / 2, ky + kh / 2], h.p)][sprache]}`;
}

// ── Begleiter mit Spürsinn ──

/**
 * Manche Wesen sind im Duell schwach, haben aber feine Sinne: Als Begleiter wittern sie Wesen in der Nähe und zeigen die
 * Richtung. Spürsinn haben Tiere und sehr scheue oder kluge Wesen (Tarnung oder Köpfchen ab 7), deren Stärke höchstens 4
 * ist. Die Reichweite in Feldern wächst mit ihren Sinnen: 10 + Tarnung + Köpfchen.
 */
export function spuersinn(k: Karte): number {
  const fein = k.klasse === "beast" || k.werte.elu >= 7 || k.werte.int >= 7;
  return fein && k.werte.phy <= 4 ? 10 + k.werte.elu + k.werte.int : 0;
}

/** Das nächste sichtbare Wesen in Reichweite: Richtung (Achtel) und ob es nah ist */
export function wittert(von: Punkt, wesen: { p: Punkt }[], reichweite: number): { richtung: number; nah: boolean } | null {
  let best: Punkt | null = null, d = reichweite;
  for (const w of wesen) {
    const a = Math.hypot(w.p[0] - von[0], w.p[1] - von[1]);
    if (a < d) { d = a; best = w.p; }
  }
  return best ? { richtung: achtel(von, best), nah: d < 6 } : null;
}

// ── Truhen ──

export interface Truhe { schluessel: string; p: Punkt; /** In dieser Truhe sitzt die Mimik */ mimik: boolean; taler: number }
/** Truhen einer Karte: im Umland der Regionen; etwa jede vierte ist eine Mimik (mindestens eine je Region ab fünf Truhen). */
export function truhen(welt: Welt, ort: string): Truhe[] {
  const u = welt.umland[ort];
  if (!u) return [];
  const rnd = zufallAus(`${welt.saat}:${ort}:truhen`);
  const da = erreichbar(u.karte);
  return u.truhen.filter(p => da[p[1] * u.karte.breite + p[0]]).map((p, i) => ({ schluessel: `${ort}:truhe${i}`, p, mimik: i === 2 || rnd() < 0.16, taler: 8 + Math.floor(rnd() * 5) * 3 }));
}
