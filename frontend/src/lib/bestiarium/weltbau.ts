/**
 * Die Welt einer Sitzung: alle Karten mit ihrem prozeduralen Umland (umland.ts), gebaut aus einer Saat.
 * In einer Sitzung ist die Saat der Sitzungscode — die Lehrkraft startet die Sitzung und legt damit die Landschaft fest,
 * alle Spielerinnen und Spieler teilen sie. Ohne Sitzung gilt die feste Saat »aldermark«.
 *
 * Hier steht auch, wo Wesen zu finden sind. Die Welt soll sich nach Suchen und Entdecken anfühlen:
 *  - Jede Region hat Standorte: Verstecke im Umland (uralter Baum, Wurzelhöhle, Quelle …) und wenige Plätze im Kern.
 *  - Jedes Wesen gehört fest zu einem Standort, der zu seiner Klasse passt. An einem Standort zeigt sich immer nur eines;
 *    ist es gesammelt, rückt das nächste nach. So stehen nie viele Wesen beieinander.
 *  - Seltenere Wesen (zwei und drei Sterne) zeigen sich erst, wenn man im Dorf ein Gerücht über sie gehört hat. Nach einem
 *    Gerücht bleibt das Wesen an seinem Platz. Nennt das Gerücht ein Versteck (Quelle, Ruinenbogen, Baumhöhle …), zeigt es sich
 *    erst, wenn man die Stelle untersucht.
 *  - Verstecke kann man auch ohne Gerücht durchsuchen: Manchmal stöbert man so ein scheues, seltenes Wesen auf (durchsuche).
 *  - An manchen Verstecken ruft ein Ritual ein starkes Wesen herbei (rufe): Feuer im Steinkreis, ein Stein in die Quelle,
 *    Klopfen am uralten Baum. Höhleneingänge und Ruinenbögen führen in ein Verlies (verlies.ts).
 *  - Scheue Wesen fliehen an einen anderen Standort, wenn man auf sie zurennt (flucht).
 */
import { zeitPasst } from "./zeit";
import { mimikMoeglich, tarnungVon, versteckTaler, type Tarnung } from "./mimik";
import type { Karte, Klasse, Sprache } from "./daten";
import { RITUAL_PAUSE_MS, SUCH_PAUSE_MS, type Stand } from "./stand";
import { BIOTOP, erweitere, type BiotopArt, type Umland } from "./umland";
import { begehbar, DORFLEUTE, erreichbar, gebietVon, KARTEN_DER_REGIONEN, OHNE_WEG, ORTE, plaetze, STADT, streue, zufallAus, type Punkt, type RegionKarte } from "./welt";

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
    // Türen von einer Region in eine andere (Unterwelt → Friedhof): Ankunft im Umland des Ziels verschoben
    if (u) orte[id] = { ...u.karte, ausgaenge: u.karte.ausgaenge?.map(a => ({ ...a, an: ankunft(id, a.ziel, a.an) })),
      tueren: u.karte.tueren?.map(t => { const z = umland[t.ziel]; return z && t.an ? { ...t, an: [t.an[0] + z.dx, t.an[1] + z.dy] as Punkt } : t; }) };
    else if (id === STADT) orte[id] = { ...k, ausgaenge: k.ausgaenge?.map(a => ({ ...a, an: ankunft(id, a.ziel, a.an) })) };
    else orte[id] = { ...k, tueren: k.tueren?.map(t => { const z = umland[t.ziel]; return z && t.an ? { ...t, an: [t.an[0] + z.dx, t.an[1] + z.dy] as Punkt } : t; }) };
  }
  // Geschlossene Wege (OHNE_WEG): Ihr Ausgang fällt weg (die Sackgasse dahinter ist in umland.ts schon zugewachsen)
  for (const [id, o] of Object.entries(orte)) if (o.ausgaenge) orte[id] = { ...o, ausgaenge: o.ausgaenge.filter(a => !OHNE_WEG.has(id) && !OHNE_WEG.has(a.ziel)) };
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

/** Ein Punkt der Kernkarte eines Ortes in der Welt (Regionen haben Umland: verschoben), etwa der Platz eines Ereignisses */
export const imUmland = (welt: Welt, ort: string, p: Punkt): Punkt => {
  const u = welt.umland[ort];
  return u ? [p[0] + u.dx, p[1] + u.dy] : p;
};

