/**
 * Digitale Bilder: reine Rechnung auf Rastergrafiken, ohne Canvas (testbar in jsdom).
 *
 * Ein `Raster` ist RGBA wie ImageData. Hier liegen Auflösung (skalieren), Farbtiefe
 * (feste Paletten + Rastern), Speicherbedarf, Lauflänge, Palette (Median-Cut),
 * die Dateiformate BMP und GIF (echte Bytes) und ein JPG-Nachbau (8×8-DCT mit
 * Quantisierung), an dem man sieht, was JPG weglässt.
 */
import { lzw } from "@/lib/bausteine/lzw";

export type Raster = { w: number; h: number; d: Uint8ClampedArray };
export type Rgb = [number, number, number];

export const neuesRaster = (w: number, h: number, farbe: Rgb = [255, 255, 255]): Raster => {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { d[i * 4] = farbe[0]; d[i * 4 + 1] = farbe[1]; d[i * 4 + 2] = farbe[2]; d[i * 4 + 3] = 255; }
  return { w, h, d };
};

export const pixel = (r: Raster, x: number, y: number): Rgb => {
  const i = (y * r.w + x) * 4;
  return [r.d[i], r.d[i + 1], r.d[i + 2]];
};

export const hell = (c: Rgb | number[]) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

// ── Auflösung ─────────────────────────────────────────────────────────────────

/** Verkleinern mit Mittelwert je Block (so wie ein Sensor mit weniger Pixeln), Vergrößern mit
 *  nächstem Nachbarn (Pixel werden zu Kästchen, nichts wird erfunden). */
export function skalieren(r: Raster, w: number, h: number): Raster {
  const out = neuesRaster(w, h);
  if (w >= r.w && h >= r.h) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = Math.floor((x * r.w) / w), sy = Math.floor((y * r.h) / h);
      const i = (sy * r.w + sx) * 4, o = (y * w + x) * 4;
      out.d[o] = r.d[i]; out.d[o + 1] = r.d[i + 1]; out.d[o + 2] = r.d[i + 2]; out.d[o + 3] = 255;
    }
    return out;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor((x * r.w) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * r.w) / w));
    const y0 = Math.floor((y * r.h) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * r.h) / h));
    let s0 = 0, s1 = 0, s2 = 0, n = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      const i = (yy * r.w + xx) * 4;
      s0 += r.d[i]; s1 += r.d[i + 1]; s2 += r.d[i + 2]; n++;
    }
    const o = (y * w + x) * 4;
    out.d[o] = s0 / n; out.d[o + 1] = s1 / n; out.d[o + 2] = s2 / n; out.d[o + 3] = 255;
  }
  return out;
}

// ── Farbtiefe ─────────────────────────────────────────────────────────────────

export type Farbtiefe = 1 | 2 | 4 | 8 | 24;
export const FARBTIEFEN: { bit: Farbtiefe; name: string; farben: string; erklaerung: string }[] = [
  { bit: 1, name: "1 Bit", farben: "2 Farben", erklaerung: "0 = schwarz, 1 = weiß" },
  { bit: 2, name: "2 Bit", farben: "4 Graustufen", erklaerung: "00, 01, 10, 11 — vier Helligkeiten" },
  { bit: 4, name: "4 Bit", farben: "16 Farben", erklaerung: "eine feste Liste mit 16 Farben (wie früher am PC)" },
  { bit: 8, name: "8 Bit", farben: "256 Farben", erklaerung: "3 Bit Rot, 3 Bit Grün, 2 Bit Blau" },
  { bit: 24, name: "24 Bit", farben: "16,7 Mio. Farben", erklaerung: "je 8 Bit Rot, Grün und Blau (True Color)" },
];

const VGA16 = ["000000", "0000aa", "00aa00", "00aaaa", "aa0000", "aa00aa", "aa5500", "aaaaaa",
  "555555", "5555ff", "55ff55", "55ffff", "ff5555", "ff55ff", "ffff55", "ffffff"];
export const hexRgb = (h: string): Rgb => {
  const s = h.replace("#", "");
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
};
export const rgbHex = (c: Rgb | number[]) => "#" + [0, 1, 2].map(k => Math.round(c[k]).toString(16).padStart(2, "0")).join("");

