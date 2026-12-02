/**
 * Scale2x (EPX): verdoppelt ein Pixelbild und glättet dabei Treppen an
 * Schrägen, ohne neue Farben zu erfinden. Zweimal angewandt = 4-fach.
 * Arbeitet auf 32-Bit-Pixeln (eine Farbe = eine Zahl).
 */
export function scale2x(quelle: Uint32Array, b: number, h: number): Uint32Array {
  const ziel = new Uint32Array(b * 2 * h * 2);
  const zb = b * 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < b; x++) {
      const p = quelle[y * b + x];
      const a = y > 0 ? quelle[(y - 1) * b + x] : p;          // oben
      const r = x < b - 1 ? quelle[y * b + x + 1] : p;        // rechts
      const l = x > 0 ? quelle[y * b + x - 1] : p;            // links
      const u = y < h - 1 ? quelle[(y + 1) * b + x] : p;      // unten
      const i = y * 2 * zb + x * 2;
      ziel[i] = l === a && l !== u && a !== r ? a : p;
      ziel[i + 1] = a === r && a !== l && r !== u ? r : p;
      ziel[i + zb] = u === l && u !== r && l !== a ? l : p;
      ziel[i + zb + 1] = r === u && r !== a && u !== l ? u : p;
    }
  }
  return ziel;
}

/** Faktor 1, 2 oder 4: so oft verdoppeln. */
export function hochskalieren(quelle: Uint32Array, b: number, h: number, faktor: 1 | 2 | 4): Uint32Array {
  let bild = quelle;
  let bb = b;
  let hh = h;
  for (let f = 1; f < faktor; f *= 2) {
    bild = scale2x(bild, bb, hh);
    bb *= 2;
    hh *= 2;
  }
  return bild;
}
