/**
 * Abfrage + Ergebnis → wo jede Person auf dem Hof steht, welche Linien, Ringe und Zahlen auf dem Boden sind.
 * Reine Rechnung ohne Grafik: Der 3D-Hof (hof.ts) und der flache Plan (Plan.tsx) zeichnen dasselbe.
 * Maße in Metern, Mitte bei 0/0, +z zeigt zur Kamera.
 */
import { zufallsquelle } from "@/lib/bausteine/zufall";
import { gilt, spaltenName, verbinde } from "./sql/rechnen";
import type { Ausdruck, Datenbank, Ergebnis } from "./sql/typen";

export type Hof = { b: number; t: number };
export const QUER: Hof = { b: 32, t: 17 }, HOCH: Hof = { b: 17, t: 23 };
export type Platz = { id: number; x: number; z: number; /** im Ergebnis */ drin: boolean; /** Zettel auf dem Kopf */ stapel: number; /** Durchgänge auf dem Weg dorthin */ tore: [number, number][] };
export type Schrift = { text: string; x: number; z: number; /** Höhe der Buchstaben */ gr: number; farbe: "tinte" | "akzent" | "blass"; anker: "links" | "mitte" | "rechts"; /** höchstens so breit */ max?: number };
export type Linie = { x1: number; z1: number; x2: number; z2: number; art: "tor" | "mass" };
export type Rechteck = { x: number; z: number; b: number; t: number };
export type Ring = { x: number; z: number; r: number };
export type Choreo = {
  plaetze: Platz[]; schriften: Schrift[]; linien: Linie[]; feld: Rechteck | null;
  ringe: Ring[]; /** Für jede Lage (Bitmuster der Ringe) steht hier, ob sie zum Ergebnis gehört */ lagen: boolean[];
  /** Zettel ohne Person: Nummern auf dem Boden */ karten: { x: number; z: number; text: string }[];
  /** Zettelstapel als Säulen */ saeulen: { x: number; z: number; n: number }[];
};
export type Leute = { tabelle: string; id: string };
export const GAESTE: Leute = { tabelle: "gaeste", id: "gast_id" }, UMFRAGE: Leute = { tabelle: "umfrage", id: "nr" };

export const teile = (x: Ausdruck | null, art: "und" | "oder"): Ausdruck[] => (!x ? [] : x.art === art ? x.teile.flatMap(t => teile(t, art)) : [x]);
/** Eine Bedingung in kurzen Worten, wie sie auf dem Boden steht */
export function kurz(x: Ausdruck): string {
  switch (x.art) {
    case "spalte": return x.name;
    case "wert": return x.wert === null ? "leer" : String(x.wert);
    case "funktion": return spaltenName(x);
    case "vergleich": return x.op === "=" && x.links.art === "spalte" && x.rechts.art === "wert" && typeof x.rechts.wert === "string" ? x.rechts.wert : `${kurz(x.links)} ${{ "=": "=", "<>": "≠", "<": "<", "<=": "≤", ">": ">", ">=": "≥" }[x.op]} ${kurz(x.rechts)}`;
    case "zwischen": return `${kurz(x.von)} bis ${kurz(x.bis)}`;
    case "in": return x.werte.map(kurz).join(" / ");
    case "wie": return `${kurz(x.x)} wie ${kurz(x.muster)}`;
    case "leer": return `${kurz(x.x)} leer`;
    case "nicht": return `nicht ${kurz(x.x)}`;
    case "und": return x.teile.map(kurz).join(" und ");
    case "oder": return x.teile.map(kurz).join(" oder ");
  }
}

