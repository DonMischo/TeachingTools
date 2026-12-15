/**
 * Glyphen-Rätsel (Vorbild: Entschlüsseln in Mass Effect: Andromeda): ein lateinisches Quadrat.
 * Jedes Zeichen genau einmal je Zeile und Spalte; vorgegebene Felder so gewählt, dass es genau eine Lösung gibt.
 */
import { mische, type Zufall } from "./zufall";

export const GLYPHEN = ["◆", "▲", "●", "✚", "⬢", "★"];
export const GROESSEN = [4, 5, 6];
/** -1 = leer */
export type Brett = { n: number; loesung: number[]; vorgabe: number[] };

/** Zufälliges lateinisches Quadrat: zyklisch verschoben, dann Zeilen, Spalten und Zeichen gemischt. */
export function quadrat(r: Zufall, n: number): number[] {
  const zeilen = mische(r, [...Array(n).keys()]), spalten = mische(r, [...Array(n).keys()]), zeichen = mische(r, [...Array(n).keys()]);
  const q: number[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) q.push(zeichen[(zeilen[y] + spalten[x]) % n]);
  return q;
}

/** Zählt Lösungen (bricht bei `grenze` ab). */
export function loesungen(feld: number[], n: number, grenze = 2): number {
  const f = [...feld];
  let zahl = 0;
  const frei = (i: number, z: number) => {
    const x = i % n, y = Math.floor(i / n);
    for (let k = 0; k < n; k++) if (f[y * n + k] === z || f[k * n + x] === z) return false;
    return true;
  };
  const geh = (): void => {
    if (zahl >= grenze) return;
    // Feld mit den wenigsten Möglichkeiten zuerst
    let best = -1, bestMoegl: number[] = [];
    for (let i = 0; i < f.length; i++) {
      if (f[i] >= 0) continue;
      const m = [...Array(n).keys()].filter(z => frei(i, z));
      if (!m.length) return;
      if (best < 0 || m.length < bestMoegl.length) { best = i; bestMoegl = m; }
    }
    if (best < 0) { zahl++; return; }
    for (const z of bestMoegl) { f[best] = z; geh(); f[best] = -1; if (zahl >= grenze) return; }
  };
  geh();
  return zahl;
}

/** Entfernt Felder in zufälliger Reihenfolge, solange die Lösung eindeutig bleibt. */
export function erzeuge(r: Zufall, n: number): Brett {
  const loesung = quadrat(r, n);
  const vorgabe = [...loesung];
  for (const i of mische(r, [...Array(n * n).keys()])) {
    const alt = vorgabe[i];
    vorgabe[i] = -1;
    if (loesungen(vorgabe, n) !== 1) vorgabe[i] = alt;
  }
  return { n, loesung, vorgabe };
}

/** Felder, die gegen die Regel verstoßen (gleiches Zeichen doppelt in Zeile oder Spalte). */
export function konflikte(feld: number[], n: number): Set<number> {
  const aus = new Set<number>();
  for (let i = 0; i < feld.length; i++) {
    if (feld[i] < 0) continue;
    const x = i % n, y = Math.floor(i / n);
    for (let k = 0; k < n; k++) {
      const a = y * n + k, b = k * n + x;
      if (a !== i && feld[a] === feld[i]) { aus.add(i); aus.add(a); }
      if (b !== i && feld[b] === feld[i]) { aus.add(i); aus.add(b); }
    }
  }
  return aus;
}

export const voll = (feld: number[]) => feld.every(z => z >= 0);
export const punkteBrett = (n: number, sekunden: number, fehler: number) => Math.max(30, n * 30 + Math.max(0, 120 - Math.round(sekunden)) - fehler * 10);
