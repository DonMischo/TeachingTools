/**
 * Breach-Protokoll (Vorbild: Cyberpunk 2077, eigene Regeln).
 * Ein Raster aus Hex-Codes, ein Puffer mit wenigen Plätzen. Man wählt
 * abwechselnd in der Zeile und in der Spalte; jedes Feld nur einmal.
 * Eine Folge gilt als geknackt, wenn ihre Codes am Stück im Puffer stehen.
 */
import { ganz, mische, type Zufall } from "./zufall";

export const CODES = ["1C", "55", "7A", "BD", "E9", "FF"] as const;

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
export function bestmoeglich(matrix: string[][], folgen: Folge[], puffer: number): { punkte: number; pfad: Feld[] } {
  const n = matrix.length;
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
  const schnitte: [number, number, number, string][] = [
    [1, Math.min(3, L), 100, "Daten-Mine"],
    [Math.min(2, L - 2), Math.min(5, L), 250, "Hintertür"],
    [Math.max(0, L - 4), L, 500, "Root-Zugang"],
  ];
  const folgen = schnitte
    .map(([a, b, p, name]) => ({ codes: codes.slice(a, b), punkte: p, name }))
    .filter(f => f.codes.length >= 2);
  return { n, matrix, folgen: mische(r, folgen).sort((a, b) => a.punkte - b.punkte), puffer, loesung: pfad };
}