const klemm = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** n Leute locker in ein Rechteck stellen */
export function fuelle(r: Rechteck, n: number, saat = 1, dicht = 1.32): [number, number][] {
  if (!n) return []; const z = zufallsquelle(saat * 7919 + n), s = Math.min(dicht, Math.sqrt(Math.max(.1, r.b * r.t) / n) * .94);
  let spalten = klemm(Math.floor(r.b / s), 1, n), reihen = Math.ceil(n / spalten);
  // Wenige Leute stehen als Traube in der Mitte, nicht als eine lange Zeile
  if (n > 2 && reihen * s < r.t * .6) { spalten = klemm(Math.ceil(Math.sqrt(n * r.b / r.t)), 1, spalten); reihen = Math.ceil(n / spalten); }
  const dx = Math.min(s * 1.15, r.b / spalten), dz = Math.min(s * 1.05, r.t / reihen);
  return Array.from({ length: n }, (_, i) => {
    const j = Math.floor(i / spalten), inReihe = j === reihen - 1 ? n - j * spalten : spalten;
    const x = r.x + r.b / 2 + (i % spalten - (inReihe - 1) / 2) * dx + (j % 2 - .5) * dx * .3 + (z() - .5) * dx * .34, zz = r.z + r.t / 2 + (j - (reihen - 1) / 2) * dz + (z() - .5) * dz * .34;
    return [klemm(x, r.x, r.x + r.b), klemm(zz, r.z, r.z + r.t)];
  });
}

const leer = (): Choreo => ({ plaetze: [], schriften: [], linien: [], feld: null, ringe: [], lagen: [], karten: [], saeulen: [] });

/** Welche Teile der Bedingung sind einzelne Vergleiche? Nur dann lassen sich zwei oder drei Ringe malen. */
export function atome(x: Ausdruck | null): Ausdruck[] | null {
  const aus: Ausdruck[] = []; let ok = !!x;
  (function geh(y: Ausdruck | null) { if (!y || !ok) return; if (y.art === "und" || y.art === "oder") y.teile.forEach(geh); else if (y.art === "nicht") geh(y.x); else if (["vergleich", "zwischen", "in", "wie", "leer"].includes(y.art)) { if (!aus.some(a => kurz(a) === kurz(y))) aus.push(y); } else ok = false; })(x);
  return ok && aus.length >= 2 && aus.length <= 3 ? aus : null;
}
export const ringeMoeglich = (e: Ergebnis | null, tabelle = GAESTE.tabelle) => !!e && e.befehl.von?.tabelle === tabelle && !e.gruppiert && !e.befehl.dazu.length && !e.befehl.ordnung.length && e.befehl.grenze === null && !!atome(e.befehl.wo);