// ── Wesen ──

/** Seltenere Wesen zeigen sich erst, wenn man ein Gerücht über sie gehört hat. */
export const brauchtGeruecht = (k: Karte) => k.sterne >= 2;
/**
 * Wesen mit drei Sternen gibt es nur einmal: als Endgegner im Innersten eines Verlieses oder als Lohn eines Hüters. Draußen zeigen sie
 * sich nie, weder an ihrem Standort noch beim Suchen, Herbeirufen oder in Gerüchten.
 */
export const imFreien = (k: Karte) => k.sterne < 3;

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
 * Hausgeister wohnen im Haus (höchstens zwei je Haus, über alle Stockwerke), die übrigen zu sechs Zehnteln an Verstecken im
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
    for (let n = 0; n < PLAETZE_JE_GEBIET; n++) {
      const p = streue(dort, belegt, rnd, [10, 8, 6]);
      if (!p) break;
      belegt.push(p);
      standorte.push({ nr: standorte.length, ort: region, p, gebiet });
    }
  }
  const sortiert = [...wesen].sort((a, b) => a.id.localeCompare(b.id));
  // Hausgeister: je Stockwerk (Innenraum) höchstens ein Wesen des passenden Gebiets, je Haus insgesamt höchstens HAUS_BEWOHNER
  const rndInnen = zufallAus(region + ":innen");
  const raeume = Object.entries(welt.orte).filter(([, r]) => r.region === region && r.gebiet).sort(([a], [b]) => a.localeCompare(b));
  const proHaus = new Map<string, number>();
  for (const [ort, raum] of raeume) {
    // Ein Haus (mit allen Stockwerken) hat höchstens zwei Bewohner: sonst wartet auf jedem Stock die nächste Begegnung
    const haus = hausVon(ort);
    const platzImHaus = HAUS_BEWOHNER - (proHaus.get(haus) ?? 0);
    if (platzImHaus <= 0) continue;
    const kandidaten = sortiert.filter(w => w.gebiet === raum.gebiet && !heim.has(w.id));
    const plaetzeInnen = plaetze(raum).filter(p => (welt.leute[ort] ?? []).every(n => Math.hypot(n.p[0] - p[0], n.p[1] - p[1]) >= 2));
    for (let i = 0; i < Math.min(1, platzImHaus) && kandidaten.length && plaetzeInnen.length; i++) {
      proHaus.set(haus, (proHaus.get(haus) ?? 0) + 1);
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

/** So lange bleibt ein Wesen an einem Standort, bevor es zu einem anderen in seinem Gebiet zieht (ms) */
export const WANDER_MS = 5 * 60 * 1000;
/** So oft setzt ein Wesen einen kleinen Schritt um seinen Standort (ms) */
export const SCHRITT_MS = 8000;

/**
 * Kleine Schritte um den Standort: Das Wesen streift im Umkreis von `radius` Feldern über begehbare Felder (auch stehen bleiben
 * ist möglich). Fest je Wesen und Takt, damit jede Spielerin dasselbe sieht und Tests nicht würfeln.
 */
export function wandere(k: RegionKarte, basis: Punkt, id: string, takt: number, radius = 2, frei: (p: Punkt) => boolean = () => true): Punkt {
  const felder: Punkt[] = [basis];
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    const p: Punkt = [basis[0] + dx, basis[1] + dy];
    if ((dx || dy) && begehbar(k, p) && k.raster[p[1]][p[0]] !== "~") felder.push(p);
  }
  // ab dem gewürfelten Feld der Reihe nach das erste, das frei ist; sonst bleibt das Wesen an seinem Standort
  const start = hashText(`${id}:${takt}`) % felder.length;
  for (let i = 0; i < felder.length; i++) { const p = felder[(start + i) % felder.length]; if (frei(p)) return p; }
  return basis;
}

const abstand = (a: Punkt, b: Punkt) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
/** So nah dürfen sich zwei Wesen (oder ein Wesen und eine Person) nicht kommen: nie auf demselben oder dem Nachbarfeld */
export const WESEN_ABSTAND = 2;

/**
 * Setzt alle Wesen einer Karte um einen Schritt (wandere) und sorgt dafür, dass keines auf oder neben einem anderen Wesen oder
 * einer festen Stelle (Leute, Spielfigur) landet. Der Reihe nach nach Kennung: Wer zuerst kommt, nimmt sich sein Feld.
 */
export function streuen(k: RegionKarte, wesen: { id: string; p: Punkt; /** bleibt genau hier stehen */ still?: boolean }[], takt: number, fest: Punkt[] = [], radius = 2): Map<string, Punkt> {
  const gesetzt: Punkt[] = [];
  const aus = new Map<string, Punkt>();
  // Wesen, mit denen man gerade zu tun hat, stehen still und zuerst: Die anderen weichen ihnen aus
  for (const w of wesen) if (w.still) { gesetzt.push(w.p); aus.set(w.id, w.p); }
  for (const w of [...wesen].filter(x => !x.still).sort((a, b) => a.id.localeCompare(b.id))) {
    const andere = wesen.filter(x => x.id !== w.id).map(x => x.p);
    const p = wandere(k, w.p, w.id, takt, radius, q => gesetzt.every(g => abstand(g, q) >= WESEN_ABSTAND) && fest.every(f => abstand(f, q) >= 1)
      && andere.every(o => abstand(o, q) >= 1 || o === w.p));
    gesetzt.push(p);
    aus.set(w.id, p);
  }
  return aus;
}

/** So oft setzt ein Wesen einen Schritt, wenn es streift (ms): kurz, damit es lebendig wirkt */
export const STREIF_MS = 1500;
/** Nur was so nah an der Spielfigur steht (in Feldern, etwa der sichtbare Ausschnitt), bewegt sich; die übrigen stehen */
export const BEWEGT_RADIUS = 11;
/** Und davon höchstens so viele zugleich (die nächsten): wenige Wesen in Bewegung, dafür ruhig */
export const BEWEGT_MAX = 5;
/** Wie viele Felder sich ein Wesen höchstens von seinem Standort entfernt */
export const STREIF_RADIUS = 3;
/** Wie oft ein Wesen kurz rastet (Anteil der Schritte, in denen es stehen bleibt) */
export const STREIF_RAST = 0.3;
/** So viele Takte gilt ein Ziel: Das Wesen geht hin (ein Feld je Takt) und rastet dort, bis das nächste Ziel gewählt wird */
export const STREIF_ZIEL_TAKTE = 8;

/**
 * Wesen streifen Schritt für Schritt um ihren Standort (`heim`): Jeder Takt ist ein Schritt auf ein Nachbarfeld, mit kurzen Pausen
 * dazwischen. Sie bleiben im Umkreis von STREIF_RADIUS ihres Standorts, halten Abstand zueinander und zu festen Stellen und
 * räumen das Feld um die Spielfigur (`meide`): Sie stehen ihr nie im Weg und gehen ihr aus dem Weg, wenn sie zu nah sind.
 * Wer `still` ist (im Gespräch oder Duell), bleibt genau stehen. Fest je Wesen und Takt, damit Tests nicht würfeln.
 */
export function streife(k: RegionKarte, wesen: { id: string; /** wo es jetzt steht */ p: Punkt; /** sein Standort */ heim: Punkt; still?: boolean }[], takt: number,
  fest: Punkt[] = [], meide?: Punkt | null, radius = STREIF_RADIUS): Map<string, Punkt> {
  const gesetzt: Punkt[] = [];
  const aus = new Map<string, Punkt>();
  for (const w of wesen) if (w.still) { gesetzt.push(w.p); aus.set(w.id, w.p); }
  const imWeg = (q: Punkt) => !!meide && abstand(meide, q) < 2;
  for (const w of [...wesen].filter(x => !x.still).sort((a, b) => a.id.localeCompare(b.id))) {
    const andere = wesen.filter(x => x.id !== w.id).map(x => x.p);
    // wer zu weit von seinem Standort steht (er ist umgezogen), setzt neu an
    const von: Punkt = abstand(w.p, w.heim) > radius + 1 ? w.heim : w.p;
    const ok = (q: Punkt) => gesetzt.every(g => abstand(g, q) >= WESEN_ABSTAND) && fest.every(f => abstand(f, q) >= 1) && andere.every(o => abstand(o, q) >= 1) && !imWeg(q);
    // Ein Ziel im Umkreis des Standorts (wechselt alle STREIF_ZIEL_TAKTE Takte); das Wesen geht gerade darauf zu und rastet dort.
    // So läuft es zielstrebig statt zu zappeln: keine Richtungswechsel von Takt zu Takt, dafür längere Pausen.
    const zielNr = Math.floor(takt / STREIF_ZIEL_TAKTE);
    const kandidaten: Punkt[] = [];
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const q: Punkt = [w.heim[0] + dx, w.heim[1] + dy];
      if (begehbar(k, q) && k.raster[q[1]][q[0]] !== "~") kandidaten.push(q);
    }
    const ziel = kandidaten.length ? kandidaten[hashText(`${w.id}:ziel:${zielNr}`) % kandidaten.length] : w.heim;
    // Start des Weges verteilen: nicht alle Wesen brechen im selben Takt auf
    const aufbruch = takt % STREIF_ZIEL_TAKTE >= hashText(`${w.id}:start:${zielNr}`) % 3;
    let p: Punkt = von;
    const naeher = (q: Punkt) => Math.hypot(q[0] - ziel[0], q[1] - ziel[1]);
    const innen = imWeg(von);   // wer im Feld um die Spielfigur steht, muss hinaus, egal wohin das Ziel liegt
    if (aufbruch && (innen || abstand(von, ziel) > 0)) {
      let beste: Punkt | null = null;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const q: Punkt = [von[0] + dx, von[1] + dy];
        if (!(dx || dy) || !begehbar(k, q) || k.raster[q[1]][q[0]] === "~" || abstand(q, w.heim) > radius || !ok(q)) continue;
        // Diagonalen nur, wenn beide Nachbarfelder begehbar sind (nicht um Ecken schneiden)
        if (dx && dy && !(begehbar(k, [von[0] + dx, von[1]]) && begehbar(k, [von[0], von[1] + dy]))) continue;
        if (!beste || naeher(q) < naeher(beste) - 1e-9 || (Math.abs(naeher(q) - naeher(beste)) < 1e-9 && hashText(`${w.id}:${takt}:${q.join()}`) % 2 === 0)) beste = q;
      }
      // nur Schritte, die dem Ziel näher bringen (außer hinaus aus dem Feld um die Spielfigur): kein Hin und Her an Hindernissen
      if (beste && (innen || naeher(beste) < naeher(von))) p = beste;
    }
    gesetzt.push(p);
    aus.set(w.id, p);
  }
  return aus;
}

