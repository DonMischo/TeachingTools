/**
 * Rohrleitung (Vorbild: das Hacken in BioShock, eigene Regeln).
 * Der Datenstrom soll von der Quelle links oben zum Ziel rechts unten laufen.
 * Ein Klick dreht ein Rohrstück um 90°.
 */
import { ganz, type Zufall } from "./zufall";

export const N = 1, O = 2, S = 4, W = 8;
export const RICHTUNGEN = [N, O, S, W] as const;
const DX: Record<number, number> = { [N]: 0, [O]: 1, [S]: 0, [W]: -1 };
const DY: Record<number, number> = { [N]: -1, [O]: 0, [S]: 1, [W]: 0 };
const GEGEN: Record<number, number> = { [N]: S, [O]: W, [S]: N, [W]: O };

export type Zelle = { maske: number };
export type RohrRunde = { n: number; zellen: number[]; loesung: number[] };

/** Eine Maske um 90° im Uhrzeigersinn drehen: N→O→S→W→N. */
export const dreh = (m: number): number => ((m << 1) | (m >> 3)) & 15;

const bits = (m: number) => RICHTUNGEN.filter(d => m & d);

export function erzeuge(r: Zufall, n = 5): RohrRunde {
  // Zufälliger Weg von (0,0) nach (n-1,n-1) ohne Selbstberührung (Zufalls-DFS).
  const weg: [number, number][] = [];
  const belegt = new Set<number>();
  const dfs = (x: number, y: number): boolean => {
    weg.push([x, y]); belegt.add(y * n + x);
    if (x === n - 1 && y === n - 1) return true;
    const ordnung = [...RICHTUNGEN].sort(() => r() - 0.5);
    for (const d of ordnung) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= n || ny >= n || belegt.has(ny * n + nx)) continue;
      if (dfs(nx, ny)) return true;
    }
    weg.pop(); belegt.delete(y * n + x);
    return false;
  };
  dfs(0, 0);

  const loesung = Array.from({ length: n * n }, () => 0);
  weg.forEach(([x, y], i) => {
    let m = 0;
    if (i === 0) m |= W; // Quelle: Eingang links
    else { const [px, py] = weg[i - 1]; m |= px < x ? W : px > x ? O : py < y ? N : S; }
    if (i === weg.length - 1) m |= O; // Ziel: Ausgang rechts
    else { const [qx, qy] = weg[i + 1]; m |= qx > x ? O : qx < x ? W : qy > y ? S : N; }
    loesung[y * n + x] = m;
  });
  // Rest: Stücke aus Gerade, Ecke, T-Stück
  const FORMEN = [N | S, N | O, N | O | S];
  for (let i = 0; i < n * n; i++) if (!belegt.has(i)) loesung[i] = FORMEN[ganz(r, FORMEN.length)];
  const zellen = loesung.map(m => { let k = ganz(r, 4); let x = m; while (k--) x = dreh(x); return x; });
  // Zufällig schon gelöst? Dann ein Stück des Wegs verdrehen.
  const rd: RohrRunde = { n, zellen, loesung };
  if (fliesst(rd).ziel) { const i = weg[1][1] * n + weg[1][0]; rd.zellen[i] = dreh(rd.zellen[i]); }
  return rd;
}

/** Welche Stücke führen Strom? Quelle liegt links neben (0,0); Ziel rechts neben (n-1,n-1). */
export function fliesst(rd: Pick<RohrRunde, "n" | "zellen">): { nass: boolean[]; ziel: boolean } {
  const { n, zellen } = rd;
  const nass = Array.from({ length: n * n }, () => false);
  const stapel: number[] = [];
  if (zellen[0] & W) { nass[0] = true; stapel.push(0); }
  while (stapel.length) {
    const i = stapel.pop()!;
    const x = i % n, y = Math.floor(i / n);
    for (const d of bits(zellen[i])) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      const j = ny * n + nx;
      if (!nass[j] && zellen[j] & GEGEN[d]) { nass[j] = true; stapel.push(j); }
    }
  }
  const letzt = n * n - 1;
  return { nass, ziel: nass[letzt] && !!(zellen[letzt] & O) };
}
