/** Mitlaufende Druckkurve (mmHg) als Pixelbild: linke Kammer rot, Aorta hell. */
import { tupfe } from "../stil";
import type { PixelBild } from "../typen";
import { dauern, phase } from "./schlag";

export const KB = 260, KH = 96;
const LINKS = 22, OBEN = 6, UNTEN = 88;
export const yVon = (mmHg: number) => Math.round(UNTEN - (mmHg / 130) * (UNTEN - OBEN));

/** 3 × 5 Punkte je Ziffer, zeilenweise. */
const ZIFFERN = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001",
  "111100111001111", "111100111101111", "111001001001001", "111101111101111", "111101111001111"];

export function zeichneKurve(zeit: number, hf: number): PixelBild {
  const farben = new Uint8ClampedArray(KB * KH * 4);
  const punkt = (x: number, y: number, rampe: Parameters<typeof tupfe>[2], ton: number) => {
    if (x >= 0 && y >= 0 && x < KB && y < KH) tupfe(farben, y * KB + x, rampe, ton);
  };
  for (const wert of [0, 40, 80, 120]) {
    const y = yVon(wert);
    for (let x = LINKS; x < KB; x += 3) punkt(x, y, "pupille", 5);
    String(wert).split("").reverse().forEach((z, n) => {
      for (let i = 0; i < 15; i++) if (ZIFFERN[+z][i] === "1") punkt(LINKS - 7 - n * 4 + (i % 3), y - 2 + Math.floor(i / 3), "lederhaut", 3);
    });
  }
  for (let y = OBEN; y <= UNTEN; y++) punkt(LINKS - 2, y, "lederhaut", 1);
  // Zwei Herzschläge nebeneinander
  const d = dauern(hf).gesamt, weit = KB - LINKS;
  const linie = (nimm: "druckKammer" | "druckAorta", rampe: "arterie" | "linse", ton: number) => {
    let vorher: number | null = null;
    for (let x = 0; x < weit; x++) {
      const y = yVon(phase((x / weit) * 2 * d, hf)[nimm]);
      for (let k = Math.min(y, vorher ?? y); k <= Math.max(y, vorher ?? y); k++) { punkt(LINKS + x, k, rampe, ton); punkt(LINKS + x, k + 1, rampe, ton - 1); }
      vorher = y;
    }
  };
  linie("druckAorta", "linse", 4);
  linie("druckKammer", "arterie", 4);
  const x = LINKS + Math.round(((((zeit % d) + d) % d) / (2 * d)) * weit);
  for (let y = OBEN; y <= UNTEN; y++) punkt(x, y, "klappe", 4);
  return { breite: KB, hoehe: KH, ids: new Uint16Array(KB * KH), teile: [], farben };
}