/** Das Haus, zu dem ein Innenraum gehört: alle Stockwerke (»…-og1«) haben dieselbe Kennung */
export const hausVon = (ort: string) => ort.replace(/-og\d+$/, "");
/** So viele Wesen wohnen höchstens in einem Haus, alle Stockwerke zusammen */
export const HAUS_BEWOHNER = 2;

/** Wie viele Wesen sich draußen in einer Region gleichzeitig zeigen: man soll suchen, nicht in einer Menge stehen. */
export const UNTERWEGS = 12;

/** Plätze im Kern je Gebiet, an denen sich Wesen zeigen können (mehr Plätze: weniger Wiederholung am selben Fleck) */
export const PLAETZE_JE_GEBIET = 5;

export interface Sichtbar { karte: Karte; ort: string; p: Punkt; art?: BiotopArt; geflohen?: boolean; /** Nummer des Standorts: Nach einer Begegnung ruht er eine Weile */ nr?: number;
  /** bleibt an seinem Platz (Gerücht gehört, aufgestöbert oder herbeigerufen): kein Umzug, keine Ruhezeit des Standorts */ fest?: boolean }

/** Wartet ein Wesen nach einem Gerücht an einem Versteck darauf, dass man die Stelle untersucht? */
const wartetVerborgen = (s: Stand, id: string, so: Standort) => s.karten[id] === "geruecht" && !!so.art && so.ort !== undefined && s.erschienen?.[id] === undefined;

