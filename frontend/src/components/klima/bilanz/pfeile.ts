/** Wo die neun Pfeile und ihre Zahlen auf der Bühne sitzen. Reine Rechnung, damit man sie prüfen kann. */
import type { Fluesse } from "@/lib/klima/haushalt";
import { z } from "@/lib/bausteine/zahlen";

export type Art = "licht" | "waerme" | "luft";
export type Pfeil = {
  id: string; name: string; art: Art; wert: number;
  x0: number; y0: number; x1: number; y1: number; breite: number;
};
export type Schild = { id: string; text: string; x: number; y: number; b: number; h: number };

/** Höhen als Anteil der Bühne */
export const BODEN = 0.74, WOLKE = 0.36, RAUM = 0.2;

type Lage = [id: string, name: string, art: Art, wert: (f: Fluesse) => number, x0: number, y0: number, x1: number, y1: number, schildY: number];
const LAGEN: Lage[] = [
  ["sonne", "Sonnenlicht kommt an", "licht", f => f.sonne, 0.13, 0.05, 0.19, WOLKE, 0.11],
  ["zurueckLuft", "Wolken und Luft werfen zurück", "licht", f => f.zurueckLuft, 0.25, WOLKE, 0.29, 0.04, 0.22],
  ["bodenNimmt", "Der Boden nimmt auf", "licht", f => f.bodenNimmt, 0.19, 0.4, 0.21, BODEN + 0.03, 0.62],
  ["zurueckBoden", "Der Boden wirft zurück", "licht", f => f.zurueckBoden, 0.33, BODEN + 0.02, 0.38, 0.04, 0.12],
  ["verdunstung", "Verdunstung und warme Luft", "luft", f => f.verdunstung + f.luftWarm, 0.45, BODEN, 0.45, 0.42, 0.66],
  ["bodenStrahlt", "Der Boden strahlt Wärme ab", "waerme", f => f.bodenStrahlt, 0.56, BODEN + 0.02, 0.56, 0.4, 0.56],
  ["durchFenster", "Direkt ins All", "waerme", f => f.durchFenster, 0.66, BODEN, 0.66, 0.04, 0.13],
  ["insAll", "Insgesamt ins All", "waerme", f => f.insAll, 0.78, 0.34, 0.78, 0.04, 0.23],
  ["gegen", "Gegenstrahlung zum Boden", "waerme", f => f.gegen, 0.88, 0.38, 0.88, BODEN + 0.03, 0.6],
];

export const schriftGroesse = (b: number) => (b < 500 ? 10 : 13);

export function pfeile(f: Fluesse, b: number, h: number): { pfeile: Pfeil[]; schilder: Schild[] } {
  const k = (b * 0.075) / 400, s = schriftGroesse(b), sh = s + 7;
  const breit = (text: string) => text.length * s * 0.62 + 10;
  const liste: Pfeil[] = [], schilder: Schild[] = [];
  for (const [id, name, art, wert, x0, y0, x1, y1, sy] of LAGEN) {
    const w = wert(f);
    if (w < 0.5) continue;
    liste.push({ id, name, art, wert: w, x0: x0 * b, y0: y0 * h, x1: x1 * b, y1: y1 * h, breite: Math.max(2, Math.min(b * 0.085, w * k)) });
    const text = z(w, 0), anteil = (sy - y0) / (y1 - y0);
    schilder.push({ id, text, x: (x0 + (x1 - x0) * anteil) * b, y: sy * h, b: breit(text), h: sh });
  }
  // Was die Luft vom Sonnenlicht aufnimmt, steht als Schild in der Luft (kein zehnter Pfeil).
  const luft = `Luft +${z(f.luftNimmt, 0)}`;
  schilder.push({ id: "luftNimmt", text: luft, x: Math.max(breit(luft) / 2 + 2, 0.09 * b), y: 0.49 * h, b: breit(luft), h: sh });
  return { pfeile: liste, schilder };
}
