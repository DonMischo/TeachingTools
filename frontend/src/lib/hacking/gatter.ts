/**
 * Logikgatter (Vorbild: nandgame und Turing Complete): aus NAND schrittweise NICHT, UND, ODER, XOR,
 * dann Halbaddierer, Mehrheit und Volladdierer bauen. Eine Schaltung ist eine Liste von Gattern;
 * jedes darf nur Eingänge oder frühere Gatter benutzen (also nie im Kreis).
 */
export type Typ = "NAND" | "NICHT" | "UND" | "ODER" | "XOR";
export type Signal = string; // "A" | "B" | "C" | "g0" | "g1" …
export type Gatter = { typ: Typ; a: Signal; b: Signal };
export type Schaltung = { gatter: Gatter[]; ausgaenge: Signal[] };

export const MAX_GATTER = 7;
export const EINSTELLIG: Typ[] = ["NICHT"];

export const RECHNE: Record<Typ, (a: boolean, b: boolean) => boolean> = {
  NAND: (a, b) => !(a && b), NICHT: a => !a, UND: (a, b) => a && b, ODER: (a, b) => a || b, XOR: (a, b) => a !== b,
};

export const SYMBOL: Record<Typ, string> = { NAND: "⊼", NICHT: "¬", UND: "∧", ODER: "∨", XOR: "⊕" };

export type Aufgabe = {
  id: string; titel: string; text: string; tipp: string;
  eingaenge: string[]; ausgaenge: { name: string; f: (x: Record<string, boolean>) => boolean }[];
  erlaubt: Typ[]; minimal: number;
};

const AB = ["A", "B"];
export const AUFGABEN: Aufgabe[] = [
  { id: "nicht", titel: "NICHT", text: "Baue ein NICHT: Q ist 1, wenn A 0 ist, und umgekehrt.", tipp: "Was passiert, wenn du A an beide Eingänge eines NAND legst?",
    eingaenge: ["A"], ausgaenge: [{ name: "Q", f: x => !x.A }], erlaubt: ["NAND"], minimal: 1 },
  { id: "und", titel: "UND", text: "Baue ein UND: Q ist nur 1, wenn A und B beide 1 sind.", tipp: "NAND ist »nicht UND«. Was ergibt NICHT von NICHT-UND?",
    eingaenge: AB, ausgaenge: [{ name: "Q", f: x => x.A && x.B }], erlaubt: ["NAND", "NICHT"], minimal: 2 },
  { id: "oder", titel: "ODER", text: "Baue ein ODER: Q ist 1, wenn mindestens einer der Eingänge 1 ist.", tipp: "Kehre beide Eingänge um und schicke sie in ein NAND.",
    eingaenge: AB, ausgaenge: [{ name: "Q", f: x => x.A || x.B }], erlaubt: ["NAND", "NICHT", "UND"], minimal: 3 },
  { id: "xor", titel: "XOR", text: "Baue ein XOR (entweder – oder): Q ist 1, wenn genau ein Eingang 1 ist.", tipp: "»Mindestens einer« UND »nicht beide«.",
    eingaenge: AB, ausgaenge: [{ name: "Q", f: x => x.A !== x.B }], erlaubt: ["NAND", "NICHT", "UND", "ODER"], minimal: 3 },
  { id: "halb", titel: "Halbaddierer", text: "Rechne A + B als Binärzahl: S ist die Einerstelle, C der Übertrag (1 + 1 = 10).", tipp: "Die Einerstelle ist ein XOR, der Übertrag ein UND.",
    eingaenge: AB, ausgaenge: [{ name: "S", f: x => x.A !== x.B }, { name: "C", f: x => x.A && x.B }], erlaubt: ["NAND", "NICHT", "UND", "ODER", "XOR"], minimal: 2 },
  { id: "mehrheit", titel: "Mehrheit", text: "Drei Wächter stimmen ab: Q ist 1, wenn mindestens zwei von A, B, C 1 sind.", tipp: "(A UND B) ODER (C UND (A ODER B)).",
    eingaenge: ["A", "B", "C"], ausgaenge: [{ name: "Q", f: x => Number(x.A) + Number(x.B) + Number(x.C) >= 2 }], erlaubt: ["NAND", "NICHT", "UND", "ODER", "XOR"], minimal: 4 },
  { id: "voll", titel: "Volladdierer", text: "Addiere A + B + Ü (Übertrag von der Stelle davor): S ist die Einerstelle, C der neue Übertrag. So rechnet die ALU.", tipp: "Zwei Halbaddierer hintereinander, die beiden Überträge mit ODER verbinden.",
    eingaenge: ["A", "B", "Ü"], ausgaenge: [
      { name: "S", f: x => (Number(x.A) + Number(x.B) + Number(x["Ü"])) % 2 === 1 },
      { name: "C", f: x => Number(x.A) + Number(x.B) + Number(x["Ü"]) >= 2 }],
    erlaubt: ["NAND", "NICHT", "UND", "ODER", "XOR"], minimal: 5 },
];