/**
 * Welche Wesen zeigen sich gerade und wo? An jedem Standort das erste seiner Reihe, das noch nicht gesammelt ist,
 * dessen Begegnung spielbar ist und das sich zeigen darf (Gerücht gehört, wenn es eines braucht); Gerüchte zuerst.
 * Draußen höchstens `UNTERWEGS` zugleich. `flucht` zählt je Wesen, wie oft es geflohen ist: Es steht dann an einem
 * anderen, gerade freien Standort.
 */
export function sichtbareWesen(welt: Welt, region: string, wesen: Karte[], s: Stand, spielbar: (k: Karte) => boolean, flucht: Record<string, number> = {}, gesperrt: ReadonlySet<string> = new Set(), epoche = 0, ruhend: ReadonlySet<number> = new Set()): Sichtbar[] {
  const plan = wesenPlan(welt, region, wesen);
  const nachId = new Map(wesen.map(w => [w.id, w]));
  // Gesperrte Wesen (gerade getroffen, von uns oder in der Sitzung) zeigen sich nicht. Schon gesammelte kommen nach der Sperre
  // wieder und geben dann eine doppelte Karte; ungetroffene Wesen haben an jedem Standort Vorrang.
  const gesammelt = (id: string) => s.karten[id] === "getroffen" || s.karten[id] === "studiert";
  const offen = (id: string) => {
    const k = nachId.get(id), st = s.karten[id];
    // Nachtwesen zeigen sich nur nachts, Tagwesen nur am Tag, alle anderen jederzeit (zeit.ts)
    return !!k && imFreien(k) && !gesperrt.has(id) && spielbar(k) && zeitPasst(k, !!s.nacht) && (!brauchtGeruecht(k) || !!st);
  };
  const drinnen: Sichtbar[] = [], draussen: (Sichtbar & { rang: number; nr: number })[] = [];
  const rnd = zufallAus(`${welt.saat}:${region}:reihe`);
  const rang = new Map([...nachId.keys()].sort().map(id => [id, rnd()]));
  // Wesen, die sich an einem Versteck gezeigt haben (untersucht, aufgestöbert, herbeigerufen), stehen dort, bis man sie gewonnen hat
  const erschienen: Sichtbar[] = [];
  const festNr = new Set<number>(), festId = new Set<string>();
  for (const [id, nr] of Object.entries(s.erschienen ?? {})) {
    const karte = nachId.get(id), so = plan.standorte[nr];
    if (!karte || !imFreien(karte) || !so || so.ort !== region || gesperrt.has(id) || festNr.has(nr)) continue;   // (auch aus alten Spielständen)
    festNr.add(nr); festId.add(id);
    erschienen.push({ karte, ort: so.ort, p: so.p, art: so.art, nr, fest: true });
  }
  for (const so of plan.standorte) {
    if (festNr.has(so.nr)) continue;
    // nach einem Gerücht wartet das Wesen an einem Versteck verborgen, bis man die Stelle untersucht
    const wartend = (plan.reihe.get(so.nr) ?? []).filter(id => offen(id) && !festId.has(id) && !wartetVerborgen(s, id, so)).sort((a, b) => Number(gesammelt(a)) - Number(gesammelt(b)));
    if (!wartend.length) continue;
    const id = wartend.find(x => s.karten[x] === "geruecht") ?? wartend[0];
    const fest = s.karten[id] === "geruecht";
    if (ruhend.has(so.nr) && !fest) continue;   // an diesem Standort war gerade eine Begegnung: Er ruht, niemand rückt nach
    const karte = nachId.get(id)!;
    if (so.ort !== region) drinnen.push({ karte, ort: so.ort, p: so.p, nr: so.nr, fest });
    else draussen.push({ karte, ort: so.ort, p: so.p, art: so.art, rang: (fest ? 0 : 1) + (gesammelt(id) ? 10 : 0) + (rang.get(id) ?? 0), nr: so.nr, fest });
  }
  draussen.sort((a, b) => a.rang - b.rang);
  // Wesen mit Gerücht zeigen sich immer; für die übrigen bleibt, was vom Höchstwert übrig ist
  const gezeigt = draussen.filter((d, i) => d.fest || i < UNTERWEGS);
  // Geflohene Wesen stehen an einem Standort, an dem sich gerade niemand zeigt (möglichst weit weg von ihrem alten)
  const besetzt = new Set([...gezeigt.map(g => g.nr), ...festNr]);
  const freie = plan.standorte.filter(so => so.ort === region && !besetzt.has(so.nr));
  for (const g of gezeigt) {
    const n = flucht[g.karte.id];
    if (!n || !freie.length) continue;
    const weit = [...freie].sort((a, b) => Math.hypot(b.p[0] - g.p[0], b.p[1] - g.p[1]) - Math.hypot(a.p[0] - g.p[0], a.p[1] - g.p[1])).slice(0, Math.max(1, Math.ceil(freie.length / 2)));
    const neu = weit[(n - 1) % weit.length];
    freie.splice(freie.indexOf(neu), 1);
    g.p = neu.p; g.art = neu.art; g.geflohen = true; g.nr = neu.nr;
  }
  // Umzug: Mit jeder Epoche (WANDER_MS) zieht ein Wesen zu einem anderen Standort seines Gebiets, der gerade frei ist
  if (epoche > 0) {
    const belegt = new Set(gezeigt.map(g => g.p.join(",")));
    const heimat = new Map(gezeigt.map(g => [g.karte.id, g.p] as const));
    for (const g of gezeigt) {
      if (flucht[g.karte.id] || g.fest) continue;   // wer nach einem Gerücht an seinem Platz steht, zieht nicht um
      // Sein Streifgebiet: die sechs Standorte, die seinem Heimatstandort am nächsten liegen (feste Menge je Wesen)
      const h = heimat.get(g.karte.id)!;
      const meine = plan.standorte.filter(so => so.ort === region)
        .sort((a, b) => Math.hypot(a.p[0] - h[0], a.p[1] - h[1]) - Math.hypot(b.p[0] - h[0], b.p[1] - h[1]) || a.nr - b.nr).slice(0, 6);
      if (meine.length < 2) continue;
      const ziel = meine[hashText(`${welt.saat}:${g.karte.id}:${epoche}`) % meine.length];
      if (ziel.p.join(",") !== g.p.join(",") && (gezeigt.some(o => o !== g && abstand(o.p, ziel.p) < WESEN_ABSTAND) || festNr.has(ziel.nr))) continue;
      belegt.delete(g.p.join(","));
      g.p = ziel.p; g.art = ziel.art; g.nr = ziel.nr;
      belegt.add(ziel.p.join(","));
    }
  }
  return [...drinnen, ...erschienen, ...gezeigt.map(({ karte, ort, p, art, geflohen, nr, fest }) => ({ karte, ort, p, art, geflohen, nr, fest }))];
}

