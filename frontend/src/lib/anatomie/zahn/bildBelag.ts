/** Die Nahaufnahme zum Blatt »Zahn«: Speichel, Belag mit Bakterien und Schmelz, in den Säure Grübchen frisst. */
import { klemme, Maler, setze, straehnen, T, band, zellen, Z, zufall } from "../auge/formen";
import { tupfe } from "../stil";
import type { PixelBild } from "../typen";
import { klecks, kopie, pixel } from "../verdauung/malen";
import { KRITISCH, type Minute } from "./saeure";

const B = 260, H = 180;
/** Oberfläche des Schmelzes und Oberkante des Belags an der Stelle x */
const SCHMELZ = (x: number) => 126 + Math.round(1.5 * Math.sin(x / 23) + Math.sin(x / 7));
const BELAG = (x: number, duenn: boolean) => (duenn ? 106 : 66) + Math.round((duenn ? 3 : 7) * Math.sin(x / 19 + 1) + 3 * Math.sin(x / 6.5));
/** Hier entstehen die Grübchen [x, halbe Breite] */
const GRUBEN = [[26, 13], [68, 9], [108, 15], [156, 10], [196, 14], [237, 11]];
/** Bakterien [x, Tiefe im Belag 0…1, Stäbchen?, Neigung] */
const KEIME = Array.from({ length: 34 }, (_, i) => [8 + (i % 17) * 15.2 + 7 * zufall(i, 1), 0.14 + (i < 17 ? 0 : 0.42) + 0.3 * zufall(i, 2), zufall(i, 3) < 0.55 ? 1 : 0, zufall(i, 4) * 3]);

export function zeichneBelag(duenn: boolean): PixelBild {
  const keime = KEIME.filter((_, i) => !duenn || i % 3 === 0).map(([x, t, stab, w]) => {
    const y = BELAG(x, duenn) + 4 + t * (SCHMELZ(x) - BELAG(x, duenn) - 8);
    const dx = stab ? 6 * Math.cos(w) : 0.1, dy = stab ? 4 * Math.sin(w) : 0;
    return band([[x - dx, y - dy, stab ? 3.2 : 3.8], [x + dx, y + dy, stab ? 3.2 : 3.8]], false);
  });
  const m = new Maler(B, H, 1, 0, 0);
  m.male((x, y) => {
    for (const k of keime) if (k(x, y)) return setze("bacteria", "kern", 0.6 - 0.35 * T.v * (T.nx + T.ny > 0 ? 1 : -1) - 0.2 * T.v * T.v, 4);
    const s = SCHMELZ(x);
    if (y >= s) {
      // Kristallstäbchen, leicht geschwungen, mit dunklen Fugen
      const quer = (x + 5 * Math.sin(y / 17) + (y - s) * 0.18) / 7, fuge = quer - Math.floor(quer) < 0.2;
      return setze("enamelum", "lederhaut", (fuge ? 0.38 : 0.72) + 0.22 * straehnen(y, x, 7, 11, 4) - (y - s) / 260 + (y - s < 3 ? 0.2 : 0), 3);
    }
    if (y >= BELAG(x, duenn)) {
      zellen(x, y, 8);
      return setze("biofilm-dentalis", "speicheldruese", 0.66 + 0.25 * (Z.h - 0.5) + (Z.d2 - Z.d1 < 1.2 ? -0.14 : 0) - (y - BELAG(x, duenn) < 3 ? -0.2 : 0), 2);
    }
    return setze("saliva", "liquor", 0.08 + 0.26 * klemme(1 - y / 110) + 0.16 * straehnen(x + 6 * Math.sin(y / 11), y, 5, 34, 7), 1);
  });
  return m.fertig([], ["saliva"]);
}

/**
 * Bewegtes auf dem Standbild, allein aus Uhrzeit und Modellwerten: Zucker von oben, Säure aus den Bakterien,
 * Kalzium aus dem Schmelz (unter 5,5) oder zurück hinein (darüber, solange etwas fehlt).
 */
export function mitBelag(grund: PixelBild, t: number, m: Minute): PixelBild {
  const b = kopie(grund);
  // Grübchen: je weniger Mineral, desto tiefer (nur umgefärbt)
  const fehlt = 100 - m.mineral, tief = Math.min(7, fehlt * 0.4);
  for (const [mitte, weit] of GRUBEN) for (let x = mitte - weit; x <= mitte + weit; x++) {
    if (x < 0 || x >= B) continue;
    const d = Math.round(tief * (1 - ((x - mitte) / weit) ** 2) * (0.75 + 0.5 * zufall(mitte, 9))), s = SCHMELZ(x);
    for (let k = 0; k < d; k++) tupfe(b.farben, (s + k) * B + x, "lederhaut", k >= d - 1 ? 4 : k === 0 ? 0 : 1);
  }
  if (m.zucker) for (let i = 0; i < 16; i++) {
    const weg = (t / 26 + zufall(i, 11)) % 1, x = 10 + i * 16 + 6 * Math.sin(t / 7 + i);
    klecks(b, x, 6 + weg * (BELAG(x, m.duenn) + 4), 5, "zahn", "sechseck");
  }
  const sauer = Math.round(klemme((6.7 - m.ph) / 2.2) * 30);
  for (let i = 0; i < sauer; i++) {
    const [kx, kt] = KEIME[(i * (m.duenn ? 3 : 7)) % (m.duenn ? 33 : 34)];
    const von = BELAG(kx, m.duenn) + 4 + kt * (SCHMELZ(kx) - BELAG(kx, m.duenn) - 8), weg = (t / 17 + zufall(i, 12)) % 1;
    klecks(b, kx + 8 * (zufall(i, 13) - 0.5) * (1 + weg), von + weg * (SCHMELZ(kx) - 2 - von), 3, "arterie", "raute");
  }
  const loest = m.ph < KRITISCH, zurueck = !loest && fehlt > 0.3;
  if (loest || zurueck) for (let i = 0; i < 18; i++) {
    const [mitte, weit] = GRUBEN[i % GRUBEN.length], weg = (t / 23 + zufall(i, 14)) % 1;
    const x = mitte + (zufall(i, 15) - 0.5) * weit * (loest ? 1 + 2 * weg : 3 - 2 * weg), boden = SCHMELZ(mitte) + tief * 0.6;
    const y = loest ? boden - weg * 80 : boden - 84 + weg * 82;
    klecks(b, x, y, 3, "vene");
    pixel(b, x - 1, y - 1, "vene", 5);
  }
  return b;
}

export type Bildchen = "zucker" | "saeure" | "kalzium";
/** Ein Zeichen für die Legende, so wie es im Bild fliegt. */
export function zeichen(art: Bildchen): PixelBild {
  const b: PixelBild = { breite: 13, hoehe: 13, ids: new Uint16Array(169), teile: [], farben: new Uint8ClampedArray(169 * 4) };
  if (art === "zucker") klecks(b, 6, 6, 4.5, "zahn", "sechseck");
  else if (art === "saeure") klecks(b, 6, 6, 4, "arterie", "raute");
  else klecks(b, 6, 6, 4, "vene");
  return b;
}
