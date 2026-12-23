/** Maße des Gitters der »Lebenden Tabelle«: Spaltenbreiten und Pixel für Pfeile und Rahmen.
 *  Ursprung ist die linke obere Ecke von A1 (ohne Köpfe). */
import { leseBezug, type Adresse } from "./adresse";

export const ZEILE = 36;
export const KOPF = 28;
export const NUMMER = 28;

const grenze = (x: number, min: number, max: number) => Math.floor(Math.min(max, Math.max(min, x)));

/** `breite` ist der Platz für die Zellen; Spalte A bekommt den doppelten Anteil. */
export function spaltenBreiten(breite: number, spalten: number): number[] {
  const anteil = breite / (spalten + 1);
  return Array.from({ length: spalten }, (_, i) => (i === 0 ? grenze(2 * anteil, 112, 220) : grenze(anteil, 60, 130)));
}

export type Kasten = { x: number; y: number; breite: number; hoehe: number };

export function kasten(von: Adresse, bis: Adresse, breiten: readonly number[]): Kasten {
  const a = leseBezug(von)!;
  const b = leseBezug(bis)!;
  const summe = (n: number) => breiten.slice(0, n).reduce((s, w) => s + w, 0);
  const x = summe(Math.min(a.spalte, b.spalte));
  const y = Math.min(a.zeile, b.zeile) * ZEILE;
  return { x, y, breite: summe(Math.max(a.spalte, b.spalte) + 1) - x, hoehe: (Math.max(a.zeile, b.zeile) + 1) * ZEILE - y };
}
