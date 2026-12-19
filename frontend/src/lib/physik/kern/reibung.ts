/**
 * Reibungselektrizität: Reiben trennt Ladung.
 *
 * Zwei verschiedene Stoffe, die aneinander entlanggleiten, tauschen Elektronen aus. Welcher Stoff
 * sie abgibt, sagt die **Spannungsreihe**: der Stoff weiter oben wird positiv, der weiter unten
 * negativ, und je weiter die beiden in der Reihe auseinanderliegen, desto mehr Ladung trennt sich.
 * Gleiche Stoffe laden sich nicht auf, und was ruht, lädt sich auch nicht: erst das Gleiten
 * (Reiben) bringt die Flächen immer wieder frisch aneinander.
 *
 * Das Modell bleibt klein und erhält die Ladung genau:
 *
 *     ΔQ_oben = −ΔQ_unten,
 *     die Differenz D = Q_oben − Q_unten wächst mit dem Reibweg s gegen den Grenzwert
 *     D_max = 2 · q₀ · |Δ Reihe|, und zwar wie 1 − e^(−s/s₀).
 *
 * Die Sättigung ist echt: ab einer Flächenladung schlägt die Luft durch. Der Grenzwert ist hier
 * q₀ = 25 nC je Stufe der Reihe, der Reibweg s₀ = 15 cm.
 */
import type { Teil } from "./modell";

/** Ladung je Stufe der Spannungsreihe, die höchstens getrennt wird (nC). */
export const Q_JE_STUFE = 25;
/** Nach so viel Reibweg (m) sind 63 % des Grenzwerts erreicht. */
export const REIBWEG = 0.15;
/** Der Reibweg zählt erst oberhalb dieser Gleitgeschwindigkeit (m/s) — ruhende Berührung lädt nicht. */
export const MIN_GLEITEN = 0.02;
/** Elementarladung in C. */
export const E_LADUNG = 1.602176634e-19;

export interface ReibStoff { wert: number; name: string; reihe: number }

/** Spannungsreihe der Stoffe, ein Zahlenwert je Stoff: höher heißt positiver. */
export const STAB_STOFFE: ReibStoff[] = [
  { wert: 0, name: "Glas", reihe: 7 },
  { wert: 1, name: "Acryl", reihe: -6 },
  { wert: 2, name: "Hartgummi", reihe: -5 },
  { wert: 3, name: "PVC", reihe: -8 },
  { wert: 4, name: "Bernstein", reihe: -3 },
];
export const TUCH_STOFFE: ReibStoff[] = [
  { wert: 0, name: "Seide", reihe: 3 },
  { wert: 1, name: "Wolle", reihe: 5 },
  { wert: 2, name: "Fell", reihe: 8 },
  { wert: 3, name: "Leinen", reihe: 1 },
];

export const istReibteil = (art: string) => art === "reibstab" || art === "reibtuch";

export function reibStoff(t: Pick<Teil, "art" | "werte">): ReibStoff {
  const liste = t.art === "reibstab" ? STAB_STOFFE : TUCH_STOFFE;
  const w = Math.round(t.werte.material ?? 0);
  return liste.find(s => s.wert === w) ?? liste[0];
}

export interface Trennung {
  /** Neue Ladungen in nC. */
  qA: number;
  qB: number;
  /** Wie voll der Grenzwert schon ist (0 bis 1). */
  anteil: number;
  /** Der Grenzwert je Teil bei dieser Paarung in nC (Betrag). */
  qMax: number;
  /** Unterschied in der Spannungsreihe, mit Vorzeichen für Teil A (positiv: A wird positiv). */
  stufen: number;
}

/**
 * Teil A gleitet `ds` Meter an Teil B entlang. Gibt die Ladungen danach zurück.
 * Die Summe bleibt, was sie war.
 */
export function trenne(a: Pick<Teil, "art" | "werte">, b: Pick<Teil, "art" | "werte">, qA: number, qB: number, ds: number): Trennung {
  const stufen = reibStoff(a).reihe - reibStoff(b).reihe;
  const qMax = Q_JE_STUFE * Math.abs(stufen);
  if (stufen === 0) return { qA, qB, anteil: 0, qMax: 0, stufen: 0 };
  // Wer weiter oben steht, wird positiv.
  const vorz = Math.sign(stufen);
  const d = vorz * (qA - qB);
  const dMax = 2 * qMax;
  const neu = d < dMax ? d + (dMax - d) * (1 - Math.exp(-Math.max(0, ds) / REIBWEG)) : d;
  const aend = vorz * (neu - d) / 2;
  const nA = Math.max(-1000, Math.min(1000, qA + aend));
  const nB = Math.max(-1000, Math.min(1000, qB - aend));
  return { qA: nA, qB: nB, anteil: Math.min(1, neu / dMax), qMax, stufen };
}
