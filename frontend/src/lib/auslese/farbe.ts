/**
 * Gemeinsamer Farbraum für Rinde und Falter (OKLab): Nur wenn beide dieselbe Abbildung nutzen,
 * sieht ein Falter mit den Zahlen der Rinde auch so aus wie sie.
 */

const HELL_UNTEN = 0.2;
const HELL_SPANNE = 0.7;

/** OKLab [L, a, b] zu den Genwerten; ton läuft auf der Blau–Gelb-Achse. */
export function lab(hell: number, ton: number): [number, number, number] {
  const L = HELL_UNTEN + HELL_SPANNE * hell;
  const s = saettigung(L);
  return [L, (-0.008 + 0.036 * ton) * s, (-0.022 + 0.097 * ton) * s];
}

/** Sehr dunkle und sehr helle Töne wirken sonst bunt statt wie Rinde. */
export function saettigung(L: number): number {
  const d = (L - 0.55) / 0.38;
  return Math.max(0.35, 1 - 0.6 * d * d);
}

// Gammakurve als Tabelle: Math.pow je Pixel wäre für die Rinde zu langsam
const STUFEN = 4096;
const GAMMA = new Float32Array(STUFEN + 1);
for (let i = 0; i <= STUFEN; i++) {
  const c = i / STUFEN;
  GAMMA[i] = 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
}
const gamma = (c: number) => GAMMA[c <= 0 ? 0 : c >= 1 ? STUFEN : (c * STUFEN + 0.5) | 0];

/** Schreibt die sRGB-Farbe nach ziel[i..i+2], ohne ein Tupel anzulegen. */
export function labInBild(ziel: Uint8ClampedArray | Float32Array, i: number, L: number, a: number, b: number): void {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
  ziel[i] = gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  ziel[i + 1] = gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  ziel[i + 2] = gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
}

export function farbe(hell: number, ton: number): [number, number, number] {
  const [L, a, b] = lab(hell, ton);
  const z = new Float32Array(3);
  labInBild(z, 0, L, a, b);
  return [z[0], z[1], z[2]];
}

/** OKLab-Helligkeit 0..1 einer sRGB-Farbe (für Prüfungen). */
export function helligkeit(r: number, g: number, b: number): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
}
