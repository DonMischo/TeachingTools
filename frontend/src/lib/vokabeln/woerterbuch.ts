/**
 * Das wachsende Wörterbuch: alles, was bis zu einem Kapitel bekannt ist.
 *
 * Wird immer berechnet, nie gespeichert. Ein Lehrwerk kann einen Vorgänger-Band haben
 * (`kette`), dessen Kapitel zuerst kommen. Kapitel dürfen fehlen: das Buch wächst mit dem Unterricht.
 */
import { normal } from "./antwort";
import type { Eintrag, Grammatik, Kapitel, Sprache } from "./typen";

export type Bekannt = Eintrag & { kap: number; kapitelTitel: string; band: number };
export type BekanntGrammatik = Grammatik & { kap: number };

/** Kapitel mehrerer Bände in Lernreihenfolge: Vorgänger zuerst, dann das eigene Buch. */
export type Band = { titel: string; kapitel: Kapitel[] };
export type Schritt = { band: number; kapitel: Kapitel };

export function reihenfolge(baende: Band[]): Schritt[] {
  return baende.flatMap((b, i) => [...b.kapitel].sort((x, y) => x.nr - y.nr).map(k => ({ band: i, kapitel: k })));
}

/**
 * Einträge bis einschließlich Kapitel `bis` (Kapitelnummer des letzten Bandes; undefined = alles).
 * Mehrfach vorkommende Wörter zählen einmal, beim ersten Auftreten.
 */
export function woerterbuchBis(baende: Band[], bis?: number): Bekannt[] {
  const letzter = baende.length - 1;
  const aus: Bekannt[] = [];
  const gesehen = new Set<string>();
  for (const { band, kapitel } of reihenfolge(baende)) {
    if (bis != null && band === letzter && kapitel.nr > bis) break;
    for (const e of kapitel.eintraege) {
      const k = `${normal(e.fremd)}|${e.art === "nomen" ? "n" : ""}`;
      if (gesehen.has(k)) continue;
      gesehen.add(k);
      aus.push({ ...e, kap: kapitel.nr, kapitelTitel: kapitel.titel, band });
    }
  }
  return aus;
}

export function grammatikBis(baende: Band[], bis?: number): BekanntGrammatik[] {
  const letzter = baende.length - 1;
  const aus: BekanntGrammatik[] = [];
  const gesehen = new Set<string>();
  for (const { band, kapitel } of reihenfolge(baende)) {
    if (bis != null && band === letzter && kapitel.nr > bis) break;
    for (const g of kapitel.grammatik) {
      const k = normal(g.name);
      if (gesehen.has(k)) continue;
      gesehen.add(k);
      aus.push({ ...g, kap: kapitel.nr });
    }
  }
  return aus;
}

/** Wörter eines Satzes für die Prüfung: Buchstaben samt Apostroph, alles klein. */
export function woerter(satz: string): string[] {
  return satz.replace(/\{\{\d+\}\}/g, " ").split(/[^\p{L}\p{M}'’-]+/u).map(w => w.replace(/^['’-]+|['’-]+$/g, "")).filter(Boolean);
}

/** Alle Wortformen, die als bekannt gelten (jedes Wort einer Wendung, Formen, Zusatzwörter). */
export function bekannteFormen(woerterbuch: Eintrag[], zusatz: string[], sprache?: Sprache): Set<string> {
  const s = new Set<string>();
  const nimm = (t: string) => woerter(t).forEach(w => s.add(w.toLowerCase().replace(/’/g, "'")));
  for (const e of woerterbuch) { nimm(e.fremd); e.formen.forEach(nimm); }
  zusatz.forEach(nimm);
  sprache?.immerBekannt.forEach(nimm);
  sprache?.artikel.forEach(nimm);
  return s;
}

/**
 * Wörter im Satz, die weder im Wörterbuch noch unter den Formen stehen.
 * Zahlen und groß geschriebene Wörter mitten im Satz (Eigennamen) zählen nicht; das ist ein
 * Hinweis für die Lehrkraft, kein Verbot (Beugung führt zu Fehlalarmen).
 * Ist `luecken` gesetzt, werden auch die Antworten der Lücken geprüft.
 */
export function unbekannte(satz: string, bekannt: Set<string>, antworten: string[] = []): string[] {
  const teile = woerter(satz.replace(/\{\{\d+\}\}/g, " ")).map((w, i, alle) => ({ w, anfang: i === 0 && alle.length > 0 }));
  const aus = new Set<string>();
  for (const { w, anfang } of teile) {
    const k = w.toLowerCase().replace(/’/g, "'");
    if (bekannt.has(k) || /^\d/.test(k)) continue;
    // Apostrophformen: l'école → école, don't → don't oder do + n't
    const nach = k.split("'").filter(Boolean);
    if (nach.length > 1 && nach.every(x => bekannt.has(x) || x === "t" || x === "s" || x === "ll" || x === "re" || x === "ve" || x === "d" || x === "m")) continue;
    if (!anfang && w[0] !== w[0].toLowerCase()) continue; // Eigenname
    aus.add(w);
  }
  for (const a of antworten) for (const w of woerter(a)) {
    const k = w.toLowerCase().replace(/’/g, "'");
    if (!bekannt.has(k) && !/^\d/.test(k)) aus.add(w);
  }
  return [...aus];
}

/** Welche Wörter eines Satzes fehlen? Bequem für den Editor. */
export function pruefeSatzWoerter(satz: string, antworten: string[], baende: Band[], bis: number | undefined, sprache?: Sprache): string[] {
  const w = woerterbuchBis(baende, bis);
  const zusatz = reihenfolge(baende).flatMap(s => s.kapitel.bekannt);
  return unbekannte(satz, bekannteFormen(w, zusatz, sprache), antworten);
}

/** Gruppiert nach Kapitel für die Anzeige »Mein Wörterbuch«. */
export function nachKapitel(w: Bekannt[]): { kap: number; titel: string; eintraege: Bekannt[] }[] {
  const m = new Map<string, { kap: number; titel: string; eintraege: Bekannt[] }>();
  for (const e of w) {
    const k = `${e.band}:${e.kap}`;
    if (!m.has(k)) m.set(k, { kap: e.kap, titel: e.kapitelTitel, eintraege: [] });
    m.get(k)!.eintraege.push(e);
  }
  return [...m.values()];
}
