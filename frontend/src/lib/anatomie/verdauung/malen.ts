/** Kleine Helfer der Verdauungsbilder: bewegliche Kleckse, Tröpfchen und Bausteine direkt in die Farben tupfen. */
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";

/** Eine Kopie des Standbilds, auf die Bewegliches gesetzt werden kann. Die Nummern bleiben, wie sie sind. */
export const kopie = (b: PixelBild): PixelBild => ({ ...b, farben: b.farben.slice() });

export function pixel(b: PixelBild, x: number, y: number, rampe: Rampenname, stufe: number) {
  const i = Math.round(x), j = Math.round(y);
  if (i >= 0 && j >= 0 && i < b.breite && j < b.hoehe) tupfe(b.farben, j * b.breite + i, rampe, stufe);
}

/** Ecken je Form in Einheiten des Halbmessers; `null` ist ein Kreis. */
const FORMEN = {
  kreis: null,
  sechseck: [[1.15, 0], [0.58, 1], [-0.58, 1], [-1.15, 0], [-0.58, -1], [0.58, -1]],
  quadrat: [[-0.92, -0.92], [0.92, -0.92], [0.92, 0.92], [-0.92, 0.92]],
  dreieck: [[0, -1.25], [1.2, 0.9], [-1.2, 0.9]],
  raute: [[0, -1.35], [1.1, 0], [0, 1.35], [-1.1, 0]],
  fuenfeck: [[0, -1.2], [1.14, -0.37], [0.7, 0.97], [-0.7, 0.97], [-1.14, -0.37]],
  kreuz: [[-0.45, -1.2], [0.45, -1.2], [0.45, -0.45], [1.2, -0.45], [1.2, 0.45], [0.45, 0.45], [0.45, 1.2], [-0.45, 1.2], [-0.45, 0.45], [-1.2, 0.45], [-1.2, -0.45], [-0.45, -0.45]],
} as const;
export type Form = keyof typeof FORMEN;

function drin(p: readonly (readonly [number, number])[], x: number, y: number) {
  let an = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[i], [bx, by] = p[j];
    if ((ay > y) !== (by > y) && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) an = !an;
  }
  return an;
}

/** Ein gewölbtes Stück mit dunklem Rand und Glanz oben links; `ry` macht es flach. */
export function klecks(b: PixelBild, cx: number, cy: number, r: number, rampe: Rampenname, form: Form = "kreis", ry = r) {
  const ecken = FORMEN[form];
  const innen = (dx: number, dy: number) => (ecken ? drin(ecken, dx / r, dy / ry) : (dx / r) ** 2 + (dy / ry) ** 2 <= 1.08);
  const gross = Math.ceil(Math.max(r, ry) * 1.4), mx = Math.round(cx), my = Math.round(cy);
  for (let dy = -gross; dy <= gross; dy++) for (let dx = -gross; dx <= gross; dx++) {
    if (!innen(dx, dy)) continue;
    const rand = !innen(dx - 1, dy) || !innen(dx + 1, dy) || !innen(dx, dy - 1) || !innen(dx, dy + 1);
    const hell = (dx / r) * -0.5 + (dy / ry) * -0.6;
    const stufe = rand ? (r < 3 ? 1 : 0) : hell > 0.45 ? 5 : hell > 0.1 ? 4 : hell > -0.35 ? 3 : 2;
    pixel(b, mx + dx, my + dy, rampe, stufe);
  }
}