/** Die feste Palette einer Farbtiefe (24 Bit: keine). */
export function palette(bit: Farbtiefe): Rgb[] | null {
  if (bit === 1) return [[0, 0, 0], [255, 255, 255]];
  if (bit === 2) return [[0, 0, 0], [85, 85, 85], [170, 170, 170], [255, 255, 255]];
  if (bit === 4) return VGA16.map(hexRgb);
  if (bit === 8) {
    const p: Rgb[] = [];
    for (let i = 0; i < 256; i++) p.push([Math.round(((i >> 5) & 7) * 255 / 7), Math.round(((i >> 2) & 7) * 255 / 7), Math.round((i & 3) * 255 / 3)]);
    return p;
  }
  return null;
}

const abstand2 = (a: Rgb | number[], b: Rgb | number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

export function naechste(pal: Rgb[], c: Rgb | number[]): number {
  let best = 0, bd = Infinity;
  for (let k = 0; k < pal.length; k++) { const d = abstand2(pal[k], c); if (d < bd) { bd = d; best = k; } }
  return best;
}

/**
 * Bild auf eine Farbtiefe bringen. Bei 1 und 2 Bit zählt nur die Helligkeit (Graustufen).
 * `rastern` verteilt den Rundungsfehler auf die Nachbarn (Floyd-Steinberg): Aus Punktmustern
 * entstehen scheinbar Zwischentöne. Liefert Bild + Palettennummer je Pixel.
 */
export function farbtiefe(r: Raster, bit: Farbtiefe, rastern = false): { bild: Raster; index: Uint16Array | null; pal: Rgb[] | null } {
  const pal = palette(bit);
  const out: Raster = { w: r.w, h: r.h, d: new Uint8ClampedArray(r.d) };
  if (!pal) return { bild: out, index: null, pal: null };
  const grau = bit <= 2;
  const f = new Float32Array(r.w * r.h * 3);
  for (let i = 0; i < r.w * r.h; i++) {
    const c: Rgb = [r.d[i * 4], r.d[i * 4 + 1], r.d[i * 4 + 2]];
    const g = hell(c);
    f[i * 3] = grau ? g : c[0]; f[i * 3 + 1] = grau ? g : c[1]; f[i * 3 + 2] = grau ? g : c[2];
  }
  const index = new Uint16Array(r.w * r.h);
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const i = y * r.w + x;
    const alt = [f[i * 3], f[i * 3 + 1], f[i * 3 + 2]];
    const k = naechste(pal, alt);
    index[i] = k;
    const neu = pal[k];
    out.d[i * 4] = neu[0]; out.d[i * 4 + 1] = neu[1]; out.d[i * 4 + 2] = neu[2]; out.d[i * 4 + 3] = 255;
    if (!rastern) continue;
    for (let c = 0; c < 3; c++) {
      const e = alt[c] - neu[c];
      if (x + 1 < r.w) f[(i + 1) * 3 + c] += (e * 7) / 16;
      if (y + 1 < r.h) {
        if (x > 0) f[(i + r.w - 1) * 3 + c] += (e * 3) / 16;
        f[(i + r.w) * 3 + c] += (e * 5) / 16;
        if (x + 1 < r.w) f[(i + r.w + 1) * 3 + c] += e / 16;
      }
    }
  }
  return { bild: out, index, pal };
}

// ── Speicherbedarf ────────────────────────────────────────────────────────────

/** Rohdaten ohne Dateikopf: Breite × Höhe × Bit ÷ 8, auf ganze Byte aufgerundet. */
export const speicherBytes = (w: number, h: number, bit: number) => Math.ceil((w * h * bit) / 8);

/** »1 234 Byte«, »12,3 KB«, »1,5 MB« — 1 KB = 1024 Byte wie in IrfanView und Windows. */
export function formatBytes(n: number): string {
  const de = (x: number, s = 1) => x.toLocaleString("de-DE", { maximumFractionDigits: s });
  if (n < 1024) return `${de(n, 0)} Byte`;
  if (n < 1024 * 1024) return `${de(n / 1024)} KB`;
  return `${de(n / 1024 / 1024, 2)} MB`;
}

// ── Lauflänge ─────────────────────────────────────────────────────────────────

export type Lauf = { wert: number; anzahl: number };

/** Gleiche Werte hintereinander zusammenfassen; ein Lauf zählt höchstens bis 255 (ein Byte). */
export function lauflaenge(werte: ArrayLike<number>): Lauf[] {
  const out: Lauf[] = [];
  for (let i = 0; i < werte.length; i++) {
    const v = werte[i], l = out[out.length - 1];
    if (l && l.wert === v && l.anzahl < 255) l.anzahl++;
    else out.push({ wert: v, anzahl: 1 });
  }
  return out;
}

