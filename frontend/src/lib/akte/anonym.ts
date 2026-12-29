/**
 * Blatt »Anonym?«: eine Umfrage ohne Namen, 239 gewürfelte Leute und eine echte Person. Deren Angaben kommen nur als
 * Funktionswert hier durch; nichts in dieser Datei speichert oder verschickt etwas.
 */
import { zufallsquelle } from "@/lib/bausteine/zufall";
import type { Datenbank, Spalte, Wert, Zeile } from "./sql/typen";

export const WEGE = ["zu Fuß", "Rad", "Bus", "Auto"] as const;
export const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"] as const;
export const EIS = ["Schoko", "Vanille", "Erdbeere", "Zitrone", "Mango", "Pistazie"] as const;
export const TIERE = ["keins", "Hund", "Katze", "Kaninchen", "Fische"] as const;
export const HAENDE = ["rechts", "links"] as const;
export type Angaben = { weg: string; minuten: number; monat: string; eis: string; tier: string; hand: string };
export type Merkmal = keyof Angaben;

export const MERKMALE: { id: Merkmal; name: string; frage: string; weiss: string; werte: readonly string[] | null; grob: ((w: Wert) => string) | null; grobName: string }[] = [
  { id: "weg", name: "Schulweg", frage: "Wie kommst du zur Schule?", weiss: "sieht dich morgens ankommen", werte: WEGE, grob: w => (w === "zu Fuß" || w === "Rad" ? "aus eigener Kraft" : "mit Motor"), grobName: "eigene Kraft oder Motor" },
  { id: "minuten", name: "Minuten", frage: "Wie viele Minuten brauchst du?", weiss: "weiß, wo du wohnst", werte: null, grob: w => (Number(w) <= 15 ? "bis 15" : "über 15"), grobName: "bis 15 oder über 15" },
  { id: "monat", name: "Geburtsmonat", frage: "In welchem Monat hast du Geburtstag?", weiss: "war auf deinem Geburtstag", werte: MONATE, grob: w => ["Winter", "Frühling", "Sommer", "Herbst"][Math.floor(((MONATE.indexOf(w as (typeof MONATE)[number]) + 1) % 12) / 3)], grobName: "nur die Jahreszeit" },
  { id: "eis", name: "Lieblingseis", frage: "Welches Eis nimmst du?", weiss: "war mit dir Eis essen", werte: EIS, grob: w => (["Schoko", "Vanille", "Pistazie"].includes(String(w)) ? "Milcheis" : "Fruchteis"), grobName: "Milcheis oder Fruchteis" },
  { id: "tier", name: "Haustier", frage: "Welches Haustier hast du?", weiss: "hat dein Tierfoto gesehen", werte: TIERE, grob: w => (w === "keins" ? "nein" : "ja"), grobName: "ja oder nein" },
  { id: "hand", name: "Schreibhand", frage: "Mit welcher Hand schreibst du?", weiss: "sitzt neben dir", werte: HAENDE, grob: null, grobName: "" },
];
export const START: Angaben = { weg: "Rad", minuten: 12, monat: "Mai", eis: "Schoko", tier: "keins", hand: "rechts" };

export const ANZAHL = 240;
/** Diese Antwort würfelt der Computer für alle, auch für die echte Person */
export const HEIKEL = "geschummelt";

function gewuerfelt(): Zeile[] {
  const r = zufallsquelle(2026), z = <T,>(w: readonly T[], g: readonly number[]) => { let x = r() * g.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((x -= g[i]) < 0) return w[i]; return w[w.length - 1]; };
  const spanne: Record<string, [number, number]> = { "zu Fuß": [3, 32], Rad: [4, 28], Bus: [4, 46], Auto: [4, 32] };
  return Array.from({ length: ANZAHL - 1 }, () => {
    const weg = z(WEGE, [5, 6, 8, 5]), [a, b] = spanne[weg];
    return { weg, minuten: Math.round(a + (b - a) * (r() + r()) / 2), monat: z(MONATE, MONATE.map(() => 1)), eis: z(EIS, [7, 5, 5, 3, 3, 2]), tier: z(TIERE, [9, 4, 5, 2, 2]), hand: z(HAENDE, [9, 1]), [HEIKEL]: r() < .3 ? "ja" : "nein" };
  });
}