function mitRingen(db: Datenbank, e: Ergebnis, l: Leute, hof: Hof): Choreo {
  const c = leer(), A = atome(e.befehl.wo)!, v = verbinde(db, e.befehl), t = db.tabellen.find(x => x.name === l.tabelle)!, quer = hof.b > hof.t;
  const r = A.length === 2 ? (quer ? 6.6 : 6) : quer ? 5 : 5.2;
  c.ringe = A.length === 2 ? (quer ? [{ x: -r * .62, z: 0, r }, { x: r * .62, z: 0, r }] : [{ x: 0, z: -r * .62, r }, { x: 0, z: r * .62, r }])
    : (quer ? [{ x: -r * .68, z: -r * .38, r }, { x: r * .68, z: -r * .38, r }, { x: 0, z: r * .5, r }] : [{ x: -r * .5, z: -r * .75, r }, { x: r * .5, z: -r * .35, r }, { x: -r * .2, z: r * .62, r }]);
  const drin = new Set(e.zeilen.flatMap(z => z.herkunft[l.tabelle] ?? [])), nach = new Map<number, number[]>();
  // Das Ergebnis je Lage: mit den Ringen als Wahrheitswerten ausgerechnet
  const wahr = (x: Ausdruck, m: number): boolean => (x.art === "und" ? x.teile.every(y => wahr(y, m)) : x.art === "oder" ? x.teile.some(y => wahr(y, m)) : x.art === "nicht" ? !wahr(x.x, m) : !!(m >> A.findIndex(a => kurz(a) === kurz(x)) & 1));
  c.lagen = Array.from({ length: 1 << A.length }, (_, m) => wahr(e.befehl.wo!, m));
  t.zeilen.forEach((_, i) => { const m = A.reduce((s, a, k) => s | (gilt(v, [i], a) ? 1 << k : 0), 0); nach.set(m, [...(nach.get(m) ?? []), i]); });
  const rand = .75, lage = (x: number, z: number) => { let m = 0; if (x > hof.b / 2 - 5 && z > hof.t / 2 - 3.4) return -1; /* dort steht die Zahl */ for (let k = 0; k < c.ringe.length; k++) { const d = Math.hypot(x - c.ringe[k].x, z - c.ringe[k].z) - r; if (Math.abs(d) < rand) return -1; if (d < 0) m |= 1 << k; } return !m && z < -hof.t / 2 + 2.7 ? -1 : m; };
  for (const [m, leute] of nach) {
    let punkte: [number, number][] = [];
    for (let s = 1.7; s > .3; s *= .9) {
      punkte = []; let j = 0; for (let z = -hof.t / 2 + .9; z < hof.t / 2 - .5; z += s * .9, j++) for (let x = -hof.b / 2 + .9 + (j % 2) * s / 2; x < hof.b / 2 - .8; x += s) if (lage(x, z) === m) punkte.push([x, z]);
      if (punkte.length >= leute.length) break;
    }
    // Von der Mitte der Fläche nach außen auffüllen; wer außerhalb aller Ringe steht, verteilt sich
    if (m) { const mx = punkte.reduce((a, p) => a + p[0], 0) / punkte.length, mz = punkte.reduce((a, p) => a + p[1], 0) / punkte.length; punkte.sort((a, b) => Math.hypot(a[0] - mx, a[1] - mz) - Math.hypot(b[0] - mx, b[1] - mz)); }
    else { const schritt = punkte.length / leute.length; punkte = leute.map((_, i) => punkte[Math.floor(i * schritt)]); }
    leute.forEach((i, k) => { const p = punkte[k % Math.max(1, punkte.length)] ?? [0, 0]; c.plaetze.push({ id: Number(t.zeilen[i][l.id]), x: p[0], z: p[1], drin: drin.has(i), stapel: 0, tore: [] }); });
  }
  A.forEach((a, k) => { const q = c.ringe[k], unten = A.length === 3 ? k === 2 : !quer && k === 1; c.schriften.push(unten && quer ? { text: kurz(a), x: q.x - r * .78, z: q.z + r * .92, gr: .95, farbe: "tinte", anker: "rechts", max: r * 1.4 } : { text: kurz(a), x: q.x, z: unten ? q.z + r + .95 : q.z - r - .35, gr: .95, farbe: "tinte", anker: "mitte", max: r * 1.15 }); });
  c.schriften.push({ text: String(drin.size), x: hof.b / 2 - .7, z: hof.t / 2 - .7, gr: 2.3, farbe: "akzent", anker: "rechts" });
  return c;
}