/** Größe der Lauflängen-Datei: je Lauf 1 Byte Anzahl + der Wert (ganze Byte, mindestens 1). */
export const lauflaengeBytes = (laeufe: Lauf[], bitJeWert: number) =>
  laeufe.length * (1 + Math.max(1, Math.ceil(bitJeWert / 8)));

// ── Palette (Malen nach Zahlen) ───────────────────────────────────────────────

/** Verschiedene Farben im Bild (höchstens `grenze` zählen, dann abbrechen). */
export function farbenZaehlen(r: Raster, grenze = 1 << 20): number {
  const s = new Set<number>();
  for (let i = 0; i < r.w * r.h && s.size < grenze; i++) s.add((r.d[i * 4] << 16) | (r.d[i * 4 + 1] << 8) | r.d[i * 4 + 2]);
  return s.size;
}

/** Median-Cut: höchstens `n` Farben, die das Bild gut treffen (für GIF und PNG-8). */
export function medianCut(r: Raster, n: number): Rgb[] {
  const schritt = Math.max(1, Math.floor((r.w * r.h) / 40000));
  let pix: Rgb[] = [];
  for (let i = 0; i < r.w * r.h; i += schritt) pix.push([r.d[i * 4], r.d[i * 4 + 1], r.d[i * 4 + 2]]);
  // genug verschiedene Farben? dann genau die nehmen
  const genau = new Map<number, Rgb>();
  for (const p of pix) { genau.set((p[0] << 16) | (p[1] << 8) | p[2], p); if (genau.size > n) break; }
  if (genau.size <= n) {
    const alle = new Map<number, Rgb>();
    for (let i = 0; i < r.w * r.h && alle.size <= n; i++) alle.set((r.d[i * 4] << 16) | (r.d[i * 4 + 1] << 8) | r.d[i * 4 + 2], [r.d[i * 4], r.d[i * 4 + 1], r.d[i * 4 + 2]]);
    if (alle.size <= n) return [...alle.values()];
  }
  let kisten: Rgb[][] = [pix];
  while (kisten.length < n) {
    let bi = -1, bk = 0, bs = -1;
    kisten.forEach((k, i) => {
      if (k.length < 2) return;
      for (let c = 0; c < 3; c++) {
        let lo = 255, hi = 0;
        for (const p of k) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; }
        if (hi - lo > bs) { bs = hi - lo; bi = i; bk = c; }
      }
    });
    if (bi < 0 || bs <= 0) break;
    const k = kisten[bi].sort((a, b) => a[bk] - b[bk]);
    const m = k.length >> 1;
    kisten = [...kisten.slice(0, bi), k.slice(0, m), k.slice(m), ...kisten.slice(bi + 1)];
  }
  pix = [];
  return kisten.map(k => {
    const s = [0, 0, 0];
    for (const p of k) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }
    return [Math.round(s[0] / k.length), Math.round(s[1] / k.length), Math.round(s[2] / k.length)] as Rgb;
  });
}

/** Jedes Pixel auf die nächste Palettenfarbe (mit Zwischenspeicher je Farbe). */
export function aufPalette(r: Raster, pal: Rgb[]): Uint8Array {
  const z = new Uint8Array(r.w * r.h), cache = new Map<number, number>();
  for (let i = 0; i < r.w * r.h; i++) {
    const key = (r.d[i * 4] << 16) | (r.d[i * 4 + 1] << 8) | r.d[i * 4 + 2];
    let k = cache.get(key);
    if (k === undefined) { k = naechste(pal, [r.d[i * 4], r.d[i * 4 + 1], r.d[i * 4 + 2]]); cache.set(key, k); }
    z[i] = k;
  }
  return z;
}

export function ausPalette(w: number, h: number, pal: Rgb[], index: ArrayLike<number>): Raster {
  const out = neuesRaster(w, h);
  for (let i = 0; i < w * h; i++) { const c = pal[index[i]] ?? [0, 0, 0]; out.d[i * 4] = c[0]; out.d[i * 4 + 1] = c[1]; out.d[i * 4 + 2] = c[2]; }
  return out;
}

// ── Dateiformate mit echten Bytes ─────────────────────────────────────────────

/** BMP, 24 Bit, unkomprimiert: 54 Byte Kopf, dann Zeilen von unten nach oben in Blau-Grün-Rot,
 *  jede Zeile auf ein Vielfaches von 4 Byte aufgefüllt. */
