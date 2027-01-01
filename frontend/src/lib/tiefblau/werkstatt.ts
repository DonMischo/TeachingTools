/**
 * Die Werkstatt: aus Rohstoffen werden Bauteile, aus Bauteilen Geräte und Räume.
 *
 * Alles steht in einer Arbeitsliste. Was oben steht, bekommt zuerst Teile und
 * Leute. Wer nichts zu tun hat, birgt Rohstoffe, deshalb führt kein Mangel in
 * eine Sackgasse. Wer arbeitet, atmet mehr und wärmt mehr (siehe schritt.ts).
 */
import { anteil, celsius, STUNDE, stundeVon } from "./basis";
import { erforscht, WERKZEUG } from "./forschung";
import { GERAETE } from "./geraete";
import type { Bank, Bau, Projekt, Raum, RaumId, Rohstoff, Teil, Teile, Zustand } from "./typen";

export const ROHSTOFFE: Record<Rohstoff, { name: string; icon: string; /** kg je Arbeitsstunde am Greifarm */ jeStunde: number; /** kg: Mehr wird nicht geborgen. */ voll: number; woher: string }> = {
  metall: { name: "Metall", icon: "⛓️", jeStunde: 1.5, voll: 80, woher: "aus einem alten Wrack" },
  kupfer: { name: "Kupfer", icon: "🟠", jeStunde: 0.7, voll: 30, woher: "aus Kabeln im Wrack" },
  sand: { name: "Sand", icon: "⏳", jeStunde: 2, voll: 50, woher: "vom Meeresboden" },
};
export const ROH = Object.keys(ROHSTOFFE) as Rohstoff[];

export interface TeilTyp { name: string; mehrzahl: string; roh: Partial<Record<Rohstoff, number>>; /** Arbeitsstunden einer Person */ stunden: number; /** W an der Werkbank */ leistung: number; wie: string }
export const TEILE: Record<Teil, TeilTyp> = {
  platte: { name: "Metallplatte", mehrzahl: "Metallplatten", roh: { metall: 4 }, stunden: 4, leistung: 150, wie: "Metall wird gewalzt, geschnitten und gebohrt." },
  rohr: { name: "Kupferrohr", mehrzahl: "Kupferrohre", roh: { kupfer: 2 }, stunden: 4, leistung: 150, wie: "Kupfer leitet Wärme besonders gut und lässt sich leicht biegen." },
  glas: { name: "Glasrohr", mehrzahl: "Glasrohre", roh: { sand: 4 }, stunden: 5, leistung: 400, wie: "Sand wird geschmolzen. Das braucht viel Strom, und die Hitze bleibt in der Station." },
  motor: { name: "Motor", mehrzahl: "Motoren", roh: { metall: 2, kupfer: 1 }, stunden: 6, leistung: 120, wie: "Strom macht eine Kupferspule zum Magneten, und der dreht die Welle. Dreht man selbst, wird daraus ein Generator." },
  platine: { name: "Platine", mehrzahl: "Platinen", roh: { kupfer: 0.5, sand: 0.5 }, stunden: 6, leistung: 80, wie: "Leiterbahnen aus Kupfer verbinden Bauteile aus Silizium. Silizium steckt im Sand." },
};
export const TEIL = Object.keys(TEILE) as Teil[];

/** Ein Raum aus Fertigwänden: Teile und Arbeitsstunden. */
export const RAUM_TEILE: Teile = { platte: 5, glas: 1, rohr: 1 };
export const RAUM_STUNDEN = 14;
export const BETTEN = 4;
/** So viele Leute passen an eine Werkbank, eine Baustelle, den Greifarm. */
export const HAENDE = 2;
/** Wer arbeitet, atmet und wärmt so viel mehr als im Tagesmittel (Annahme für mittelschwere Arbeit). */
export const ARBEIT_ATEM = 1.4;
export const LERNEN_JE_PROZENT = 12;
export const LERNEN_HOECHSTENS = 0.5;

export const leererBau = (): Bau => ({
  roh: { metall: 0, kupfer: 0, sand: 0 }, geborgen: { metall: 0, kupfer: 0, sand: 0 }, teile: {}, projekte: [], baenke: {}, vormittags: false,
  etappe: 0, seit: [], hilfen: [], pauseBis: 0, forschung: { thema: null, stunden: {}, fertig: [] }, regeln: [], bremse: null,
});

export const teileVon = (p: Projekt): Teile => (p.art === "geraet" ? GERAETE[p.geraet].teile : p.art === "raum" ? RAUM_TEILE : {});
export const stundenVon = (p: Projekt) => (p.art === "geraet" ? GERAETE[p.geraet].stunden : p.art === "raum" ? RAUM_STUNDEN : 0);
export const eintraege = <K extends string>(m: Partial<Record<K, number>>) => (Object.entries(m) as [K, number][]).filter(([, n]) => n > 0);
export const komplett = (p: Projekt) => eintraege(teileVon(p)).every(([t, n]) => (p.teile[t] ?? 0) >= n);
export const betten = (z: Zustand) => BETTEN * z.raeume.filter(r => r.art === "schlaf").length;

