/** Titration: Kurve, Äquivalenzpunkte, unbekannte Proben. Volumen in mL, Konzentrationen in mol/L. */
import { farbe, INDIKATOREN, type IndikatorId } from "./indikatoren";
import { gib, pH, topf, type Topf } from "./loesung";
import { STOFFE, type StoffId } from "./stoffe";

export const TROPFEN = 0.05; // mL
export const BUERETTE = 50; // mL

export type Probe = { stoff: StoffId; c: number };
export type Paarung = { id: string; titel: string; kurz: string; vorlage: Probe; mass: Probe; ml: number; merke: string };

const p = (id: string, titel: string, kurz: string, vorlage: Probe, mass: Probe, merke: string): Paarung =>
  ({ id, titel, kurz, vorlage, mass, ml: 20, merke });

export const PAARUNGEN: Paarung[] = [
  p("stark", "Salzsäure mit Natronlauge", "HCl + NaOH", { stoff: "hcl", c: 0.1 }, { stoff: "naoh", c: 0.1 },
    "Lange passiert fast nichts, dann springt der pH-Wert mit wenigen Tropfen über sechs Stufen. Am Punkt ohne Überschuss ist die Lösung neutral."),
  p("lauge", "Natronlauge mit Salzsäure", "NaOH + HCl", { stoff: "naoh", c: 0.1 }, { stoff: "hcl", c: 0.1 },
    "Dieselbe Kurve, nur von oben nach unten."),
  p("essig", "Essigsäure mit Natronlauge", "CH₃COOH + NaOH", { stoff: "essig", c: 0.1 }, { stoff: "naoh", c: 0.1 },
    "Die Kurve beginnt höher, und der Sprung ist kleiner. Sind alle Säure-Moleküle verbraucht, ist die Lösung schon leicht basisch: Ethanoat-Ionen nehmen dem Wasser Protonen weg."),
  p("ammoniak", "Ammoniakwasser mit Salzsäure", "NH₃ + HCl", { stoff: "nh3", c: 0.1 }, { stoff: "hcl", c: 0.1 },
    "Hier entsteht kein Wasser, sondern Ammonium-Ionen: Jedes Ammoniak-Molekül nimmt ein Proton auf. Am Ende ist die Lösung leicht sauer."),
  p("phosphor", "Phosphorsäure mit Natronlauge", "H₃PO₄ + NaOH", { stoff: "h3po4", c: 0.05 }, { stoff: "naoh", c: 0.1 },
    "Zwei Sprünge: Das Molekül gibt seine Protonen nacheinander ab. Der dritte Sprung verschwindet in der Lauge."),
];

export const vorlage = (x: Paarung): Topf => topf(x.ml, x.vorlage.stoff, x.vorlage.c);
export const nach = (x: Paarung, ml: number): Topf => gib(vorlage(x), ml, x.mass.stoff, x.mass.c);

/** pH, wenn `anteil` des Volumens Maßlösung ist: für jede Stelle im Kolben, auch die noch nicht gemischten. */
export const pHAnteil = (x: Paarung, anteil: number) =>
  pH(gib(topf(1 - anteil, x.vorlage.stoff, x.vorlage.c), anteil, x.mass.stoff, x.mass.c));

export type Punkt = { ml: number; pH: number };

export function kurve(x: Paarung, bis = BUERETTE, schritt = 0.1): Punkt[] {
  const n = Math.round(bis / schritt);
  return Array.from({ length: n + 1 }, (_, i) => ({ ml: i * schritt, pH: pH(nach(x, i * schritt)) }));
}

/** Protonen (oder Hydroxid-Ionen), die eine Einheit in dieser Titration umsetzt. */
export const wertigkeit = (s: StoffId) => (STOFFE[s].oh ?? (s === "nh3" || s === "nahco3" ? 1 : s === "h3po4" ? 2 : STOFFE[s].pks!.length));

/** Zugaben, bei denen genau nichts übrig bleibt (Phosphorsäure hat zwei erkennbare). */
export function aequivalenz(x: Paarung): number[] {
  const eins = (x.ml * x.vorlage.c) / (x.mass.c * wertigkeit(x.mass.stoff));
  const w = wertigkeit(x.vorlage.stoff);
  return x.vorlage.stoff === "h3po4" ? [eins, 2 * eins] : [eins * w];
}

/** pH für jeden Anteil der Maßlösung von 0 bis 1, einmal je Paarung gerechnet. */
export function pHTabelle(x: Paarung, n = 2048): Float32Array {
  return Float32Array.from({ length: n }, (_, i) => pHAnteil(x, Math.min(i / (n - 1), 0.9999)));
}
/** Dazu die Farben eines Indikators, je drei Bytes. */
export function farbtabelle(tabelle: Float32Array, ind: IndikatorId): Uint8ClampedArray {
  const t = new Uint8ClampedArray(tabelle.length * 3);
  tabelle.forEach((ph, i) => t.set(farbe(ind, ph), i * 3));
  return t;
}

/** Zugabe, bei der dieser pH erreicht wird; null, wenn das nie geschieht. */
export function mlBei(x: Paarung, ziel: number): number | null {
  const vor = pH(vorlage(x)) < ziel;
  if (pH(nach(x, BUERETTE)) < ziel === vor) return null;
  let lo = 0, hi = BUERETTE;
  for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (pH(nach(x, m)) < ziel === vor) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** Zugabe, bei der der Indikator umschlägt (Mitte seines Bereichs). */
export function umschlagMl(x: Paarung, ind: IndikatorId): number | null {
  const i = INDIKATOREN[ind];
  return mlBei(x, "pk" in i ? i.pk : 7);
}
/** Passt der Indikator? Er muss innerhalb von zwei Tropfen um den Äquivalenzpunkt umschlagen. */
export function passt(x: Paarung, ind: IndikatorId): boolean {
  const u = umschlagMl(x, ind), a = aequivalenz(x);
  return u !== null && a.some(e => Math.abs(u - e) <= 2 * TROPFEN + 1e-9);
}

/** Unbekannte Probe: Konzentration zwischen 0,05 und 0,2 mol/L, glatt auf Tausendstel. */
export const unbekannt = (zufall: number): number => Math.round(50 + zufall * 150) / 1000;

/** Konzentration der Vorlage aus dem Verbrauch, wie man sie im Heft rechnet. */
export const ausVerbrauch = (x: Paarung, ml: number) =>
  (ml * x.mass.c * wertigkeit(x.mass.stoff)) / (x.ml * (x.vorlage.stoff === "h3po4" ? 1 : wertigkeit(x.vorlage.stoff)));
