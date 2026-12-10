/** Nadel-Hack (Vorbild BioShock 2): Eine Nadel pendelt über eine Leiste, man stoppt sie in der grünen Zone. */
import { ganz, type Zufall } from "./zufall";

export type Art = "gruen" | "blau" | "rot";
export type Zone = { von: number; bis: number; art: Art };
export const RUNDEN = 5;
export const MAX_ALARM = 2;

/** Zonen der Runde (Leiste 0..1): grün mit blauem Kern, dazu rote Störzonen. Je Runde schmaler und schneller. */
export function erzeuge(r: Zufall, runde: number): Zone[] {
  const breite = Math.max(0.1, 0.24 - runde * 0.03);
  const von = 0.12 + r() * (0.76 - breite);
  const zonen: Zone[] = [{ von, bis: von + breite, art: "gruen" }];
  const kern = breite * 0.34;
  zonen.push({ von: von + (breite - kern) / 2, bis: von + (breite + kern) / 2, art: "blau" });
  const rote = 1 + Math.min(2, Math.floor(runde / 2));
  for (let i = 0; i < rote; i++) {
    for (let versuch = 0; versuch < 20; versuch++) {
      const w = 0.05 + r() * 0.05, v = r() * (1 - w);
      if (zonen.every(z => v + w < z.von - 0.02 || v > z.bis + 0.02)) { zonen.push({ von: v, bis: v + w, art: "rot" }); break; }
    }
  }
  return zonen;
}

export const tempo = (runde: number) => 0.55 + runde * 0.18;

/** Nadelstellung 0..1 zur Zeit t (Dreieckswelle, hin und her). */
export function position(t: number, tempoWert: number): number {
  const x = (t * tempoWert) % 2;
  return x <= 1 ? x : 2 - x;
}

export function treffer(zonen: Zone[], pos: number): Art | "nichts" {
  const z = zonen.filter(q => pos >= q.von && pos <= q.bis);
  // Blau liegt in Grün, Rot nie darin
  return (z.find(q => q.art === "blau") ?? z.find(q => q.art === "rot") ?? z.find(q => q.art === "gruen"))?.art ?? "nichts";
}

export const punkteFuer = (art: Art | "nichts", runde: number) => (art === "blau" ? 160 : art === "gruen" ? 100 : 0) + (art === "blau" || art === "gruen" ? runde * 20 : 0);

export const startPos = (r: Zufall) => ganz(r, 100) / 100;
