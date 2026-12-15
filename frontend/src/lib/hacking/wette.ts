/**
 * Knoten-Wette (Vorbild: Hacken in System Shock 2): Jeder Knoten gelingt mit einer Wahrscheinlichkeit.
 * Ziel ist ein zusammenhängender Weg eigener Knoten von der linken zur rechten Spalte.
 * Die beste Weg-Chance (Produkt der Wahrscheinlichkeiten) rechnet ein Dijkstra über −log p.
 */
import { ganz, type Zufall } from "./zufall";

export type Knoten = { p: number; alarm: boolean };
export type Zustand = "frei" | "meins" | "gesperrt";
export type Brett = { w: number; h: number; knoten: Knoten[] };
export const GROESSEN: [number, number][] = [[5, 4], [6, 4], [7, 5]];
export const MAX_ALARM = 2;

export function erzeuge(r: Zufall, w: number, h: number): Brett {
  const knoten = Array.from({ length: w * h }, () => {
    const p = (10 + ganz(r, 9)) * 0.05; // 0,50 … 0,90
    return { p: Math.round(p * 100) / 100, alarm: r() < 0.18 };
  });
  return { w, h, knoten };
}

const nachbarn = (i: number, w: number, h: number) => {
  const x = i % w, y = Math.floor(i / w), n: number[] = [];
  if (x > 0) n.push(i - 1);
  if (x < w - 1) n.push(i + 1);
  if (y > 0) n.push(i - w);
  if (y < h - 1) n.push(i + w);
  return n;
};

/** Klickbar: frei und (in der linken Spalte oder neben einem eigenen Knoten). */
export const klickbar = (b: Brett, z: Zustand[], i: number) =>
  z[i] === "frei" && (i % b.w === 0 || nachbarn(i, b.w, b.h).some(n => z[n] === "meins"));

/** Gibt es einen Weg eigener Knoten von links nach rechts? */
export function durch(b: Brett, z: Zustand[]): boolean {
  const offen = [...Array(b.h).keys()].map(y => y * b.w).filter(i => z[i] === "meins");
  const gesehen = new Set(offen);
  while (offen.length) {
    const i = offen.pop()!;
    if (i % b.w === b.w - 1) return true;
    for (const n of nachbarn(i, b.w, b.h)) if (z[n] === "meins" && !gesehen.has(n)) { gesehen.add(n); offen.push(n); }
  }
  return false;
}

/** Bester Weg (höchste Erfolgschance) über freie und eigene Knoten; eigene zählen mit p = 1. */
export function besterWeg(b: Brett, z: Zustand[]): { chance: number; pfad: number[] } {
  const kosten = (i: number) => (z[i] === "meins" ? 0 : -Math.log(b.knoten[i].p));
  const dist = new Map<number, number>(), vor = new Map<number, number>(), offen = new Set<number>();
  for (let y = 0; y < b.h; y++) { const i = y * b.w; if (z[i] !== "gesperrt") { dist.set(i, kosten(i)); offen.add(i); } }
  let ziel = -1;
  while (offen.size) {
    let k = -1, best = Infinity;
    for (const o of offen) { const d = dist.get(o)!; if (d < best) { best = d; k = o; } }
    offen.delete(k);
    if (k % b.w === b.w - 1) { ziel = k; break; }
    for (const n of nachbarn(k, b.w, b.h)) {
      if (z[n] === "gesperrt") continue;
      const d = best + kosten(n);
      if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); vor.set(n, k); offen.add(n); }
    }
  }
  if (ziel < 0) return { chance: 0, pfad: [] };
  const pfad: number[] = [];
  for (let k: number | undefined = ziel; k !== undefined; k = vor.get(k)) pfad.unshift(k);
  return { chance: Math.exp(-dist.get(ziel)!), pfad };
}

export const punkteBrett = (stufe: number, fehl: number, alarm: number) => Math.max(30, 100 + stufe * 30 - fehl * 10 - alarm * 20);
