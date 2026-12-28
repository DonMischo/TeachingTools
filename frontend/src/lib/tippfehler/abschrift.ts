/**
 * Abschreiben ohne Rückweg: Welcher Tipp gehört zu welchem Buchstaben, und was ist am Ende falsch?
 * Reine Rechnung mit übergebener Zeit in ms ab Start. Regeln: docs/plan-tippfehler.md, Abschnitt 3.
 */
export const BASEN = ["A", "T", "C", "G"] as const;
export type Base = (typeof BASEN)[number];
export const PARTNER: Record<Base, Base> = { A: "T", T: "A", C: "G", G: "C" };

/** Fünf erfundene Gene, richtig abgeschrieben: Startsignal, sieben Bausteine, Stoppsignal. */
export const GENE = [
  { id: "farbe", name: "Farbe", kopie: "ATGCTACCATCAGTCCGTATCTACTAA" },
  { id: "fell", name: "Fell", kopie: "ATGTTCTTACACAGGTCCGGTCCCTGA" },
  { id: "ohren", name: "Ohren", kopie: "ATGCATCCCAGCATCGCAGGTAGTTAG" },
  { id: "augen", name: "Augen", kopie: "ATGCATGGACGTATATCTGACCCTTGA" },
  { id: "herz", name: "Herz", kopie: "ATGAGCGACTTGGAATGTAGGAAGTAG" },
] as const;
export const partnerstrang = (s: string) => [...s].map(b => PARTNER[b as Base]).join("");

/** Buchstabe i ist an der Nadel von i·takt bis (i+1)·takt. So weit davor und danach zählt ein Tipp noch für ihn. */
const VOR = 0.2, NACH = 0.35, VOR_TREFFER = 0.5;
/** Schneller tippt niemand mit Absicht: Das ist derselbe Finger noch einmal. */
const PRELLEN_MS = 180;

/** `getippt[i]`: "" (noch) nichts, sonst ein oder zwei Buchstaben. */
export type Lauf = { soll: string; takt: number; getippt: string[]; zuletzt: { i: number; t: number } | null };
export const neuerLauf = (soll: string, takt: number): Lauf => ({ soll, takt, getippt: Array(soll.length).fill(""), zuletzt: null });
export const dauer = (l: Lauf) => (l.soll.length + NACH) * l.takt;

/** Verbucht einen Tipp. Ein Tipp knapp daneben gilt für den Buchstaben, zu dem er passt. */
export function tippe(l: Lauf, b: Base, t: number): void {
  const p = t / l.takt, frei: number[] = [];
  for (let i = Math.max(0, Math.floor(p) - 1); i <= Math.floor(p) + 1 && i < l.soll.length; i++)
    if (!l.getippt[i] && p >= i - VOR && p < i + 1 + NACH) frei.push(i);
  const prellt = l.zuletzt !== null && t - l.zuletzt.t < PRELLEN_MS;
  let ziel = prellt ? undefined : frei.find(i => l.soll[i] === b) ?? frei[0];
  if (ziel === undefined && !prellt && l.zuletzt) {
    const n = l.zuletzt.i + 1;
    if (n < l.soll.length && !l.getippt[n] && l.soll[n] === b && p >= n - VOR_TREFFER && p < n + 1) ziel = n;
  }
  if (ziel === undefined) {
    // Kein freier Buchstabe: Der letzte bekommt eine zweite Masche. Alles darüber hinaus zählt nicht.
    const i = l.zuletzt?.i;
    if (i === undefined || l.getippt[i].length !== 1 || p >= i + 1 + NACH) return;
    ziel = i;
  }
  l.getippt[ziel] += b;
  l.zuletzt = { i: ziel, t };
}

export type FehlerArt = "vertauscht" | "fehlt" | "doppelt";
export type Fehler = { art: FehlerArt; /** Platz im Original */ i: number; /** Platz in der Abschrift */ platz: number; soll: string; ist: string };
export type Abschrift = { gen: string; soll: string; kopie: string; takt: number; fehler: Fehler[] };

export function auswerten(l: Lauf, gen: string): Abschrift {
  const fehler: Fehler[] = [];
  let kopie = "";
  l.getippt.forEach((g, i) => {
    const soll = l.soll[i], platz = kopie.length;
    if (!g) fehler.push({ art: "fehlt", i, platz, soll, ist: "" });
    else {
      if (g[0] !== soll) fehler.push({ art: "vertauscht", i, platz, soll, ist: g[0] });
      if (g.length > 1) fehler.push({ art: "doppelt", i, platz: platz + 1, soll, ist: g[1] });
    }
    kopie += g;
  });
  return { gen, soll: l.soll, kopie, takt: l.takt, fehler };
}

/** Mehr als das ist kein Abschreiben, sondern Herumtippen (Abschnitt 9). */
export const HOECHSTENS = 8;
export const zaehltNicht = (a: Abschrift) => a.fehler.length > HOECHSTENS;

export type Zaehlung = Record<FehlerArt, number> & { abschriften: number; verrutscht: number };
export function zaehle(alle: Abschrift[]): Zaehlung {
  const z: Zaehlung = { abschriften: 0, verrutscht: 0, vertauscht: 0, fehlt: 0, doppelt: 0 };
  for (const a of alle) {
    if (zaehltNicht(a)) { z.verrutscht++; continue; }
    z.abschriften++;
    for (const f of a.fehler) z[f.art]++;
  }
  return z;
}

export const TAKT_START = 1000, TAKT_MIN = 420, TAKT_MAX = 1700;
/** Ziel: etwa ein Tippfehler auf zwei Abschriften. Ohne Fehler wird der nächste Strang schneller, sonst langsamer. */
export function naechsterTakt(a: Abschrift): number {
  const n = a.fehler.length, mal = n === 0 ? 0.88 : n < 4 ? 1.2 : 1.35;
  return Math.round(Math.min(TAKT_MAX, Math.max(TAKT_MIN, a.takt * mal)));
}
