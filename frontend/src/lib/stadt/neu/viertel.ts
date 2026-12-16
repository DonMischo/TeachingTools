/**
 * Straßenplan und Parzellen. Die Stadt wird nicht Haus für Haus in freie Lücken gesetzt, sondern das Land zwischen
 * den geplanten Straßen wird vorab vollständig in Parzellen geteilt: jedes bebaubare Feld gehört zu genau einer
 * Parzelle (Haus plus Garten). Lücken kann es so nicht geben; Straßen erscheinen erst, wenn daneben jemand wohnt.
 */
import { perlin } from "@/lib/gelaende/rauschen";

export interface Kasten { i: number; j: number; w: number; h: number }

export interface Parzelle {
  /** kleinstes Feld der Parzelle — bleibt gleich, solange sich ihr Block nicht ändert */
  id: number;
  felder: number[];
  /** angrenzende Straßenfelder */
  front: number[];
  /** Hausplatz: größtes Rechteck an der Straße, höchstens 3 × 3; der Rest ist Hof und Garten */
  haus: Kasten;
  x: number;
  y: number;
}

/** Abstand der Gassen (Zeilen) und Querstraßen in Feldern */
export const ZEILE = 7, QUER = 11;

/**
 * Geplante Straßen um den Ursprung (die Ecke des Marktrings): leicht geschwungene Zeilen, versetzte Querstraßen.
 */
export function strassenPlan(n: number, seed: number, oi: number, oj: number, radius: number): Uint8Array {
  const r = perlin(seed + 41);
  const plan = new Uint8Array(n * n);
  const welle = (k: number, i: number) => (k === 0 || k === 1 ? 0 : Math.round(r(k * 3.7 + 0.5, (i - oi) / 23 + 0.31) * 2.2));
  const zeile = (k: number, i: number) => oj + k * ZEILE - (k > 0 ? 1 : 0) + welle(k, i);
  const kMax = Math.ceil(radius / ZEILE);
  const i0 = Math.max(1, oi - radius), i1 = Math.min(n - 2, oi + radius);
  const setze = (i: number, j: number) => {
    if (i >= 0 && j >= 0 && i < n && j < n && (i - oi) ** 2 + (j - oj) ** 2 <= radius * radius) plan[j * n + i] = 1;
  };
  for (let k = -kMax; k <= kMax; k++) {
    for (let i = i0; i <= i1; i++) {
      const a = zeile(k, i), b = zeile(k, i - 1);
      for (let j = Math.min(a, b); j <= Math.max(a, b); j++) setze(i, j);
      // Querstraßen dieses Bandes (zwischen Zeile k und k + 1), von Band zu Band versetzt
      const versatz = k === 0 ? 0 : Math.round((r(k * 5.3 + 0.2, 0.7) + 0.5) * QUER);
      if ((((i - oi - versatz) % QUER) + QUER) % QUER === 0)
        for (let j = a + 1; j < zeile(k + 1, i); j++) setze(i, j);
    }
  }
  return plan;
}

const nachbarn = (n: number, k: number) => [k % n > 0 ? k - 1 : -1, k % n < n - 1 ? k + 1 : -1, k - n, k + n].filter(x => x >= 0 && x < n * n);

/**
 * Teilt alle bebaubaren Felder zwischen den Straßen in Parzellen. `bauland(k)` sagt, ob ein Feld bebaubar ist,
 * `strasse` ist der Plan samt der Ringe um die Gebäude.
 */
export function teileParzellen(n: number, strasse: Uint8Array, bauland: (k: number) => boolean): Parzelle[] {
  const frei = (k: number) => !strasse[k] && bauland(k);
  const gesehen = new Uint8Array(n * n), aus: Parzelle[] = [];
  for (let start = 0; start < n * n; start++) {
    if (gesehen[start] || !frei(start)) continue;
    // ein Block = zusammenhängende Felder zwischen Straßen und Hindernissen
    const block = [start];
    gesehen[start] = 1;
    for (let q = 0; q < block.length; q++) for (const nb of nachbarn(n, block[q])) if (!gesehen[nb] && frei(nb)) { gesehen[nb] = 1; block.push(nb); }
    teileBlock(n, strasse, block, aus);
  }
  return aus;
}

