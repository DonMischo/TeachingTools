/** Feste Plätze der Seiten im Bild des Netzes (viewBox 640 × 440): je Thema ein Haufen, Waisen in den Ecken. */
import type { Seite } from "./typen";

export const BREITE = 640;
export const HOEHE = 440;

const MITTE: Record<string, [number, number]> = {
  ig: [175, 150], ta: [175, 150], mo: [500, 115], fa: [500, 325], bi: [165, 355], ma: [335, 235],
};
const ECKE: Record<string, [number, number]> = { "wa-igel": [35, 415], "wa-quiz": [605, 28] };

export function platziere(seiten: Seite[]): Map<string, { x: number; y: number }> {
  const ort = new Map<string, { x: number; y: number }>();
  const haufen = new Map<string, Seite[]>();
  for (const s of seiten) {
    if (ECKE[s.id]) { ort.set(s.id, { x: ECKE[s.id][0], y: ECKE[s.id][1] }); continue; }
    const k = s.id.slice(0, 2);
    haufen.set(MITTE[k] ? k : "ig", [...(haufen.get(MITTE[k] ? k : "ig") ?? []), s]);
  }
  for (const [k, liste] of haufen) {
    const [mx, my] = MITTE[k];
    // ig und ta teilen sich einen Haufen: das erste ist die Mitte, der Rest liegt auf zwei Ringen
    const ring = liste.slice(1);
    const innen = ring.slice(0, 6);
    const aussen = ring.slice(6);
    ort.set(liste[0].id, { x: mx, y: my });
    innen.forEach((s, i) => {
      const w = (2 * Math.PI * i) / innen.length - Math.PI / 2;
      ort.set(s.id, { x: mx + 52 * Math.cos(w), y: my + 52 * Math.sin(w) });
    });
    aussen.forEach((s, i) => {
      const w = (2 * Math.PI * (i + 0.5)) / aussen.length - Math.PI / 2;
      ort.set(s.id, { x: mx + 104 * Math.cos(w), y: my + 90 * Math.sin(w) });
    });
  }
  return ort;
}