// ── Verstecke untersuchen, Rituale ──

/** Was man an einem Versteck außer Suchen tun kann: ein Verlies betreten oder mit einem Ritual ein starkes Wesen rufen */
export type StellenTat = "verlies" | "feuer" | "stein" | "klopfen";
export const STELLEN_TAT: Partial<Record<BiotopArt, StellenTat>> = {
  hoehleneingang: "verlies", ruinenbogen: "verlies", tropfstein: "verlies",
  steinkreis: "feuer", felsnadel: "feuer", quelle: "stein", kristall: "stein", uralt: "klopfen",
};
/** Feuerholz für das Feuer im Steinkreis (Gegenstand aus der Tasche) */
export const FEUER_GABE = "holz";
/** Mit dieser Wahrscheinlichkeit antwortet ein starkes Wesen auf ein Ritual: Das Feuer kostet Holz und wirkt immer */
export const RUF_CHANCE: Record<Exclude<StellenTat, "verlies">, number> = { feuer: 1, stein: 0.6, klopfen: 0.5 };

export interface Stelle { /** Nummer des Standorts */ nr: number; /** hier steht man davor (und hier zeigen sich Wesen) */ p: Punkt; /** das Feld neben dem Standplatz: Dort sitzt die Marke zum Untersuchen */ marke: Punkt; art: BiotopArt; tat?: StellenTat }
/** Die Verstecke einer Region als Stellen, die man untersuchen kann (ihre Nummer ist die des Standorts: Verstecke kommen im Plan zuerst) */
export function stellen(welt: Welt, region: string): Stelle[] {
  const fertig = STELLEN.get(welt)?.[region];
  if (fertig) return fertig;
  const aus: Stelle[] = (welt.umland[region]?.verstecke ?? []).map((v, nr) => ({ nr, p: v.platz, marke: [v.platz[0] + 1, v.platz[1]] as Punkt, art: v.art, tat: STELLEN_TAT[v.art] }));
  // Jede Region hat mindestens ein Verlies und einen Feuerplatz: Fehlt das passende Versteck, übernimmt ein anderes die Rolle
  for (const [tat, ersatz] of ERSATZ) {
    if (aus.some(x => x.tat === tat)) continue;
    for (const art of ersatz) { const x = aus.find(y => y.art === art && !y.tat); if (x) { x.tat = tat; break; } }
  }
  STELLEN.set(welt, { ...STELLEN.get(welt), [region]: aus });
  return aus;
}
const STELLEN = new WeakMap<Welt, Record<string, Stelle[]>>();
const ERSATZ: [StellenTat, BiotopArt[]][] = [
  ["verlies", ["wurzelhoehle", "dickicht", "hohlstamm", "baumhoehle"]],
  ["feuer", ["pilzring", "hohlstamm", "dickicht", "baumhoehle", "wurzelhoehle"]],
];