export function choreo(db: Datenbank, e: Ergebnis | null, hof: Hof, o: { leute?: Leute; ringe?: boolean } = {}): Choreo {
  const l = o.leute ?? GAESTE, t = db.tabellen.find(x => x.name === l.tabelle)!, n = t.zeilen.length, quer = hof.b > hof.t, id = (i: number) => Number(t.zeilen[i][l.id]);
  if (e && o.ringe && ringeMoeglich(e, l.tabelle)) return mitRingen(db, e, l, hof);
  const c = leer(), alle = t.zeilen.map((_, i) => i), stelle = (i: number, p: [number, number], drin: boolean, mehr: Partial<Platz> = {}) => c.plaetze.push({ id: id(i), x: p[0], z: p[1], drin, stapel: 0, tore: [], ...mehr });
  const ganz: Rechteck = { x: -hof.b / 2 + 1, z: -hof.t / 2 + 1.4, b: hof.b - 2, t: hof.t - 2.4 };
  const reihe = (e?.befehl.von ? [e.befehl.von, ...e.befehl.dazu.map(d => d.quelle)] : []).findIndex(q => q.tabelle === l.tabelle);

  // Noch keine Frage oder »alle«: Man steht herum
  if (!e || (reihe >= 0 && !e.gruppiert && !e.befehl.wo && !e.befehl.dazu.length && !e.befehl.ordnung.length && e.befehl.grenze === null)) {
    fuelle(ganz, n, 3, 2.1).forEach((p, i) => stelle(i, p, true)); return c;
  }

  // Nur Nummern: Die Zettel liegen vorn, die Leute warten hinten
  if (reihe < 0) {
    const h = hof.t * (quer ? .34 : .3), vorn: Rechteck = { x: -hof.b / 2 + 1.2, z: -hof.t / 2 + h + 2.2, b: hof.b - 2.4, t: hof.t - h - 4.4 };
    fuelle({ x: ganz.x, z: ganz.z, b: ganz.b, t: h - 1 }, n, 5).forEach((p, i) => stelle(i, p, false));
    const m = Math.min(e.zeilen.length, 400);
    if (e.gruppiert && e.befehl.gruppe.length && m <= 16) {
      e.zeilen.slice(0, m).forEach((z, i) => { const x = vorn.x + vorn.b * (i + .5) / m; c.saeulen.push({ x, z: vorn.z + vorn.t * .55, n: z.anzahl }); c.schriften.push({ text: String(z.werte[0] ?? "–"), x, z: vorn.z + vorn.t + (i % 2 && m > 5 ? 1.5 : .6), gr: quer ? .62 : .5, farbe: "tinte", anker: "mitte", max: vorn.b / m * (m > 5 ? 1.9 : .95) }, { text: String(z.anzahl), x, z: vorn.z + vorn.t * .55 + 1.7, gr: .8, farbe: "akzent", anker: "mitte" }); });
    } else {
      const s = Math.min(3.2, Math.sqrt(vorn.b * vorn.t / Math.max(1, m)) * .9), sp = klemm(Math.floor(vorn.b / s), 1, Math.max(1, m)), i = e.spalten.findIndex(x => /(^|\.)gast_id$/.test(x)), welche = i >= 0 ? i : 0;
      e.zeilen.slice(0, m).forEach((z, k) => { const j = Math.floor(k / sp), voll = Math.min(sp, m - j * sp); c.karten.push({ x: (k % sp - (voll - 1) / 2) * s, z: vorn.z + vorn.t / 2 + (j - (Math.ceil(m / sp) - 1) / 2) * Math.min(s * .8, 1.9), text: String(z.werte[welche] ?? "–") }); });
      c.schriften.push({ text: `${e.zeilen.length} ${e.zeilen.length === 1 ? "Zeile" : "Zeilen"}`, x: hof.b / 2 - .8, z: hof.t / 2 - .7, gr: 1.5, farbe: "akzent", anker: "rechts" });
    }
    return c;
  }

  // Schleusen: Wer kommt durch welches Tor?
  const v = verbinde(db, e.befehl), noch = (z: number[][]) => new Set(z.map(x => x[reihe])); let zuege = v.zuege, da = noch(zuege);
  type Tor = { namen: string[]; tuer: Map<number, number> }; const tore: Tor[] = [], zonen: number[][] = []; let vorher = alle;
  const tor = (namen: string[], tuer: Map<number, number>, durch: Set<number>) => { zonen.push(vorher.filter(i => !durch.has(i))); vorher = vorher.filter(i => durch.has(i)); tore.push({ namen, tuer }); };
  if (da.size < n) tor([`mit ${e.befehl.dazu.map(d => d.quelle.tabelle).join(" + ")}`], new Map(), da);
  for (const b of teile(e.befehl.wo, "und")) {
    const alt = teile(b, "oder"), tuer = new Map<number, number>(); zuege = zuege.filter(z => { const k = alt.findIndex(a => gilt(v, z, a)); if (k >= 0 && !tuer.has(z[reihe])) tuer.set(z[reihe], k); return k >= 0; });
    da = noch(zuege); tor(alt.map(kurz), tuer, da);
  }
  const amEnde = new Set(e.zeilen.flatMap(z => z.herkunft[l.tabelle] ?? []));
  if (amEnde.size < vorher.length) tor([e.befehl.haben ? kurz(e.befehl.haben) : `die ersten ${e.zeilen.length}`], new Map(), amEnde);
  const drin = vorher, stapel = new Map<number, number>(); if (e.befehl.dazu.length) for (const z of e.zeilen) for (const i of z.herkunft[l.tabelle]) stapel.set(i, (stapel.get(i) ?? 0) + z.anzahl);
  const jeEiner = e.gruppiert && e.befehl.gruppe.length > 0 && e.zeilen.every(z => z.herkunft[l.tabelle].length === 1), einmal = e.gruppiert && e.befehl.gruppe.length > 0 && !jeEiner && e.zeilen.reduce((s, z) => s + z.herkunft[l.tabelle].length, 0) === amEnde.size;
  const draussen = zonen.flat();

  // Aufstellen: der Reihe nach in einer Linie
  if (e.befehl.ordnung.length && (!e.gruppiert || jeEiner)) {
    const folge = [...new Set(e.zeilen.flatMap(z => z.herkunft[l.tabelle]))], platz = hof.b - 2.6, s = klemm(platz / Math.max(1, folge.length), quer ? 1.2 : 1.02, 1.9), jeReihe = Math.max(1, Math.floor(platz / s) + 1), reihen = Math.ceil(folge.length / jeReihe), dz = Math.min(3, (hof.t * .62) / reihen);
    const unten = hof.t / 2 - 2.6, zahl = new Map(e.zeilen.map(z => [z.herkunft[l.tabelle][0], z.rang[0]]));
    folge.forEach((i, k) => {
      const j = Math.floor(k / jeReihe), voll = Math.min(jeReihe, folge.length - j * jeReihe), x = (k % jeReihe - (voll - 1) / 2) * s, z = unten - (reihen - 1 - j) * dz; stelle(i, [x, z], true, { stapel: stapel.get(i) ?? 0 });
      if (folge.length <= (quer ? 16 : 9) || k === 0 || k === folge.length - 1 || (reihen > 1 && (k % jeReihe === 0 || k % jeReihe === jeReihe - 1))) c.schriften.push({ text: String(zahl.get(i) ?? ""), x, z: z + 1.35, gr: .72, farbe: "akzent", anker: "mitte" });
    });
    for (let j = 0; j < reihen; j++) c.linien.push({ x1: -hof.b / 2 + 1, z1: unten - j * dz + .5, x2: hof.b / 2 - 1, z2: unten - j * dz + .5, art: "mass" });
    if (draussen.length) { const h = hof.t - 2.6 - reihen * dz - 2.2; fuelle({ x: ganz.x, z: ganz.z, b: ganz.b, t: Math.max(1.6, h) }, draussen.length, 8).forEach((p, k) => stelle(draussen[k], p, false)); }
    return c;
  }
  // Balken aus Menschen
  if (einmal || (e.gruppiert && e.befehl.gruppe.length && e.zeilen.length <= 16 && !jeEiner)) {
    const g = e.zeilen, m = g.length, b = (hof.b - 2) / m, grund = hof.t / 2 - 2.3, hoch = hof.t - (draussen.length ? 6.5 : 4.4), most = Math.max(...g.map(z => (einmal ? z.herkunft[l.tabelle].length : z.anzahl)));
    const breit = einmal ? klemm(Math.ceil(most / (hoch / .95)), 1, Math.max(1, Math.floor(b / .8))) : 1, dz = einmal ? Math.min(1.15, hoch / Math.ceil(most / breit)) : 0;
    g.forEach((z, k) => {
      const x = -hof.b / 2 + 1 + b * (k + .5), wer = z.herkunft[l.tabelle];
      if (einmal) wer.forEach((i, q) => stelle(i, [x + (q % breit - (breit - 1) / 2) * .82, grund - Math.floor(q / breit) * dz - .3], true)); else c.saeulen.push({ x, z: grund - 1, n: z.anzahl });
      c.schriften.push({ text: String(z.werte[0] ?? "–"), x, z: hof.t / 2 - .55, gr: m > 10 ? .6 : .85, farbe: "tinte", anker: "mitte", max: b * .95 }, { text: String(z.anzahl), x, z: einmal ? grund - Math.ceil(wer.length / breit) * dz - .75 : grund - 2.6, gr: .95, farbe: "akzent", anker: "mitte" });
    });
    c.linien.push({ x1: -hof.b / 2 + 1, z1: grund + .55, x2: hof.b / 2 - 1, z2: grund + .55, art: "mass" });
    const rest = einmal ? draussen : alle; if (rest.length) fuelle({ x: ganz.x, z: ganz.z, b: ganz.b, t: 2.4 }, rest.length, 9).forEach((p, k) => stelle(rest[k], p, !einmal && amEnde.has(rest[k])));
    return c;
  }

  // Zonen: längs in Laufrichtung (quer: nach rechts, hochkant: zur Kamera hin)
  const lang = quer ? hof.b : hof.t, kreuz = quer ? hof.t : hof.b, alleZonen = [...zonen, drin], kopf = quer ? 0 : 2.1, gewicht = alleZonen.map((z, i) => (quer ? 1.25 : 1) + 2.6 * Math.sqrt(z.length / n) + (i === alleZonen.length - 1 ? .5 : 0));
  const summe = gewicht.reduce((a, b) => a + b, 0), breiten = gewicht.map(g => g / summe * lang), xy = (u: number, w: number): [number, number] => (quer ? [u, w] : [w, u]);
  let u = -lang / 2; const grenzen: number[] = [], bleibt = n; let zahl = bleibt;
  alleZonen.forEach((leute, k) => {
    const w = breiten[k], letzte = k === alleZonen.length - 1, r = quer ? { x: u + .75, z: -hof.t / 2 + 3.4, b: w - 1.5, t: hof.t - 6.6 } : { x: -hof.b / 2 + .9, z: u + kopf + .5, b: hof.b - 1.8, t: Math.max(.5, w - kopf - 1.2) };
    if (letzte && tore.length) c.feld = quer ? { x: u + .25, z: -hof.t / 2 + .4, b: w - .6, t: hof.t - .8 } : { x: -hof.b / 2 + .4, z: u + .25, b: hof.b - .8, t: w - .6 };
    fuelle(r, leute.length, k + 11).forEach((p, j) => {
      const i = leute[j], wege = tore.slice(0, k).map((t, q): [number, number] => { const m = t.namen.length, d = t.tuer.get(i) ?? 0; return xy(grenzen[q], tuerMitte(d, m, kreuz) + ((i * 37 % 11) / 11 - .5) * .9); });
      stelle(i, p, letzte, { tore: wege, stapel: letzte ? stapel.get(i) ?? 0 : 0 });
    });
    // Wie viele bis hierher gekommen sind
    c.schriften.push(quer ? { text: String(zahl), x: u + w / 2, z: -hof.t / 2 + 2.5, gr: Math.min(2, w * .5), farbe: letzte ? "akzent" : "blass", anker: "mitte" } : { text: String(zahl), x: hof.b / 2 - .9, z: u + 1.95, gr: 1.5, farbe: letzte ? "akzent" : "blass", anker: "rechts" });
    if (k) {
      const namen = tore[k - 1].namen, text = namen.join(" oder ");
      c.schriften.push(quer ? { text, x: u + w / 2, z: hof.t / 2 - (k % 2 && tore.length > 3 ? 1.75 : .8), gr: .82, farbe: "tinte", anker: "mitte", max: Math.max(w, 4) * (tore.length > 3 ? 1.5 : 1.1) } : { text, x: -hof.b / 2 + .9, z: u + 1.7, gr: 1, farbe: "tinte", anker: "links", max: hof.b - 5 });
    }
    zahl -= leute.length; u += w; if (!letzte) grenzen.push(u);
  });
  tore.forEach((t, k) => {
    const m = t.namen.length, halb = .95, kanten: number[] = [-kreuz / 2 + .4]; for (let d = 0; d < m; d++) { const y = tuerMitte(d, m, kreuz); kanten.push(y - halb, y + halb); } kanten.push(kreuz / 2 - .4);
    for (let i = 0; i < kanten.length; i += 2) if (kanten[i + 1] - kanten[i] > .1) { const [x1, z1] = xy(grenzen[k], kanten[i]), [x2, z2] = xy(grenzen[k], kanten[i + 1]); c.linien.push({ x1, z1, x2, z2, art: "tor" }); }
  });
  return c;
}
const tuerMitte = (d: number, m: number, kreuz: number) => ((d + .5) / m - .5) * kreuz * .56;