function teileBlock(n: number, strasse: Uint8Array, block: number[], aus: Parzelle[]) {
  let i0 = n, i1 = 0;
  for (const k of block) { const i = k % n; if (i < i0) i0 = i; if (i > i1) i1 = i; }
  const breite = i1 - i0 + 1, spalten = Math.max(1, Math.round(breite / 3));
  // Seite: liegt die nächste Straße oben oder unten? (so stehen die Häuser Rücken an Rücken)
  const weg = (k: number, d: number) => { for (let s = 1; s <= ZEILE + 3; s++) { const x = k + d * s * n; if (x < 0 || x >= n * n) return 99; if (strasse[x]) return s; } return 99; };
  const gruppe = new Map<number, number>();
  const felder = new Map<number, number[]>();
  for (const k of block) {
    const spalte = Math.floor(((k % n) - i0) * spalten / breite);
    const seite = weg(k, -1) <= weg(k, 1) ? 0 : 1;
    const g = spalte * 2 + seite;
    gruppe.set(k, g);
    let l = felder.get(g);
    if (!l) felder.set(g, l = []);
    l.push(k);
  }
  const hatFront = (l: number[]) => l.some(k => nachbarn(n, k).some(x => strasse[x]));
  // zu kleine oder von der Straße abgeschnittene Stücke schlagen sich dem Nachbarn zu, mit dem sie die längste Grenze teilen
  for (let runde = 0; runde < 6; runde++) {
    let geaendert = false;
    for (const [g, l] of [...felder]) {
      if (l.length >= 6 && hatFront(l)) continue;
      const grenze = new Map<number, number>();
      for (const k of l) for (const nb of nachbarn(n, k)) { const h = gruppe.get(nb); if (h !== undefined && h !== g) grenze.set(h, (grenze.get(h) ?? 0) + 1); }
      const ziel = [...grenze].sort((a, b) => Number(hatFront(felder.get(b[0])!)) - Number(hatFront(felder.get(a[0])!)) || b[1] - a[1])[0];
      if (!ziel) continue;
      for (const k of l) gruppe.set(k, ziel[0]);
      felder.get(ziel[0])!.push(...l);
      felder.delete(g);
      geaendert = true;
    }
    if (!geaendert) break;
  }
  for (const l of felder.values()) {
    l.sort((a, b) => a - b);
    const front = new Set<number>();
    for (const k of l) for (const nb of nachbarn(n, k)) if (strasse[nb]) front.add(nb);
    // ohne Straße bleibt es eine Wiese im Blockinneren
    if (!front.size) continue;
    const haus = hausplatz(n, l, front);
    aus.push({ id: l[0], felder: l, front: [...front], haus, x: haus.i + haus.w / 2, y: haus.j + haus.h / 2 });
  }
}

/** größtes Rechteck bis 3 × 3 aus Feldern der Parzelle, das an der Straße liegt */
function hausplatz(n: number, felder: number[], front: Set<number>): Kasten {
  const da = new Set(felder);
  let best: Kasten = { i: felder[0] % n, j: Math.floor(felder[0] / n), w: 1, h: 1 }, wert = -1;
  for (const k of felder) for (let w = 3; w >= 1; w--) for (let h = 3; h >= 1; h--) {
    const i = k % n, j = Math.floor(k / n);
    if (i + w > n) continue;
    let ganz = true, anStrasse = 0;
    for (let y = j; y < j + h && ganz; y++) for (let x = i; x < i + w; x++) {
      const z = y * n + x;
      if (!da.has(z)) { ganz = false; break; }
      if (front.has(z - n) || front.has(z + n)) anStrasse += 2;
      else if (front.has(z - 1) || front.has(z + 1)) anStrasse += 1;
    }
    if (!ganz) continue;
    const v = w * h * 10 + anStrasse + w;
    if (v > wert) { wert = v; best = { i, j, w, h }; }
  }
  return best;
}