/** Rohstoffe, die in einer Menge Teile stecken, kg. */
export function rohIn(teile: Teile): Record<Rohstoff, number> {
  const m = { metall: 0, kupfer: 0, sand: 0 };
  for (const [t, n] of eintraege(teile)) for (const [r, kg] of eintraege(TEILE[t].roh)) m[r] += n * kg;
  return m;
}

/** Arbeitszeit ist nachmittags, auf Wunsch auch vormittags statt Unterricht. Nach einer Hilfe vom Festland ruht alles bis zum nächsten Morgen. */
export function arbeitszeit(z: Zustand, t = z.t): boolean {
  const h = stundeVon(t);
  return !!z.bau && t >= z.bau.pauseBis && ((h >= 13 && h < 21) || (z.bau.vormittags && h >= 7 && h < 13));
}

/** Was als Nächstes an die Werkbank kommt: das erste fehlende Teil von oben in der Liste. */
function naechstes(b: Bau): { teil: Teil; vorrat?: string } | { fehlt: Rohstoff } | null {
  const arbeit: Teile = {};
  for (const x of Object.values(b.baenke)) if (x) arbeit[x.teil] = (arbeit[x.teil] ?? 0) + 1;
  for (const p of b.projekte) {
    let mangel: Rohstoff | null = null;
    if (p.art === "vorrat") {
      const knapp = eintraege(TEILE[p.teil].roh).find(([r, kg]) => b.roh[r] < kg);
      return knapp ? { fehlt: knapp[0] } : { teil: p.teil, vorrat: p.id };
    }
    for (const [t, n] of eintraege(teileVon(p))) {
      const offen = n - (p.teile[t] ?? 0), schon = Math.min(offen, arbeit[t] ?? 0);
      arbeit[t] = (arbeit[t] ?? 0) - schon;
      if (offen - schon <= 0) continue;
      const knapp = eintraege(TEILE[t].roh).find(([r, kg]) => b.roh[r] < kg);
      if (!knapp) return { teil: t };
      mangel ??= knapp[0];
    }
    // Fehlt dem obersten Vorhaben ein Rohstoff, wird erst der geborgen: Sonst verbraucht das nächste ihn gleich wieder.
    if (mangel) return { fehlt: mangel };
  }
  return null;
}

/** Was der Greifarm holt: zuerst das Fehlende, sonst das Knappste. */
export function bergungsziel(b: Bau): Rohstoff | null {
  const n = naechstes(b);
  if (n && "fehlt" in n) return n.fehlt;
  const r = [...ROH].sort((x, y) => b.roh[x] / ROHSTOFFE[x].voll - b.roh[y] / ROHSTOFFE[y].voll)[0];
  return b.roh[r] < ROHSTOFFE[r].voll ? r : null;
}
export const fehlenderRohstoff = (b: Bau): Rohstoff | null => { const n = naechstes(b); return n && "fehlt" in n ? n.fehlt : null; };

export type Arbeit = { was: "bau"; projekt: string } | { was: "bank"; bank: string } | { was: "bergen" };
export interface Einsatz { raum: RaumId; arbeit: Arbeit | null }

/** Von wo aus an einem neuen Raum gebaut wird. */
function nebenan(z: Zustand, p: { spalte: number; zeile: number }): RaumId {
  return (z.raeume.find(r => Math.abs(r.spalte - p.spalte) + Math.abs(r.zeile - p.zeile) === 1) ?? z.raeume[0]).id;
}

/** Wer wo ist und was tut. Reihum: Baustelle, Werkbänke, dann die zweiten Hände, zuletzt der Greifarm. */
export function einsatz(z: Zustand, sonst: (nr: number) => RaumId): Einsatz[] {
  if (!z.bau || !arbeitszeit(z)) return z.crew.map((_, i) => ({ raum: sonst(i), arbeit: null }));
  const b = z.bau, bauten: Einsatz[] = [], baenke: Einsatz[] = [];
  for (const p of b.projekte) if (p.art !== "vorrat" && komplett(p)) bauten.push({ raum: p.art === "geraet" ? p.raum : nebenan(z, p), arbeit: { was: "bau", projekt: p.id } });
  for (const g of z.geraete) if (g.art === "werkbank" && g.an && !g.defekt && b.baenke[g.id]) baenke.push({ raum: g.raum, arbeit: { was: "bank", bank: g.id } });
  const plaetze: Einsatz[] = [];
  for (let i = 0; i < HAENDE; i++) plaetze.push(...bauten.slice(0, 1), ...baenke);
  for (const x of bauten.slice(1)) plaetze.push(x, x);
  if (bergungsziel(b)) {
    const raum = (z.raeume.find(r => r.art === "technik") ?? z.raeume[0]).id;
    for (let i = 0; i < HAENDE; i++) plaetze.push({ raum, arbeit: { was: "bergen" } });
  }
  return z.crew.map((_, i) => plaetze[i] ?? { raum: sonst(i), arbeit: null });
}