export type Liste = { zeilen: Zeile[]; /** Nummer der echten Person in der Liste */ ich: number };
/** Mischt die echte Person unter. `wo` und `antwort` kommen gewürfelt von außen (0 bis 1). */
export function mische(ich: Angaben, wo: number, antwort: number): Liste {
  const alle = gewuerfelt(), platz = Math.min(ANZAHL - 1, Math.floor(wo * ANZAHL)); alle.splice(platz, 0, { ...ich, [HEIKEL]: antwort < .3 ? "ja" : "nein" });
  return { zeilen: alle.map((z, i) => ({ nr: i + 1, ...z })), ich: platz + 1 };
}

export type Stufe = "genau" | "grob" | "weg";
export type Schutz = Record<Merkmal, Stufe>;
export const OFFEN: Schutz = { weg: "genau", minuten: "genau", monat: "genau", eis: "genau", tier: "genau", hand: "genau" };

/** Die Liste, wie sie veröffentlicht würde */
export function vergroebere(zeilen: Zeile[], s: Schutz): Datenbank {
  const da = MERKMALE.filter(m => s[m.id] !== "weg"), wert = (m: (typeof MERKMALE)[number], w: Wert): Wert => (s[m.id] === "grob" && m.grob ? m.grob(w) : w);
  const spalten: Spalte[] = [{ name: "nr", art: "zahl", schluessel: true }, ...da.map(m => ({ name: m.id, art: m.id === "minuten" && s.minuten === "genau" ? "zahl" as const : "text" as const })), { name: HEIKEL, art: "text" }];
  return { tabellen: [{ name: "umfrage", spalten, zeilen: zeilen.map(z => ({ nr: z.nr, ...Object.fromEntries(da.map(m => [m.id, wert(m, z[m.id])])), [HEIKEL]: z[HEIKEL] })) }] };
}

/** Wer sich in den Angaben nicht unterscheidet, steht in einer Gruppe. Das kleinste davon ist das k aus »k-Anonymität«. */
export function gruppen(db: Datenbank): { nummern: number[]; einig: boolean }[] {
  const t = db.tabellen[0], sp = t.spalten.map(s => s.name).filter(s => s !== "nr" && s !== HEIKEL), g = new Map<string, Zeile[]>();
  for (const z of t.zeilen) { const k = JSON.stringify(sp.map(s => z[s])), a = g.get(k); if (a) a.push(z); else g.set(k, [z]); }
  return [...g.values()].map(a => ({ nummern: a.map(z => Number(z.nr)), einig: a.every(z => z[HEIKEL] === a[0][HEIKEL]) })).sort((a, b) => b.nummern.length - a.nummern.length);
}
export const kleinste = (g: { nummern: number[] }[]) => Math.min(...g.map(x => x.nummern.length));
export const ZIEL_K = 5;
/** Die Frage der Schule: Reichen die Fahrradständer, und wie viele kommen von weiter weg? Dafür braucht es den Weg genau und die Minuten wenigstens grob. */
export const beantwortbar = (s: Schutz) => s.weg === "genau" && s.minuten !== "weg";

/** Bedingung für ein bekanntes Merkmal; Zahlen ohne, Texte mit Anführungszeichen */
export const alsBedingung = (db: Datenbank, m: Merkmal, w: Wert) => (db.tabellen[0].spalten.find(s => s.name === m)?.art === "zahl" ? `${m} = ${w}` : `${m} = '${w}'`);
export function abfrage(db: Datenbank, bekannt: Merkmal[], ich: number): string {
  const z = db.tabellen[0].zeilen.find(x => x.nr === ich)!, da = bekannt.filter(m => db.tabellen[0].spalten.some(s => s.name === m));
  return ["SELECT *", "FROM umfrage", ...da.map((m, i) => `${i ? "  AND" : "WHERE"} ${alsBedingung(db, m, z[m])}`)].join("\n");
}
/** Die wenigsten Angaben, die diese Person allein lassen; null, wenn auch alle zusammen nicht genügen */
export function wenigste(db: Datenbank, ich: number): Merkmal[] | null {
  const da = MERKMALE.map(m => m.id).filter(m => db.tabellen[0].spalten.some(s => s.name === m)), alle = db.tabellen[0].zeilen, z = alle.find(x => x.nr === ich)!; let best: Merkmal[] | null = null;
  for (let b = 1; b < 1 << da.length; b++) { const t = da.filter((_, i) => b >> i & 1); if ((!best || t.length < best.length) && alle.every(x => x === z || t.some(m => x[m] !== z[m]))) best = t; }
  return best;
}
/** Wie viele stehen mit allen Angaben allein da? */
export const einzelne = (db: Datenbank) => gruppen(db).filter(g => g.nummern.length === 1).length;
