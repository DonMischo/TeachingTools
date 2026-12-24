/**
 * Farbsehschwächen nachgestellt: Matrizen von Machado, Oliveira & Fernandes (2009),
 * volle Stärke, gerechnet in linearem RGB.
 */
export type Sehart = "protan" | "deutan" | "tritan";

const MATRIX: Record<Sehart, number[][]> = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};

const LINEAR = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function srgb(l: number) {
  const c = Math.min(1, Math.max(0, l));
  return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
}

/** RGBA-Punkte, wie sie mit dieser Sehart ankommen; Alpha bleibt. */
export function simuliere(farben: Uint8ClampedArray, art: Sehart): Uint8ClampedArray {
  const m = MATRIX[art];
  const aus = new Uint8ClampedArray(farben);
  for (let i = 0; i < farben.length; i += 4) {
    const r = LINEAR[farben[i]], g = LINEAR[farben[i + 1]], b = LINEAR[farben[i + 2]];
    for (let k = 0; k < 3; k++) aus[i + k] = srgb(m[k][0] * r + m[k][1] * g + m[k][2] * b);
  }
  return aus;
}
