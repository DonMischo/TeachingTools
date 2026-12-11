/**
 * Autospiel: Eine KI spielt das Duell für die Spielerin, ohne Brett, und liefert nur das Ergebnis. Beide Seiten ziehen mit
 * `computerZug` (Seite 0 mit der stärksten Stufe, Seite 1 mit der Stufe des Gegners); wer keinen Zug hat, passt. Reine Rechnung.
 */
import { computerZug, legen, passen, type Duell, type SeiteNr, type Stufe } from "./duell";

export interface AutoErgebnis {
  duell: Duell;
  /** "sieg0" gewonnen, "sieg1" verloren, "remis" */
  ende: "sieg0" | "sieg1" | "remis";
  /** Sieger je Runde in der Reihenfolge (0 du, 1 Gegner, -1 unentschieden) */
  runden: (SeiteNr | -1)[];
  /** Züge insgesamt (Karten gelegt und gepasst) */
  zuege: number;
}

/** Spielt ein Duell zu Ende. Mehr als 600 Züge gibt es nicht (Schutz gegen Endlosschleifen); dann zählt der Punktestand. */
export function spieleAutomatisch(start: Duell, gegner: Stufe, ich: Stufe = "schwer", zufall: () => number = Math.random): AutoErgebnis {
  let d = start, zuege = 0;
  while (!d.ende && zuege < 600) {
    const z = computerZug(d, d.amZug === 0 ? ich : gegner, zufall);
    d = z ? legen(d, z) : passen(d);
    zuege++;
  }
  const ende = d.ende ?? (d.seiten[0].punkte > d.seiten[1].punkte ? "sieg0" : d.seiten[0].punkte < d.seiten[1].punkte ? "sieg1" : "remis");
  return { duell: d, ende: ende as AutoErgebnis["ende"], runden: [...d.rundenSieger], zuege };
}
