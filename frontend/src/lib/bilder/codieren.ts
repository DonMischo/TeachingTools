/**
 * Bild ↔ Bitfolge nach einer Codierungsvorschrift (MBI Kl. 5/6: »Bilder nach einer vorgegebenen
 * Codierungsvorschrift in eine Bitfolge überführen und umgekehrt«).
 * Vorschrift = Breite + Bit je Pixel + Farbtabelle. Die Bilder sind 8 × 8 groß.
 */
export type Vorschrift = { breite: number; bit: 1 | 2; farben: string[]; namen: string[] };

export const VORSCHRIFT_1: Vorschrift = { breite: 8, bit: 1, farben: ["#ffffff", "#1f2937"], namen: ["weiß", "schwarz"] };
export const VORSCHRIFT_2: Vorschrift = {
  breite: 8, bit: 2, farben: ["#ffffff", "#ef4444", "#3b82f6", "#1f2937"], namen: ["weiß", "rot", "blau", "schwarz"],
};

/** Bildchen als Zeichenraster: Ziffer = Farbnummer. */
const BILDER_1: Record<string, string[]> = {
  Herz: ["00000000", "01100110", "11111111", "11111111", "11111111", "01111110", "00111100", "00011000"],
  Haus: ["00011000", "00111100", "01111110", "11111111", "01000010", "01011010", "01011010", "01111110"],
  Smiley: ["00111100", "01000010", "10100101", "10000001", "10100101", "10011001", "01000010", "00111100"],
  Pfeil: ["00010000", "00011000", "11111100", "11111110", "11111100", "00011000", "00010000", "00000000"],
  Geist: ["00111100", "01111110", "11011011", "11011011", "11111111", "11111111", "11111111", "10101010"],
  Baum: ["00011000", "00111100", "01111110", "00111100", "01111110", "11111111", "00011000", "00011000"],
  Fisch: ["00000000", "00011000", "10111100", "11111010", "11111110", "10111100", "00011000", "00000000"],
  Note: ["00001111", "00001001", "00001001", "00001001", "00001001", "01101001", "11101111", "11000110"],
};

const BILDER_2: Record<string, string[]> = {
  Pilz: ["00111100", "01121110", "11111211", "12111111", "00033000", "00033000", "00033000", "00000000"],
  Flagge: ["30000000", "31111000", "31111000", "32222000", "32222000", "30000000", "30000000", "30000000"],
  Kirsche: ["00000033", "00000300", "00003000", "00030300", "01103011", "11110111", "11110111", "01100110"],
  Tropfen: ["00022000", "00022000", "00222200", "02222220", "02202220", "02220220", "00222200", "00000000"],
};

export type Aufgabe = { name: string; vorschrift: Vorschrift; pixel: number[] };

const zuPixel = (zeilen: string[]) => zeilen.join("").split("").map(Number);

export const AUFGABEN: Aufgabe[] = [
  ...Object.entries(BILDER_1).map(([name, z]) => ({ name, vorschrift: VORSCHRIFT_1, pixel: zuPixel(z) })),
  ...Object.entries(BILDER_2).map(([name, z]) => ({ name, vorschrift: VORSCHRIFT_2, pixel: zuPixel(z) })),
];

/** Pixel → Bitfolge, je Bildzeile eine Zeile Text. */
export function zuBits(pixel: number[], v: Vorschrift): string[] {
  const zeilen: string[] = [];
  for (let y = 0; y * v.breite < pixel.length; y++) {
    zeilen.push(pixel.slice(y * v.breite, (y + 1) * v.breite).map(p => p.toString(2).padStart(v.bit, "0")).join(v.bit === 2 ? " " : ""));
  }
  return zeilen;
}

/** Bitfolge (Leerzeichen und Umbrüche egal) → Pixel; fehlende Bits bleiben weg. */
export function ausBits(text: string, v: Vorschrift): number[] {
  const bits = text.replace(/[^01]/g, "");
  const out: number[] = [];
  for (let i = 0; i + v.bit <= bits.length; i += v.bit) out.push(parseInt(bits.slice(i, i + v.bit), 2));
  return out;
}

export const gleich = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Geheimbild (8 × 8, 2 Bit) als 32 Hex-Ziffern: je Ziffer 4 Bit = 2 Pixel. */
export function zuHex(pixel: number[]): string {
  const bits = pixel.map(p => p.toString(2).padStart(2, "0")).join("");
  let s = "";
  for (let i = 0; i < bits.length; i += 4) s += parseInt(bits.slice(i, i + 4), 2).toString(16).toUpperCase();
  return s.match(/.{1,4}/g)!.join(" ");
}

export function ausHex(text: string): number[] | null {
  const h = text.replace(/[^0-9a-fA-F]/g, "");
  if (h.length !== 32) return null;
  const bits = [...h].map(c => parseInt(c, 16).toString(2).padStart(4, "0")).join("");
  return ausBits(bits, VORSCHRIFT_2);
}
