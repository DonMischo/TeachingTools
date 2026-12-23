/**
 * Geometrie des blinden Flecks: Seine Mitte liegt etwa 15,5° schläfenwärts von der Blickrichtung,
 * er ist etwa 5,5° breit und 7,5° hoch.
 */
export const FLECK = { winkel: 15.5, breite: 5.5, hoehe: 7.5 };

/** Augenabstand in cm, bei dem der Punkt verschwindet; s = Abstand Kreuz – Punkt in cm. */
export const augenabstand = (abstandKreuzPunktCm: number) => abstandKreuzPunktCm / Math.tan(FLECK.winkel * Math.PI / 180);

/** Wie viel Grad liegt der Punkt neben der Blickrichtung? */
export const gradVonFixierung = (sCm: number, abstandCm: number) => Math.atan(sCm / abstandCm) * 180 / Math.PI;
