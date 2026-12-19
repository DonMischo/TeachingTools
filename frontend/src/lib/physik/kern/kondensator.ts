/**
 * Kondensatoren: zwei Platten, die Ladung speichern.
 *
 * Ein Kondensator hängt im Stromkreis wie jedes andere Bauteil an zwei
 * Anschlüssen; was ihn ausmacht, steht in einer Gleichung,
 *
 *     Q = C · U       (Ladung auf den Platten, Kapazität, Spannung),
 *
 * und weil der Strom nur die Änderung der Ladung ist, gilt
 *
 *     I = dQ/dt = C · dU/dt.
 *
 * Der Löser (`strom.ts`) stempelt dafür einen Leitwert C/(θ·dt) mit einer
 * Stromquelle für die Ladung von eben — dasselbe Verfahren wie bei der
 * Induktivität, nur mit vertauschten Rollen von Strom und Spannung.
 *
 * Es gibt zwei Bauarten:
 *
 * - **Kondensator** (Elko): die Kapazität wird gewählt, 10 µF bis 10 mF. Mit
 *   einem Widerstand davor dauert das Aufladen τ = R·C, und das sieht man.
 * - **Plattenkondensator**: die Kapazität folgt aus der Bauform,
 *   C = ε₀ · ε_r · A / d. Mit Plattenflächen von Handbreite sind das
 *   Pikofarad: das Aufladen dauert Mikrosekunden, ist im Takt des Labors also
 *   sofort fertig. Dafür lässt er sich *verstellen*: Wer die Platten nach dem
 *   Abklemmen auseinanderzieht, ändert nicht Q (die Ladung hat nirgends hin),
 *   sondern U = Q/C — und die Energie ½·Q·U wächst um die Arbeit, die man
 *   gegen die Anziehung der Platten leistet.
 */
import { EPSILON0 } from "./elektrostatik";
import type { Teil } from "./modell";

export const ARTEN_KONDENSATOR = ["kondensator", "plattenkondensator"] as const;
export const istKondensator = (art: string) => art === "kondensator" || art === "plattenkondensator";

/** Isolierstoffe zwischen den Platten und ihre relative Permittivität ε_r. */
export const DIELEKTRIKA = [
  { wert: 1, name: "Luft" },
  { wert: 3.5, name: "Papier" },
  { wert: 7, name: "Glas" },
  { wert: 80, name: "Keramik (Titanat)" },
];

/** Die Kapazität in Farad. */
export function kapazitaet(t: Pick<Teil, "art" | "werte">): number {
  const w = t.werte;
  if (t.art === "kondensator") return Math.max(1e-9, w.kapazitaet ?? 2.2e-3);
  const flaeche = Math.max(1e-6, w.flaeche ?? 0.01);
  const abstand = Math.max(1e-5, w.abstand ?? 0.002);
  return (EPSILON0 * Math.max(1, w.epsr ?? 1) * flaeche) / abstand;
}

/** Die Feldstärke zwischen den Platten in V/m: E = U / d (nur beim Plattenkondensator). */
export function feldstaerke(t: Pick<Teil, "art" | "werte">, spannung: number): number {
  return t.art === "plattenkondensator" ? spannung / Math.max(1e-5, t.werte.abstand ?? 0.002) : 0;
}

/** Was ein Kondensator gerade speichert und tut. */
export interface KondensatorBild {
  /** Kapazität in F. */
  c: number;
  /** Spannung in V: rechts minus links. */
  u: number;
  /** Ladung auf der rechten Platte in C. */
  q: number;
  /** Strom in A, positiv in die rechte Platte hinein (= Laden bei positiver Spannung). */
  i: number;
  /** Gespeicherte Energie in J: ½ · C · U². */
  energie: number;
  /** Feldstärke zwischen den Platten in V/m (nur Plattenkondensator, sonst 0). */
  feld: number;
  /** Kraft, mit der sich die Platten anziehen, in N: F = ½ · Q · E (nur Plattenkondensator). */
  kraft: number;
}