export type Fund =
  /** ein Wesen zeigt sich: nach einem Gerücht (`neu` false) oder frisch aufgestöbert */
  | { art: "wesen"; karte: Karte; neu: boolean }
  | { art: "nichts" }
  /** gerade erst durchsucht: bis dahin ruht die Stelle */
  | { art: "ruht"; bis: number };

/**
 * Ein Versteck untersuchen. Wartet hier nach einem Gerücht ein Wesen, zeigt es sich. Sonst stöbert man mit etwas Glück ein seltenes
 * Wesen auf, von dem man noch nichts gehört hat: am ehesten eines, das hier wohnt, sonst eines, dessen Klasse solche Verstecke mag;
 * scheue Wesen zuerst. Danach ruht die Stelle (SUCH_PAUSE_MS). Fest je Stelle und Versuch, damit Tests nicht würfeln.
 */
export function durchsuche(welt: Welt, region: string, wesen: Karte[], s: Stand, nr: number, spielbar: (k: Karte) => boolean, gesperrt: ReadonlySet<string> = new Set(), jetzt = Date.now()): Fund {
  const plan = wesenPlan(welt, region, wesen);
  const so = plan.standorte[nr];
  if (!so || !so.art) return { art: "nichts" };
  const da = Object.entries(s.erschienen ?? {}).find(([, n]) => n === nr);
  const schonDa = da && wesen.find(w => w.id === da[0]);
  if (schonDa) return { art: "wesen", karte: schonDa, neu: false };
  const frei = (k: Karte) => spielbar(k) && !gesperrt.has(k.id) && s.erschienen?.[k.id] === undefined;
  const geruecht = wesen.find(k => s.karten[k.id] === "geruecht" && plan.heim.get(k.id)?.standort === nr && frei(k));
  if (geruecht) return { art: "wesen", karte: geruecht, neu: false };
  const key = `${region}:${nr}`;
  const zuletzt = s.gesucht?.[key];
  if (zuletzt && zuletzt.zeit + SUCH_PAUSE_MS > jetzt) return { art: "ruht", bis: zuletzt.zeit + SUCH_PAUSE_MS };
  const rnd = zufallAus(`${welt.saat}:${key}:such:${zuletzt?.mal ?? 0}`);
  const unbekannt = wesen.filter(k => brauchtGeruecht(k) && imFreien(k) && !s.karten[k.id] && k.begegnung !== "legendary_duel" && frei(k));
  const hier = unbekannt.filter(k => plan.heim.get(k.id)?.standort === nr);
  const passend = unbekannt.filter(k => VORLIEBE[k.klasse]?.includes(so.art!));
  const pool = hier.length ? hier : passend;
  if (!pool.length || rnd() >= (hier.length ? SUCH_CHANCE_HIER : SUCH_CHANCE)) return { art: "nichts" };
  // scheue Wesen zuerst
  const gewicht = (k: Karte) => (k.werte.elu >= 7 ? 2 : 1);
  const sortiert = [...pool].sort((a, b) => a.id.localeCompare(b.id));
  let w = rnd() * sortiert.reduce((n, k) => n + gewicht(k), 0);
  for (const k of sortiert) { w -= gewicht(k); if (w <= 0) return { art: "wesen", karte: k, neu: true }; }
  return { art: "wesen", karte: sortiert[sortiert.length - 1], neu: true };
}
/** Wie oft Suchen ein seltenes Wesen aufstöbert: wo eines wohnt öfter als anderswo */
export const SUCH_CHANCE_HIER = 0.7, SUCH_CHANCE = 0.4;

