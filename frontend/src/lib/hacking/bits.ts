/** Bit-Schalter (Vorbild: Cisco Binary Game): Bits schalten, bis ihre Wertigkeiten die Zielzahl ergeben. */
import { ganz, type Zufall } from "./zufall";

export type Ziel = { breite: 4 | 8; zahl: number; hex: boolean };
export const ZEIT = 150;           // Sekunden für alle zwölf Zahlen
export const JE_STUFE = 4;

/** Wert eines Bitmusters (Index 0 = höchstes Bit). */
export const wert = (bits: boolean[]) => bits.reduce((n, b) => n * 2 + (b ? 1 : 0), 0);
export const wertigkeiten = (breite: number) => Array.from({ length: breite }, (_, i) => 2 ** (breite - 1 - i));
export const hex = (n: number) => `0x${n.toString(16).toUpperCase().padStart(2, "0")}`;
export const binaer = (n: number, breite: number) => n.toString(2).padStart(breite, "0");

/** Zwölf verschiedene Ziele: 4 × 4 Bit (1–15), 4 × 8 Bit (16–255), 4 × 8 Bit als Hexzahl. */
export function ziele(r: Zufall): Ziel[] {
  const aus: Ziel[] = [];
  const nimm = (breite: 4 | 8, lo: number, hi: number, h: boolean) => {
    const schon = new Set<number>();
    while (schon.size < JE_STUFE) schon.add(lo + ganz(r, hi - lo + 1));
    for (const zahl of schon) aus.push({ breite, zahl, hex: h });
  };
  nimm(4, 1, 15, false); nimm(8, 16, 255, false); nimm(8, 16, 255, true);
  return aus;
}

/** 10 je Zahl plus Bonus für übrige Sekunden (am Ende). */
export const punkte = (geloest: number, rest: number) => geloest * 10 + Math.max(0, Math.round(rest)) * 2;
