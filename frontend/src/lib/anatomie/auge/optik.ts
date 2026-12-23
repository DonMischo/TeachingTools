/**
 * Reduziertes Auge: rechnet, wo das scharfe Bild liegt.
 *
 * Vereinfacht: Hornhaut und Linse sind zusammen EINE dünne Linse an der Hauptebene, die Brille
 * sitzt ohne Abstand davor, es gibt keine Hornhautverkrümmung und keine Abbildungsfehler.
 * Ein längerer oder kürzerer Augapfel verschiebt nur die Netzhaut, die Brechkraft bleibt gleich.
 * Abstände in m, Brechkraft in Dioptrien (dpt), Längen im Auge in mm.
 * Gerechnet wird mit derselben dünnen Linse wie auf der optischen Bank (linse/optik.ts).
 */
import { bildweite as hinterLinse, brechkraftFuer, lichtfleck } from "../linse/optik";

const N_AUGE = 1.336;        // Brechzahl im Auge
const L_NORMAL = 22.3;       // Hauptebene → Netzhaut bei 24 mm Augapfel
export const AKK_MAX = 12;   // so viel kann die Linse eines etwa 11-jährigen Kindes zulegen
/** Brechkraft des entspannten Auges. */
export const D0 = brechkraftFuer(Infinity, L_NORMAL / 1000, N_AUGE);
const TOLERANZ = 0.25;       // dpt, so genau zählt »scharf«

/** Abstand Hauptebene → Netzhaut in mm. */
export const netzhautWeite = (laenge: number) => L_NORMAL + (laenge - 24);

export const brechkraftNoetig = (abstandM: number, laenge: number, brille: number) =>
  brechkraftFuer(abstandM, netzhautWeite(laenge) / 1000, N_AUGE) - brille;

/** So viel legt die Linse von selbst zu (0 … AKK_MAX). */
export const akkommodation = (abstandM: number, laenge: number, brille: number) =>
  Math.min(AKK_MAX, Math.max(0, brechkraftNoetig(abstandM, laenge, brille) - D0));

/** mm hinter der Hauptebene, wo das Bild scharf ist. */
export const bildweite = (abstandM: number, brechkraft: number, brille: number) =>
  1000 * hinterLinse(abstandM, 1 / (brechkraft + brille), N_AUGE);

/** Durchmesser des Zerstreuungskreises auf der Netzhaut in mm. */
export const unschaerfe = (abstandM: number, brechkraft: number, brille: number, laenge: number, pupilleMm: number) =>
  lichtfleck(pupilleMm, bildweite(abstandM, brechkraft, brille), netzhautWeite(laenge));

export type Lage = "scharf" | "vor der Netzhaut" | "hinter der Netzhaut";

export function lage(abstandM: number, brechkraft: number, brille: number, laenge: number): Lage {
  const zuViel = brechkraft - brechkraftNoetig(abstandM, laenge, brille);
  if (Math.abs(zuViel) <= TOLERANZ) return "scharf";
  return zuViel > 0 ? "vor der Netzhaut" : "hinter der Netzhaut";
}

/** Nächster Abstand, der scharf wird; null = gar keiner. */
export function nahpunkt(laenge: number, brille: number): number | null {
  const kehrwert = D0 + AKK_MAX - brechkraftNoetig(Infinity, laenge, brille);
  return kehrwert > 0 ? 1 / kehrwert : null;
}

/** Weitester Abstand, der scharf wird (bei entspannter Linse). */
export function fernpunkt(laenge: number, brille: number): number {
  const kehrwert = D0 - brechkraftNoetig(Infinity, laenge, brille);
  return kehrwert > TOLERANZ ? 1 / kehrwert : Infinity;
}

/** Brille für die Ferne, auf 0,25 dpt gerundet: minus = Zerstreuungslinse, plus = Sammellinse. */
export const brilleNoetig = (laenge: number) => Math.round((brechkraftNoetig(Infinity, laenge, 0) - D0) * 4) / 4;

export function fehlsichtigkeit(laenge: number): "normal" | "kurzsichtig" | "weitsichtig" {
  const b = brilleNoetig(laenge);
  return Math.abs(b) < 0.5 ? "normal" : b < 0 ? "kurzsichtig" : "weitsichtig";
}

/** Pupillendurchmesser in mm zur Leuchtdichte in cd/m² (Moon & Spencer 1944). */
export const pupille = (leuchtdichte: number) => 4.9 - 3 * Math.tanh(0.4 * (Math.log10(leuchtdichte) - 0.5));

/** Höhe des Bildes auf der Netzhaut in mm (Knotenpunkt 17 mm vor der Netzhaut). */
export const bildhoehe = (gegenstandM: number, abstandM: number) => 17 * gegenstandM / abstandM;