/** Gleiche Datensätze als Grüppchen: für »Anonym?« */
export function haeufchen(gruppen: { nummern: number[] }[], hof: Hof, klein: number): Choreo {
  const c = leer();
  // Wenige Gruppen: runde Trauben mit der Zahl darunter, zeilenweise so groß wie möglich
  if (gruppen.length <= 40) {
    type Traube = { g: { nummern: number[] }; r: number; x: number }; const B = hof.b - 1.4, H = hof.t - 1.6, folge = [...gruppen].sort((a, b) => b.nummern.length - a.nummern.length);
    for (let s = 1.5; s > .3; s *= .95) {
      const zeilen: { t: Traube[]; r: number }[] = []; let x = 0;
      for (const g of folge) { const r = s * .56 * Math.sqrt(g.nummern.length) + .3; if (!zeilen.length || x + 2 * r + .5 > B) { zeilen.push({ t: [], r }); x = 0; } zeilen[zeilen.length - 1].t.push({ g, r, x: x + r }); x += 2 * r + .5; }
      const hoch = zeilen.reduce((a, z) => a + 2 * z.r + 1, 0); if (hoch > H && s > .32) continue;
      const luft = Math.max(0, H - hoch) / (zeilen.length + 1); let z = -hof.t / 2 + .9 + luft;
      for (const zeile of zeilen) {
        const l = zeile.t[zeile.t.length - 1], weit = Math.min(1.6, (B - l.x - l.r) / zeile.t.length), breit = l.x + l.r + weit * (zeile.t.length - 1);
        zeile.t.forEach((t, k) => {
          const mx = t.x + k * weit - breit / 2, mz = z + zeile.r, wenig = t.g.nummern.length < klein;
          t.g.nummern.forEach((id, i) => { const w = i * 2.39996 + t.r, d = s * .56 * Math.sqrt(i + .3); c.plaetze.push({ id, x: mx + Math.cos(w) * d, z: mz + Math.sin(w) * d, drin: wenig, stapel: 0, tore: [] }); });
          c.schriften.push({ text: String(t.g.nummern.length), x: mx, z: mz + t.r + .95, gr: .85, farbe: wenig ? "akzent" : "tinte", anker: "mitte" });
        });
        z += 2 * zeile.r + 1 + luft;
      }
      return c;
    }
  }
  const N = gruppen.reduce((a, g) => a + g.nummern.length, 0), m = gruppen.length, luft = m > 60 ? 0 : .7;
  // Jede Gruppe bekommt Fläche nach ihrer Größe, zeilenweise gelegt
  const F = (hof.b - 1.6) * (hof.t - 2.2), je = Math.min(1.5, F / (N + m * luft * 1.6)), H = hof.t - 2.2; let reihen: typeof gruppen[] = [], hoch = 2;
  const breite = (g: { nummern: number[] }) => (g.nummern.length + luft) * je / hoch + (m > 60 ? 0 : .5);
  for (hoch = 1; hoch < 9; hoch += .25) { reihen = [[]]; let x = 0; for (const g of gruppen) { const b = breite(g); if (x + b > hof.b - 1.6 && reihen[reihen.length - 1].length) { reihen.push([]); x = 0; } reihen[reihen.length - 1].push(g); x += b; } if (reihen.length * (hoch + .3) <= H + .5 && reihen.length <= Math.max(1, Math.floor(H / hoch))) break; }
  reihen.forEach((r, j) => {
    const B = r.reduce((a, g) => a + breite(g), 0); let x = -Math.min(B, hof.b - 1.6) / 2; const eng = Math.min(1, (hof.b - 1.6) / B), dz = H / reihen.length, z = -hof.t / 2 + 1.4 + dz * j;
    for (const g of r) {
      const b = breite(g) * eng, k = g.nummern.length < klein; fuelle({ x: x + .15, z: z + .1, b: Math.max(.2, b - .5), t: Math.max(.3, Math.min(dz, hoch) - .5) }, g.nummern.length, j + 3, 1.1).forEach((p, i) => c.plaetze.push({ id: g.nummern[i], x: p[0], z: p[1], drin: k, stapel: 0, tore: [] }));
      x += b;
    }
  });
  return c;
}
