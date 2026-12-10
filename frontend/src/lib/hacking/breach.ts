/**
 * Breach-Protokoll (Vorbild: Cyberpunk 2077, eigene Regeln).
 * Ein Raster aus Hex-Codes, ein Puffer mit wenigen Plätzen. Man wählt
 * abwechselnd in der Zeile und in der Spalte; jedes Feld nur einmal.
 * Eine Folge gilt als geknackt, wenn ihre Codes am Stück im Puffer stehen.
 */
import { ganz, mische, type Zufall } from "./zufall";

export const CODES = ["1C", "55", "7A", "BD", "E9", "FF"] as const;

/** Drei Schwierigkeiten: größeres Raster, längerer Puffer, längere Folgen. */
export const STUFEN = [
  { name: "Leicht", n: 5, puffer: 7, zeit: 60 },
  { name: "Mittel", n: 6, puffer: 9, zeit: 75 },
  { name: "Schwer", n: 7, puffer: 11, zeit: 90 },
] as const;

export type Feld = { x: number; y: number };
export type Folge = { codes: string[]; punkte: number; name: string };
export type BreachRunde = { n: number; matrix: string[][]; folgen: Folge[]; puffer: number; loesung: Feld[] };

/** Nächstes Feld erlaubt? Zug 0: Zeile 0; danach abwechselnd Spalte, Zeile … */
export function erlaubt(pfad: Feld[], f: Feld, n: number): boolean {
  if (f.x < 0 || f.y < 0 || f.x >= n || f.y >= n) return false;
  if (pfad.some(p => p.x === f.x && p.y === f.y)) return false;
  if (pfad.length === 0) return f.y === 0;
  const letzt = pfad[pfad.length - 1];
  return pfad.length % 2 === 1 ? f.x === letzt.x : f.y === letzt.y;
}

/** Eine Folge steht am Stück im Puffer. */
export function geknackt(puffer: string[], folge: string[]): boolean {
  for (let i = 0; i + folge.length <= puffer.length; i++) {
    if (folge.every((c, k) => puffer[i + k] === c)) return true;
  }
  return false;
}

export function punkteFuer(puffer: string[], folgen: Folge[]): number {
  return folgen.reduce((s, f) => s + (geknackt(puffer, f.codes) ? f.punkte : 0), 0);
}

/** Der beste mögliche Puffer (Tiefensuche über alle erlaubten Züge): so viele Punkte sind höchstens drin. */
export function bestmoeglich(matrix: string[][], folgen: Folge[], puffer: number, bekannt?: Feld[]): { punkte: number; pfad: Feld[] } {
  const n = matrix.length;
  const alle = folgen.reduce((s, f) => s + f.punkte, 0);
  // Die erzeugte Lösung knackt immer alle Folgen – dann ist keine Suche nötig (bei 7×7 mit Puffer 11 wäre sie zu groß).
  if (bekannt && punkteFuer(bekannt.map(f => matrix[f.y][f.x]), folgen) === alle) return { punkte: alle, pfad: bekannt };
  let best = { punkte: -1, pfad: [] as Feld[] };
  const rec = (pfad: Feld[]) => {
    const p = punkteFuer(pfad.map(f => matrix[f.y][f.x]), folgen);
    if (p > best.punkte) best = { punkte: p, pfad: [...pfad] };
    if (pfad.length >= puffer || best.punkte >= folgen.reduce((s, f) => s + f.punkte, 0)) return;
    for (let k = 0; k < n; k++) {
      const f = pfad.length === 0 ? { x: k, y: 0 } : pfad.length % 2 === 1 ? { x: pfad[pfad.length - 1].x, y: k } : { x: k, y: pfad[pfad.length - 1].y };
      if (erlaubt(pfad, f, n)) { pfad.push(f); rec(pfad); pfad.pop(); }
    }
  };
  rec([]);
  return best;
}

/** Garantiert lösbar: alle drei Folgen stammen aus einem echten Zug und passen zusammen in den Puffer. */
export function erzeuge(r: Zufall, n = 5, puffer = 7): BreachRunde {
  let rd = erzeugeEinmal(r, n, puffer);
  for (let i = 0; i < 100 && (rd.loesung.length < puffer || rd.folgen.length < 3); i++) rd = erzeugeEinmal(r, n, puffer);
  return rd;
}

function erzeugeEinmal(r: Zufall, n: number, puffer: number): BreachRunde {
  const matrix = Array.from({ length: n }, () => Array.from({ length: n }, () => CODES[ganz(r, CODES.length)] as string));
  // Eine Lösung als echter Zug von oben nach unten und zur Seite, daraus werden die Folgen geschnitten.
  const pfad: Feld[] = [];
  while (pfad.length < puffer) {
    const frei: Feld[] = [];
    for (let k = 0; k < n; k++) {
      const f = pfad.length === 0 ? { x: k, y: 0 } : pfad.length % 2 === 1 ? { x: pfad[pfad.length - 1].x, y: k } : { x: k, y: pfad[pfad.length - 1].y };
      if (erlaubt(pfad, f, n)) frei.push(f);
    }
    if (!frei.length) break;
    pfad.push(frei[ganz(r, frei.length)]);
  }
  const codes = pfad.map(f => matrix[f.y][f.x]);
  const L = codes.length;
  const m = Math.max(1, Math.round(puffer / 7 * 2) / 2); // Punkte wachsen mit dem Puffer
  const P = (x: number) => Math.round(x * m / 10) * 10;
  // Folgen überlappen sich, damit alle drei zusammen in den Puffer passen; je größer, desto länger
  const schnitte: [number, number, number, string][] = L >= 11
    ? [[1, 5, P(100), "Daten-Mine"], [4, 9, P(250), "Hintertür"], [5, L, P(500), "Root-Zugang"]]
    : L >= 9
      ? [[1, 4, P(100), "Daten-Mine"], [3, 7, P(250), "Hintertür"], [4, L, P(500), "Root-Zugang"]]
      : [[1, Math.min(3, L), 100, "Daten-Mine"], [Math.min(2, L - 2), Math.min(5, L), 250, "Hintertür"], [Math.max(0, L - 4), L, 500, "Root-Zugang"]];
  const folgen = schnitte
    .map(([a, b, p, name]) => ({ codes: codes.slice(a, b), punkte: p, name }))
    .filter(f => f.codes.length >= 2);
  return { n, matrix, folgen: mische(r, folgen).sort((a, b) => a.punkte - b.punkte), puffer, loesung: pfad };
}
