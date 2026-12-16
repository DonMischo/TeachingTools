/**
 * Himmelstor: Ein Ruinenbogen im Steinring beim Sternenseher im Mythischen Wald (Stufe 4) führt hinauf in den Himmel, sein
 * Gegenstück dort wieder hinunter. Es ist ein zweiter Weg neben dem vom Gipfel des Gebirges und verlangt dasselbe: den Hüter des
 * Gebirges und die Federschwingen (zugang.ts, torZustand).
 *
 * Der Bogen steht nicht in den Kartendateien: welt.ts setzt ihn beim Laden als Objekt »ruinenbogen« ein (3D: das Modell aus dem
 * Bausatz). Den Wirbel darin zeichnet Bestiarium.tsx, in der Kachelansicht samt Bogen.
 */
export interface Himmelstor {
  ort: string;
  /** linke Ecke des Bogens in Feldern der Karte ohne Umland; er ist drei Felder breit */
  x: number; y: number;
  ziel: string;
  /** wo man drüben steht: vor dem Gegenstück */
  ankunft: [number, number];
}

export const HIMMELSTORE: Himmelstor[] = [
  { ort: "mythic_forest", x: 18, y: 12, ziel: "sky", ankunft: [13, 20] },
  { ort: "sky", x: 12, y: 19, ziel: "mythic_forest", ankunft: [19, 13] },
];