export type Ruf = { art: "wesen"; karte: Karte } | { art: "still" } | { art: "ruht"; bis: number };
/**
 * Ein Ritual an einem Versteck ruft eine Legende der Region herbei (mit einem oder zwei Sternen: Dreisterne-Wesen zeigen sich nur in
 * Verliesen und bei Hütern), zuerst solche, deren Karte noch fehlt. Nicht jedes Ritual wird erhört (RUF_CHANCE); danach wirkt es an dieser Stelle eine Weile nicht.
 */
export function rufe(welt: Welt, region: string, wesen: Karte[], s: Stand, nr: number, tat: Exclude<StellenTat, "verlies">, spielbar: (k: Karte) => boolean, gesperrt: ReadonlySet<string> = new Set(), jetzt = Date.now()): Ruf {
  const key = `${region}:${nr}`;
  const da = Object.entries(s.erschienen ?? {}).find(([, n]) => n === nr);
  const schonDa = da && wesen.find(w => w.id === da[0]);
  if (schonDa) return { art: "wesen", karte: schonDa };
  const zuletzt = s.ritual?.[key];
  if (zuletzt && zuletzt.zeit + RITUAL_PAUSE_MS > jetzt) return { art: "ruht", bis: zuletzt.zeit + RITUAL_PAUSE_MS };
  const rnd = zufallAus(`${welt.saat}:${key}:ruf:${zuletzt?.mal ?? 0}`);
  if (rnd() >= RUF_CHANCE[tat]) return { art: "still" };
  const stark = wesen.filter(k => k.begegnung === "legendary_duel" && imFreien(k) && spielbar(k) && !gesperrt.has(k.id) && s.erschienen?.[k.id] === undefined);
  const neu = stark.filter(k => !(s.karten[k.id] === "getroffen" || s.karten[k.id] === "studiert"));
  const pool = (neu.length ? neu : stark).sort((a, b) => a.id.localeCompare(b.id));
  if (!pool.length) return { art: "still" };
  return { art: "wesen", karte: pool[Math.floor(rnd() * pool.length)] };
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

export interface Truhe { schluessel: string; p: Punkt; /** In dieser Truhe sitzt die Mimik */ mimik: boolean; taler: number; /** Worin der Schatz liegt (Truhe, Fass, Stumpf …, mimik.ts) */ tarnung: Tarnung }
/** Truhen einer Karte: im Umland der Regionen; etwa jede vierte ist eine Mimik (mindestens eine je Region ab fünf Truhen, keine auf dem
 * Friedhof). Die Taler wachsen mit der Stufe des Gebiets; das Versteck sieht aus wie die Dinge der Gegend (mimik.ts). */
export function truhen(welt: Welt, ort: string): Truhe[] {
  const u = welt.umland[ort];
  if (!u) return [];
  const rnd = zufallAus(`${welt.saat}:${ort}:truhen`);
  const da = erreichbar(u.karte);
  const mimikDa = mimikMoeglich(ort), tarnung = tarnungVon(ort);
  return u.truhen.filter(p => da[p[1] * u.karte.breite + p[0]]).map((p, i) => {
    const mimik = (i === 2 || rnd() < 0.06) && mimikDa;
    return { schluessel: `${ort}:truhe${i}`, p, mimik, taler: versteckTaler(8 + Math.floor(rnd() * 5) * 3, ort), tarnung };
  });
}
