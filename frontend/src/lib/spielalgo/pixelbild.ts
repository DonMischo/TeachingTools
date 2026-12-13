/**
 * Pixelbilder ohne DOM: RGBA-Bytes und ein paar Zeichenhilfen. Alles, was die
 * Reiter »Parallax« und »Springen« zeigen (Ebenen, Häuser, Bäume, Figur,
 * Kacheln), wird damit aus Zufall und Regeln gemalt, nichts ist geladen.
 *
 * x läuft auf Wunsch rundherum (`umlauf`): Was rechts hinausragt, kommt links
 * wieder herein. So werden Ebenen kachelbar, ohne Naht beim Wiederholen.
 */

export interface Bild {
  b: number;
  h: number;
  /** RGBA, Zeile für Zeile */
  px: Uint8ClampedArray;
  /** x rundherum zeichnen (kachelbare Ebene) */
  umlauf?: boolean;
}

/** Farbe als [r, g, b, a] */
export type Farbe = readonly [number, number, number, number];

export function hex(h: string, a = 255): Farbe {
  const n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}

export function neuesBild(b: number, h: number, umlauf = false): Bild {
  return { b, h, px: new Uint8ClampedArray(b * h * 4), umlauf };
}

/** reproduzierbarer Zufall (mulberry32) */
export function zufall(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** ganze Zufallszahl von a bis b (beide eingeschlossen) */
export const ganz = (r: () => number, a: number, b: number) => a + Math.floor(r() * (b - a + 1));

function index(bild: Bild, x: number, y: number): number {
  x = Math.floor(x); y = Math.floor(y);
  if (y < 0 || y >= bild.h) return -1;
  if (bild.umlauf) x = ((x % bild.b) + bild.b) % bild.b;
  else if (x < 0 || x >= bild.b) return -1;
  return (y * bild.b + x) * 4;
}

/** ein Pixel deckend setzen (Alpha 0 = nichts tun) */
export function setze(bild: Bild, x: number, y: number, f: Farbe) {
  const i = index(bild, x, y);
  if (i < 0 || f[3] === 0) return;
  if (f[3] === 255) { bild.px[i] = f[0]; bild.px[i + 1] = f[1]; bild.px[i + 2] = f[2]; bild.px[i + 3] = 255; return; }
  blende(bild, x, y, f);
}

/** ein Pixel mit Deckkraft f[3] über das Vorhandene legen */
export function blende(bild: Bild, x: number, y: number, f: Farbe) {
  const i = index(bild, x, y);
  if (i < 0) return;
  const a = f[3] / 255, alt = bild.px[i + 3] / 255;
  const neu = a + alt * (1 - a);
  if (neu <= 0) return;
  for (let k = 0; k < 3; k++) bild.px[i + k] = (f[k] * a + bild.px[i + k] * alt * (1 - a)) / neu;
  bild.px[i + 3] = neu * 255;
}

export function lies(bild: Bild, x: number, y: number): Farbe {
  const i = index(bild, x, y);
  if (i < 0) return [0, 0, 0, 0];
  return [bild.px[i], bild.px[i + 1], bild.px[i + 2], bild.px[i + 3]];
}

export const deckend = (bild: Bild, x: number, y: number) => lies(bild, x, y)[3] > 0;

export function rechteck(bild: Bild, x: number, y: number, w: number, h: number, f: Farbe) {
  for (let j = Math.floor(y); j < y + h; j++) for (let i = Math.floor(x); i < x + w; i++) setze(bild, i, j, f);
}

/** Linie nach Bresenham */
export function linie(bild: Bild, x0: number, y0: number, x1: number, y1: number, f: Farbe) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    setze(bild, x0, y0, f);
    if (x0 === x1 && y0 === y1) return;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** gefüllte Pixel-Scheibe; der kleine Zuschlag macht die Ränder runder als ein reiner Kreistest */
export function scheibe(bild: Bild, cx: number, cy: number, r: number, f: Farbe | ((dx: number, dy: number) => Farbe | null)) {
  const rr = r * r + r * 0.8;
  for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
    for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
      if (dx * dx + dy * dy > rr) continue;
      const farbe = typeof f === "function" ? f(dx, dy) : f;
      if (farbe) setze(bild, Math.round(cx) + dx, Math.round(cy) + dy, farbe);
    }
  }
}

/** Dreieck als Dach: Spitze oben in der Mitte, Treppenkanten wie in Pixelkunst */
export function dach(bild: Bild, x: number, unten: number, breite: number, hoehe: number, f: (zeile: number, spalte: number) => Farbe) {
  for (let j = 0; j < hoehe; j++) {
    const halb = Math.round(((j + 1) / hoehe) * breite / 2);
    const mitte = x + breite / 2;
    for (let i = Math.round(mitte - halb); i < Math.round(mitte + halb); i++) setze(bild, i, unten - hoehe + j, f(j, i - x));
  }
}

/** Farbe zwischen a und b (t = 0 … 1) */
export function mische(a: Farbe, b: Farbe, t: number): Farbe {
  const s = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s, a[3]];
}

/** Farbe heller (k > 0) oder dunkler (k < 0) */
export const toene = (f: Farbe, k: number): Farbe => k >= 0 ? mische(f, [255, 255, 255, f[3]], k) : mische(f, [0, 0, 0, f[3]], -k);

/**
 * Wertrauschen in einer Richtung, das sich nach `periode` wiederholt — für
 * Bergketten und Baumreihen, die beim Kacheln nahtlos aneinanderpassen.
 */
