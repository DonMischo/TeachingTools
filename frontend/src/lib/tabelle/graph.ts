/**
 * Wer liest aus wem: Rechenreihenfolge, Kreise und die Wellen, in denen sich
 * eine Änderung durch das Blatt ausbreitet. Alles ohne Rekursion (lange Ketten).
 */
import { leseBezug, rechteck, type Adresse } from "./adresse";
import { istFormel, verweise } from "./formel";
import type { Blatt, Werte } from "./rechnen";

/** Formelzelle → Zellen, aus denen sie liest (Bereiche ausgerollt). */
export type Graph = Readonly<Record<Adresse, readonly Adresse[]>>;

/** Zeile, dann Spalte. */
function ordne(a: Adresse, b: Adresse): number {
  const x = leseBezug(a)!;
  const y = leseBezug(b)!;
  return x.zeile - y.zeile || x.spalte - y.spalte;
}

export function graph(blatt: Blatt): Graph {
  const g: Record<Adresse, Adresse[]> = {};
  for (const [a, inhalt] of Object.entries(blatt)) {
    if (!istFormel(inhalt)) continue;
    g[a] = [...new Set(verweise(inhalt).flatMap((v) => rechteck(v.von, v.bis)))];
  }
  return g;
}

/** Zelle → Formelzellen, die aus ihr lesen. */
function leser(g: Graph): Map<Adresse, Adresse[]> {
  const m = new Map<Adresse, Adresse[]>();
  for (const [a, quellen] of Object.entries(g)) {
    for (const q of quellen) {
      const liste = m.get(q);
      if (liste) liste.push(a);
      else m.set(q, [a]);
    }
  }
  return m;
}

export function reihenfolge(g: Graph): Adresse[] {
  const nutzer = leser(g);
  const offen = new Map(Object.entries(g).map(([a, quellen]) => [a, quellen.filter((q) => q in g).length]));
  const fertig = [...offen.keys()].filter((a) => offen.get(a) === 0);
  // fertig wächst beim Durchlaufen weiter.
  for (let i = 0; i < fertig.length; i++) {
    for (const n of nutzer.get(fertig[i]) ?? []) {
      offen.set(n, offen.get(n)! - 1);
      if (offen.get(n) === 0) fertig.push(n);
    }
  }
  return fertig;
}

/** Stark zusammenhängende Gruppen (Tarjan mit eigenem Stapel). */
function gruppen(g: Graph): Adresse[][] {
  const nummer = new Map<Adresse, number>();
  const tief = new Map<Adresse, number>();
  const stapel: Adresse[] = [];
  const imStapel = new Set<Adresse>();
  const ergebnis: Adresse[][] = [];
  const weg: { a: Adresse; i: number }[] = [];
  const betrete = (a: Adresse) => {
    nummer.set(a, nummer.size);
    tief.set(a, nummer.get(a)!);
    stapel.push(a);
    imStapel.add(a);
    weg.push({ a, i: 0 });
  };
  const senke = (a: Adresse, wert: number) => tief.set(a, Math.min(tief.get(a)!, wert));

  for (const start of Object.keys(g)) {
    if (nummer.has(start)) continue;
    betrete(start);
    while (weg.length) {
      const hier = weg[weg.length - 1];
      const n = g[hier.a][hier.i++];
      if (n !== undefined) {
        if (!(n in g)) continue;
        if (!nummer.has(n)) betrete(n);
        else if (imStapel.has(n)) senke(hier.a, nummer.get(n)!);
        continue;
      }
      weg.pop();
      if (weg.length) senke(weg[weg.length - 1].a, tief.get(hier.a)!);
      if (tief.get(hier.a) !== nummer.get(hier.a)) continue;
      const gruppe = stapel.splice(stapel.lastIndexOf(hier.a));
      for (const a of gruppe) imStapel.delete(a);
      ergebnis.push(gruppe);
    }
  }
  return ergebnis;
}

export function kreise(g: Graph): Adresse[][] {
  return gruppen(g)
    .filter((gruppe) => gruppe.length > 1 || g[gruppe[0]].includes(gruppe[0]))
    .map((gruppe) => {
      const rest = new Set(gruppe.sort(ordne));
      const folge: Adresse[] = [];
      let a: Adresse = gruppe[0];
      while (rest.delete(a)) {
        folge.push(a);
        const weiter = g[a].filter((q) => rest.has(q)).sort(ordne)[0];
        a = weiter ?? rest.values().next().value ?? a;
      }
      return folge;
    })
    .sort((a, b) => ordne(a[0], b[0]));
}

/** Die Neuberechnung nach einer Änderung, Stufe für Stufe. */
export type Welle = { stufen: Adresse[][]; kreis: Adresse[] };

export function wellen(blatt: Blatt, geaendert: readonly Adresse[]): Welle {
  const g = graph(blatt);
  const nutzer = leser(g);
  const betroffen = new Set(geaendert);
  // Ein Set nimmt auch auf, was erst beim Durchlaufen dazukommt.
  for (const a of betroffen) for (const n of nutzer.get(a) ?? []) betroffen.add(n);

  const rechenbar = reihenfolge(g);
  const imKreis = new Set(Object.keys(g));
  for (const a of rechenbar) imKreis.delete(a);

  const stufe = new Map<Adresse, number>();
  for (const a of betroffen) if (!(a in g)) stufe.set(a, 0);
  for (const a of rechenbar) {
    if (!betroffen.has(a)) continue;
    stufe.set(a, g[a].reduce((s, q) => Math.max(s, (stufe.get(q) ?? -1) + 1), 0));
  }

  const stufen: Adresse[][] = [];
  for (const [a, s] of stufe) (stufen[s] ??= []).push(a);
  for (const s of stufen) s.sort(ordne);
  return { stufen, kreis: [...betroffen].filter((a) => imKreis.has(a)).sort(ordne) };
}

export function zwischenstand(alt: Werte, neu: Werte, welle: Welle, stufe: number): Werte {
  if (stufe >= welle.stufen.length - 1) return { ...neu };
  const stand = { ...alt };
  for (const a of [...welle.stufen.slice(0, stufe + 1).flat(), ...welle.kreis]) {
    if (a in neu) stand[a] = neu[a];
    else delete stand[a];
  }
  return stand;
}
