/**
 * Zahlen zum Blatt »Kamera und Auge«: Die Kamera verschiebt ihre Linse, das Auge verformt sie.
 * Gerechnet wird nur mit linse/optik.ts und auge/optik.ts.
 */
import { D0, bildweite as augeBildweite, brilleNoetig, lage, netzhautWeite, unschaerfe } from "../auge/optik";
import { bildweite, lichtfleck } from "./optik";

export const F_KAMERA = 50;               // mm
export const HUB_MAX = 14;                // mm, so weit fährt die Linse nach vorn
const BLENDE = 20;                        // mm
const PUPILLE = 4;                        // mm
export const BLUME_M = 0.25, BAUM_M = Infinity;
export type Ziel = "blume" | "baum";
export const ENTFERNUNG: Record<Ziel, number> = { blume: BLUME_M, baum: BAUM_M };

export const AUGEN = { normal: 24, kurz: 25.5, weit: 22.8 };
export const GLAESER = { keine: 0, zerstreuung: brilleNoetig(AUGEN.kurz), sammel: brilleNoetig(AUGEN.weit) };

export type Einstellung =
  | { geraet: "kamera"; hub: number }
  | { geraet: "auge"; akk: number; laenge: number; brille: number };

/** mm hinter der Linse (Kamera) bzw. Hauptebene (Auge), wo das scharfe Bild entsteht. */
export const bildAbstand = (e: Einstellung, ziel: Ziel) => e.geraet === "kamera"
  ? bildweite(ENTFERNUNG[ziel] * 1000, F_KAMERA)
  : augeBildweite(ENTFERNUNG[ziel], D0 + e.akk, e.brille);

/** mm von der Linse bis zum Sensor bzw. zur Netzhaut. */
export const schirmAbstand = (e: Einstellung) => (e.geraet === "kamera" ? F_KAMERA + e.hub : netzhautWeite(e.laenge));

/** Lichtfleck eines Punktes auf Sensor bzw. Netzhaut in mm. */
export const fleck = (e: Einstellung, ziel: Ziel) => e.geraet === "kamera"
  ? lichtfleck(BLENDE, bildAbstand(e, ziel), schirmAbstand(e))
  : unschaerfe(ENTFERNUNG[ziel], D0 + e.akk, e.brille, e.laenge, PUPILLE);

/** Radius der Unschärfe im Foto (Bildpunkte). Auge und Kamera sind verschieden groß, darum zwei Maßstäbe. */
export const weichRadius = (e: Einstellung, ziel: Ziel) =>
  Math.min(10, Math.round(fleck(e, ziel) * (e.geraet === "kamera" ? 2.2 : 32)));

/** 0 = scharf, 1 = Bild entsteht hinter Sensor/Netzhaut, −1 = davor. */
export function abweichung(e: Einstellung, ziel: Ziel): -1 | 0 | 1 {
  if (e.geraet === "kamera") {
    const d = bildAbstand(e, ziel) - schirmAbstand(e);
    return Math.abs(d) <= 0.6 ? 0 : d > 0 ? 1 : -1;
  }
  const wo = lage(ENTFERNUNG[ziel], D0 + e.akk, e.brille, e.laenge);
  return wo === "scharf" ? 0 : wo === "hinter der Netzhaut" ? 1 : -1;
}