export function wellen(seed: number, periode: number, zellen: number): (x: number) => number {
  const r = zufall(seed);
  const werte = Array.from({ length: zellen }, () => r());
  return x => {
    const t = (((x / periode) % 1) + 1) % 1 * zellen;
    const i = Math.floor(t), f = t - i;
    const s = f * f * (3 - 2 * f);
    return werte[i % zellen] * (1 - s) + werte[(i + 1) % zellen] * s;
  };
}

/** mehrere Wellen übereinander (wie Oktaven beim Gelände), Ergebnis 0 … 1 */
export function wellenOktaven(seed: number, periode: number, zellen: number, oktaven = 3): (x: number) => number {
  const w = Array.from({ length: oktaven }, (_, k) => wellen(seed + 101 * k, periode, zellen * 2 ** k));
  return x => {
    let s = 0, n = 0, a = 1;
    for (const f of w) { s += a * f(x); n += a; a *= 0.5; }
    return s / n;
  };
}

/** Figur aus einer Textkarte: ein Zeichen je Pixel, `.` ist durchsichtig */
export function ausKarte(zeilen: string[], palette: Record<string, Farbe>): Bild {
  const b = Math.max(...zeilen.map(z => z.length));
  const bild = neuesBild(b, zeilen.length);
  zeilen.forEach((z, y) => [...z].forEach((c, x) => { if (palette[c]) setze(bild, x, y, palette[c]); }));
  return bild;
}

/** Umriss um alle deckenden Pixel (außen, ohne Ecken: wirkt weicher) */
export function umriss(bild: Bild, f: Farbe, rand = 1): Bild {
  const aus = neuesBild(bild.b + 2 * rand, bild.h + 2 * rand);
  for (let y = 0; y < aus.h; y++) {
    for (let x = 0; x < aus.b; x++) {
      const sx = x - rand, sy = y - rand;
      if (deckend(bild, sx, sy)) continue;
      if (deckend(bild, sx - 1, sy) || deckend(bild, sx + 1, sy) || deckend(bild, sx, sy - 1) || deckend(bild, sx, sy + 1)) setze(aus, x, y, f);
    }
  }
  kopiere(aus, bild, rand, rand);
  return aus;
}

/** `quelle` an (x, y) in `ziel` malen, durchsichtige Pixel bleiben frei */
export function kopiere(ziel: Bild, quelle: Bild, x: number, y: number, gespiegelt = false) {
  for (let j = 0; j < quelle.h; j++) {
    for (let i = 0; i < quelle.b; i++) {
      const f = lies(quelle, gespiegelt ? quelle.b - 1 - i : i, j);
      if (f[3] > 0) setze(ziel, x + i, y + j, f);
    }
  }
}

export function gespiegelt(bild: Bild): Bild {
  const aus = neuesBild(bild.b, bild.h, bild.umlauf);
  kopiere(aus, bild, 0, 0, true);
  return aus;
}

/** Vergrößern ohne Weichzeichnen (für Scratch-Kostüme) */
export function vergroessert(bild: Bild, k: number): Bild {
  const aus = neuesBild(bild.b * k, bild.h * k);
  for (let y = 0; y < aus.h; y++) {
    for (let x = 0; x < aus.b; x++) {
      const q = ((Math.floor(y / k) * bild.b) + Math.floor(x / k)) * 4, z = (y * aus.b + x) * 4;
      aus.px[z] = bild.px[q]; aus.px[z + 1] = bild.px[q + 1]; aus.px[z + 2] = bild.px[q + 2]; aus.px[z + 3] = bild.px[q + 3];
    }
  }
  return aus;
}

/** Ausschnitt; mit `umlauf` darf er über den rechten Rand hinausgehen */
export function ausschnitt(bild: Bild, x: number, y: number, b: number, h: number): Bild {
  const aus = neuesBild(b, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < b; i++) {
    const f = lies(bild, x + i, y + j);
    if (f[3] > 0) { const z = (j * b + i) * 4; aus.px[z] = f[0]; aus.px[z + 1] = f[1]; aus.px[z + 2] = f[2]; aus.px[z + 3] = f[3]; }
  }
  return aus;
}

/**
 * Luftperspektive: Je weiter weg, desto mehr nimmt eine Ebene die Farbe der
 * Luft an. `anteil` 0 = Originalfarben, 1 = ganz in Dunstfarbe.
 */
export function mitDunst(bild: Bild, dunst: Farbe, anteil: number): Bild {
  if (anteil <= 0) return bild;
  const aus: Bild = { ...bild, px: new Uint8ClampedArray(bild.px) };
  const a = Math.min(1, anteil);
  for (let i = 0; i < aus.px.length; i += 4) {
    if (aus.px[i + 3] === 0) continue;
    for (let k = 0; k < 3; k++) aus.px[i + k] = aus.px[i + k] + (dunst[k] - aus.px[i + k]) * a;
  }
  return aus;
}

/** entfärbt und aufgehellt (für den »Geist« mit alter Physik) */
export function grau(bild: Bild, hell = 0.35): Bild {
  const aus: Bild = { ...bild, px: new Uint8ClampedArray(bild.px) };
  for (let i = 0; i < aus.px.length; i += 4) {
    const l = 0.3 * aus.px[i] + 0.59 * aus.px[i + 1] + 0.11 * aus.px[i + 2];
    const v = l + (255 - l) * hell;
    aus.px[i] = v; aus.px[i + 1] = v; aus.px[i + 2] = v;
  }
  return aus;
}