/** Alle Belegungen der Eingänge, von 0…0 bis 1…1. */
export function belegungen(eingaenge: string[]): Record<string, boolean>[] {
  const n = eingaenge.length;
  return Array.from({ length: 2 ** n }, (_, z) => Object.fromEntries(eingaenge.map((e, i) => [e, ((z >> (n - 1 - i)) & 1) === 1])));
}

/** Rechnet alle Gatter aus; ein unbekanntes oder späteres Signal gilt als Fehler (null). */
export function werte(s: Schaltung, ein: Record<string, boolean>): Record<string, boolean> | null {
  const w: Record<string, boolean> = { ...ein };
  for (let i = 0; i < s.gatter.length; i++) {
    const g = s.gatter[i];
    const a = w[g.a], b = EINSTELLIG.includes(g.typ) ? a : w[g.b];
    if (a === undefined || b === undefined) return null;
    w[`g${i}`] = RECHNE[g.typ](a, b);
  }
  return w;
}

export type Zeile = { ein: Record<string, boolean>; soll: boolean[]; ist: (boolean | null)[]; ok: boolean };

export function tabelle(auf: Aufgabe, s: Schaltung): Zeile[] {
  return belegungen(auf.eingaenge).map(ein => {
    const w = werte(s, ein);
    const soll = auf.ausgaenge.map(a => a.f(ein));
    const ist = auf.ausgaenge.map((_, k) => (w && s.ausgaenge[k] !== undefined && w[s.ausgaenge[k]] !== undefined ? w[s.ausgaenge[k]] : null));
    return { ein, soll, ist, ok: ist.every((x, k) => x === soll[k]) };
  });
}

/** Gelöst, wenn alle Zeilen stimmen und nur erlaubte Gatter verwendet sind. */
export const geloest = (auf: Aufgabe, s: Schaltung) =>
  s.gatter.every(g => auf.erlaubt.includes(g.typ)) && tabelle(auf, s).every(z => z.ok);

/** Benutzte Gatter (die zum Ausgang führen); übrige zählen nicht. */
export function benutzt(s: Schaltung): number {
  const noetig = new Set<number>();
  const besuche = (sig: Signal) => {
    if (!sig.startsWith("g")) return;
    const i = Number(sig.slice(1));
    if (noetig.has(i) || !s.gatter[i]) return;
    noetig.add(i);
    besuche(s.gatter[i].a);
    if (!EINSTELLIG.includes(s.gatter[i].typ)) besuche(s.gatter[i].b);
  };
  s.ausgaenge.forEach(besuche);
  return noetig.size;
}

export const punkteFuer = (auf: Aufgabe, s: Schaltung) => Math.max(40, 150 - (benutzt(s) - auf.minimal) * 30);