export const lernbonus = (z: Zustand) => Math.min(LERNEN_HOECHSTENS, Math.floor(z.lernstunden / LERNEN_JE_PROZENT) / 100);
/** Verbrauchte Luft und Hitze machen langsam. */
export function luftbremse(r: Raum): number {
  const c = anteil(r, "CO2"), o = anteil(r, "O2"), t = celsius(r.temperatur);
  return (c > 0.02 ? 0.5 : c > 0.01 ? 0.75 : 1) * (o < 0.16 ? 0.5 : o < 0.18 ? 0.8 : 1) * (t > 32 ? 0.5 : t > 28 || t < 16 ? 0.75 : 1);
}
/** Geschaffte Arbeitsstunden je Stunde und Person. */
export const arbeitstempo = (z: Zustand, r: Raum) => (1 + lernbonus(z)) * luftbremse(r) * (erforscht(z, "werkzeug") ? WERKZEUG : 1) * (z.bau?.bremse && z.t < z.bau.bremse.bis ? z.bau.bremse.faktor : 1);

/** Fertige Teile wandern von oben nach unten in die Vorhaben. */
function verteile(b: Bau) {
  for (const p of b.projekte) for (const [t, n] of eintraege(teileVon(p))) {
    const x = Math.min(n - (p.teile[t] ?? 0), b.teile[t] ?? 0);
    if (x > 0) { p.teile[t] = (p.teile[t] ?? 0) + x; b.teile[t]! -= x; }
  }
}
export function zurueckInsLager(b: Bau, teile: Teile) {
  for (const [t, n] of eintraege(teile)) b.teile[t] = (b.teile[t] ?? 0) + n;
}

/** Nach oben in der Liste. Nicht begonnene Vorhaben geben ihre Teile zurück, damit das oberste sie nehmen kann. */
export function vorziehen(b: Bau, id: string): string | null {
  const p = b.projekte.find(x => x.id === id);
  if (!p) return "Dieses Vorhaben gibt es nicht mehr.";
  b.projekte = [p, ...b.projekte.filter(x => x !== p)];
  for (const x of b.projekte) if (!x.getan) { zurueckInsLager(b, x.teile); x.teile = {}; }
  verteile(b);
  return null;
}

/** Ein Takt Arbeit. Gibt zurück, was fertig wurde; aufgestellt wird es in lauf.ts. */
export function arbeite(z: Zustand, dt: number, wo: Einsatz[]): Projekt[] {
  const b = z.bau!;
  const ziel = bergungsziel(b);
  for (const e of wo) {
    if (!e.arbeit) continue;
    const h = dt / STUNDE * arbeitstempo(z, z.raeume.find(r => r.id === e.raum)!), a = e.arbeit;
    if (a.was === "bau") { const p = b.projekte.find(x => x.id === a.projekt); if (p) p.getan += h; }
    else if (a.was === "bank") { const g = z.geraete.find(x => x.id === a.bank), bank: Bank | null | undefined = b.baenke[a.bank]; if (bank && g?.laeuft) bank.getan += h; }
    else if (ziel) { b.roh[ziel] += h * ROHSTOFFE[ziel].jeStunde; b.geborgen[ziel] += h * ROHSTOFFE[ziel].jeStunde; }
  }
  for (const [id, x] of Object.entries(b.baenke)) if (x && x.getan >= TEILE[x.teil].stunden) {
    b.teile[x.teil] = (b.teile[x.teil] ?? 0) + 1;
    b.baenke[id] = null;
  }
  verteile(b);
  for (const g of z.geraete) {
    if (g.art !== "werkbank" || b.baenke[g.id] || !g.an || g.defekt) continue;
    const n = naechstes(b);
    if (!n || !("teil" in n)) break;
    for (const [r, kg] of eintraege(TEILE[n.teil].roh)) b.roh[r] -= kg;
    b.baenke[g.id] = { teil: n.teil, getan: 0 };
    // Ein Teil auf Vorrat ist kein Vorhaben mehr, sobald es auf der Werkbank liegt.
    if (n.vorrat) b.projekte = b.projekte.filter(p => p.id !== n.vorrat);
  }
  const fertig = b.projekte.filter(p => p.art !== "vorrat" && komplett(p) && p.getan >= stundenVon(p));
  b.projekte = b.projekte.filter(p => !fertig.includes(p));
  return fertig;
}

/** Alles Material der Station in kg: Lager, Teile, Werkbänke, Vorhaben, Geräte. Räume zählen über `angebaut`. */
export function materialbuch(z: Zustand, angebaut: number): Record<Rohstoff, number> {
  const b = z.bau!, m = { ...b.roh };
  const dazu = (t: Teile, n = 1) => { const r = rohIn(t); for (const k of ROH) m[k] += n * r[k]; };
  dazu(b.teile);
  for (const x of Object.values(b.baenke)) if (x) dazu({ [x.teil]: 1 });
  for (const p of b.projekte) dazu(p.teile);
  for (const g of z.geraete) dazu(GERAETE[g.art].teile);
  dazu(RAUM_TEILE, angebaut);
  return m;
}