export function bmp(r: Raster): Uint8Array {
  const zeile = Math.ceil((r.w * 3) / 4) * 4, daten = zeile * r.h, gesamt = 54 + daten;
  const b = new Uint8Array(gesamt), v = new DataView(b.buffer);
  b[0] = 0x42; b[1] = 0x4d;
  v.setUint32(2, gesamt, true); v.setUint32(10, 54, true);
  v.setUint32(14, 40, true); v.setInt32(18, r.w, true); v.setInt32(22, r.h, true);
  v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, daten, true);
  v.setInt32(38, 2835, true); v.setInt32(42, 2835, true);
  for (let y = 0; y < r.h; y++) {
    const o = 54 + (r.h - 1 - y) * zeile;
    for (let x = 0; x < r.w; x++) {
      const i = (y * r.w + x) * 4;
      b[o + x * 3] = r.d[i + 2]; b[o + x * 3 + 1] = r.d[i + 1]; b[o + x * 3 + 2] = r.d[i];
    }
  }
  return b;
}

/** GIF, ein Bild, höchstens 256 Farben (Median-Cut), LZW-gepackt wie im Pixel-Studio. */
export function gif(r: Raster): { bytes: Uint8Array; pal: Rgb[]; index: Uint8Array } {
  const pal = medianCut(r, 256);
  const index = aufPalette(r, pal);
  let tiefe = 1;
  while ((1 << tiefe) < pal.length) tiefe++;
  const minBits = Math.max(2, tiefe);
  const out: number[] = [];
  const wort = (v: number) => out.push(v & 255, (v >> 8) & 255);
  out.push(..."GIF89a".split("").map(c => c.charCodeAt(0)));
  wort(r.w); wort(r.h);
  out.push(0x80 | ((tiefe - 1) << 4) | (tiefe - 1), 0, 0);
  for (let k = 0; k < 1 << tiefe; k++) out.push(...(pal[k] ?? [0, 0, 0]));
  out.push(0x2c); wort(0); wort(0); wort(r.w); wort(r.h); out.push(0);
  out.push(minBits, ...lzw(index, minBits), 0x3b);
  return { bytes: new Uint8Array(out), pal, index };
}

// ── JPG zum Nachsehen: Kacheln, Frequenzen, Weglassen ─────────────────────────

const C = Array.from({ length: 8 }, (_, u) => Array.from({ length: 8 }, (_, x) =>
  (u === 0 ? Math.SQRT1_2 : 1) * 0.5 * Math.cos(((2 * x + 1) * u * Math.PI) / 16)));

/** 8×8-DCT: aus 64 Helligkeiten werden 64 Anteile der Grundmuster (oben links = Mittelwert). */
export function dct8(block: number[]): number[] {
  const t = new Array<number>(64).fill(0), out = new Array<number>(64).fill(0);
  for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { let s = 0; for (let x = 0; x < 8; x++) s += C[u][x] * block[y * 8 + x]; t[y * 8 + u] = s; }
  for (let u = 0; u < 8; u++) for (let v = 0; v < 8; v++) { let s = 0; for (let y = 0; y < 8; y++) s += C[v][y] * t[y * 8 + u]; out[v * 8 + u] = s; }
  return out;
}

export function idct8(k: number[]): number[] {
  const t = new Array<number>(64).fill(0), out = new Array<number>(64).fill(0);
  for (let v = 0; v < 8; v++) for (let x = 0; x < 8; x++) { let s = 0; for (let u = 0; u < 8; u++) s += C[u][x] * k[v * 8 + u]; t[v * 8 + x] = s; }
  for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { let s = 0; for (let v = 0; v < 8; v++) s += C[v][y] * t[v * 8 + x]; out[y * 8 + x] = s; }
  return out;
}

const Q_HELL = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const Q_FARBE = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99,
  ...new Array(32).fill(99)];

/** Quantisierungstabelle zur Qualität 1–100 (Skalierung wie bei libjpeg). */
export function qTabelle(qualitaet: number, farbe = false): number[] {
  const q = Math.max(1, Math.min(100, qualitaet));
  const s = q < 50 ? 5000 / q : 200 - 2 * q;
  return (farbe ? Q_FARBE : Q_HELL).map(t => Math.max(1, Math.min(255, Math.floor((t * s + 50) / 100))));
}

