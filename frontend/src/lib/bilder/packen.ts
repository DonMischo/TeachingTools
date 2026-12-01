/**
 * Packverfahren zum Zusehen: Wörterbuch (LZW, wie in GIF; PNG nutzt eine Verwandte davon) Schritt für
 * Schritt und der »Augen-Trick« von JPG (Farbe gröber speichern als Helligkeit).
 */
import { neuesRaster, type Raster } from "./raster";

export type LzwSchritt = { gelesen: string; puffer: string; ausgabe?: { code: number; text: string }; neu?: { code: number; text: string } };

/** LZW über Zeichen: Das Wörterbuch startet mit allen vorkommenden Zeichen (Codes ab 1). */
export function lzwSchritte(text: string): { start: string[]; schritte: LzwSchritt[]; codes: number[] } {
  const start = [...new Set(text)].sort();
  const buch = new Map(start.map((c, i) => [c, i + 1]));
  const schritte: LzwSchritt[] = [], codes: number[] = [];
  let w = "";
  for (const c of text) {
    if (buch.has(w + c)) { w += c; schritte.push({ gelesen: c, puffer: w }); continue; }
    const code = buch.get(w)!, neuCode = buch.size + 1;
    codes.push(code);
    buch.set(w + c, neuCode);
    schritte.push({ gelesen: c, puffer: c, ausgabe: { code, text: w }, neu: { code: neuCode, text: w + c } });
    w = c;
  }
  if (w) { const code = buch.get(w)!; codes.push(code); schritte.push({ gelesen: "", puffer: "", ausgabe: { code, text: w } }); }
  return { start, schritte, codes };
}

/**
 * Helligkeit oder Farbe `faktor`-fach gröber (Blockmittel), das andere bleibt fein.
 * Zeigt, warum JPG die Farbe nur halb so fein speichert: Das Auge merkt es kaum.
 */
export function kanalGrob(r: Raster, faktor: number, was: "farbe" | "hell"): Raster {
  const { w, h } = r, n = w * h;
  const Y = new Float32Array(n), Cb = new Float32Array(n), Cr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const R = r.d[i * 4], G = r.d[i * 4 + 1], B = r.d[i * 4 + 2];
    Y[i] = 0.299 * R + 0.587 * G + 0.114 * B;
    Cb[i] = -0.168736 * R - 0.331264 * G + 0.5 * B;
    Cr[i] = 0.5 * R - 0.418688 * G - 0.081312 * B;
  }
  const grob = (k: Float32Array) => {
    for (let by = 0; by < h; by += faktor) for (let bx = 0; bx < w; bx += faktor) {
      let s = 0, c = 0;
      for (let y = by; y < Math.min(h, by + faktor); y++) for (let x = bx; x < Math.min(w, bx + faktor); x++) { s += k[y * w + x]; c++; }
      for (let y = by; y < Math.min(h, by + faktor); y++) for (let x = bx; x < Math.min(w, bx + faktor); x++) k[y * w + x] = s / c;
    }
  };
  if (was === "hell") grob(Y); else { grob(Cb); grob(Cr); }
  const out = neuesRaster(w, h);
  for (let i = 0; i < n; i++) {
    out.d[i * 4] = Y[i] + 1.402 * Cr[i];
    out.d[i * 4 + 1] = Y[i] - 0.344136 * Cb[i] - 0.714136 * Cr[i];
    out.d[i * 4 + 2] = Y[i] + 1.772 * Cb[i];
  }
  return out;
}