/** Kanal in 8×8-Kacheln: DCT, durch Tabelle teilen und runden (hier geht etwas verloren), zurück. */
function kanalJpg(werte: Float32Array, w: number, h: number, q: number[]): { aus: Float32Array; nichtNull: number; kacheln: number } {
  const aus = new Float32Array(w * h);
  let nichtNull = 0, kacheln = 0;
  for (let by = 0; by < h; by += 8) for (let bx = 0; bx < w; bx += 8) {
    kacheln++;
    const b: number[] = [];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) b.push(werte[Math.min(h - 1, by + y) * w + Math.min(w - 1, bx + x)] - 128);
    const k = dct8(b).map((c, i) => { const r = Math.round(c / q[i]); if (r !== 0) nichtNull++; return r * q[i]; });
    const z = idct8(k);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      if (by + y < h && bx + x < w) aus[(by + y) * w + bx + x] = z[y * 8 + x] + 128;
    }
  }
  return { aus, nichtNull, kacheln };
}

/**
 * JPG-Nachbau: Helligkeit (Y) in voller Auflösung, Farbe (Cb, Cr) halb so fein (4:2:0), jede
 * 8×8-Kachel quantisiert. Die Größe ist geschätzt: rund 5 Bit je übrigem Anteil plus 4 Bit je
 * Kachel (Ende-Zeichen) plus 160 Byte Kopf — das trifft echte JPGs ungefähr.
 */
export function jpgNachbau(r: Raster, qualitaet: number): { bild: Raster; bytes: number; anteile: number; kacheln: number } {
  const { w, h } = r, n = w * h;
  const Y = new Float32Array(n), cw = Math.ceil(w / 2), ch = Math.ceil(h / 2);
  const Cb = new Float32Array(cw * ch), Cr = new Float32Array(cw * ch), zahl = new Float32Array(cw * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, R = r.d[i], G = r.d[i + 1], B = r.d[i + 2];
    Y[y * w + x] = 0.299 * R + 0.587 * G + 0.114 * B;
    const c = (y >> 1) * cw + (x >> 1);
    Cb[c] += 128 - 0.168736 * R - 0.331264 * G + 0.5 * B;
    Cr[c] += 128 + 0.5 * R - 0.418688 * G - 0.081312 * B;
    zahl[c]++;
  }
  for (let c = 0; c < cw * ch; c++) { Cb[c] /= zahl[c]; Cr[c] /= zahl[c]; }
  const y = kanalJpg(Y, w, h, qTabelle(qualitaet));
  const cb = kanalJpg(Cb, cw, ch, qTabelle(qualitaet, true));
  const cr = kanalJpg(Cr, cw, ch, qTabelle(qualitaet, true));
  const bild = neuesRaster(w, h);
  for (let yy = 0; yy < h; yy++) for (let x = 0; x < w; x++) {
    const L = y.aus[yy * w + x], c = (yy >> 1) * cw + (x >> 1), b = cb.aus[c] - 128, rr = cr.aus[c] - 128, o = (yy * w + x) * 4;
    bild.d[o] = L + 1.402 * rr; bild.d[o + 1] = L - 0.344136 * b - 0.714136 * rr; bild.d[o + 2] = L + 1.772 * b;
  }
  const anteile = y.nichtNull + cb.nichtNull + cr.nichtNull, kacheln = y.kacheln + cb.kacheln + cr.kacheln;
  return { bild, bytes: Math.round(160 + (anteile * 5 + kacheln * 4) / 8), anteile, kacheln };
}

// ── Vergleichen ───────────────────────────────────────────────────────────────

/** Mittlere Abweichung je Farbkanal (0 = gleich, 255 = Gegenteil). */
export function abweichung(a: Raster, b: Raster): number {
  let s = 0;
  const n = Math.min(a.w * a.h, b.w * b.h);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) s += Math.abs(a.d[i * 4 + c] - b.d[i * 4 + c]);
  return s / (n * 3);
}

/** Mittlere Farbe eines Rechtecks. */
export function mittel(r: Raster, x: number, y: number, w: number, h: number): Rgb {
  const s = [0, 0, 0];
  let n = 0;
  for (let yy = Math.max(0, y); yy < Math.min(r.h, y + h); yy++) for (let xx = Math.max(0, x); xx < Math.min(r.w, x + w); xx++) {
    const i = (yy * r.w + xx) * 4;
    s[0] += r.d[i]; s[1] += r.d[i + 1]; s[2] += r.d[i + 2]; n++;
  }
  return n ? [s[0] / n, s[1] / n, s[2] / n] : [0, 0, 0];
}

export const farbAbstand = (a: Rgb | number[], b: Rgb | number[]) => Math.sqrt(abstand2(a, b));
