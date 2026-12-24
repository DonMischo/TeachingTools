/** Pixelraster: indiziertes Bild, Stift in Mikrometern, schattierte Körper. */
import { F } from "./palette";

export const BREIT = 384;
export const HOCH = 216;

export interface PixelBild { farbe: Uint8Array; teil: Uint8Array }
/** Ausschnitt in µm: Mitte und Bildbreite. */
export interface SichtUm { x: number; y: number; b: number }
export interface Kasten { x0: number; y0: number; x1: number; y1: number }
export type Abstand = (x: number, y: number) => number;

export function neuesBild(): PixelBild {
  return { farbe: new Uint8Array(BREIT * HOCH), teil: new Uint8Array(BREIT * HOCH) };
}

export const BAYER4: readonly number[] =
  [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export function schwelle(sx: number, sy: number): number {
  return BAYER4[((sy & 3) << 2) | (sx & 3)];
}

/** Stelle 0..n-1 auf der Rampe; gerastert wird nur im schmalen Übergang. */
function stufe(rampe: readonly number[], p: number, sx: number, sy: number, band: number): number {
  const max = rampe.length - 1;
  if (p <= 0) return rampe[0];
  if (p >= max) return rampe[max];
  const i = p | 0;
  return rampe[(p - i - 0.5) / band + 0.5 > schwelle(sx, sy) ? i + 1 : i];
}

/** Wert 0..1 auf die Rampe abbilden. */
export function ton(rampe: readonly number[], wert: number, sx: number, sy: number, band = 0.3): number {
  return stufe(rampe, wert * (rampe.length - 1), sx, sy, band);
}

/** Flächenton: Rampe und Stellen darauf, von = Schattenseite, bis = Lichtseite. */
export interface Fuellung {
  rampe: readonly number[];
  von: number;
  bis: number;
}

export interface Koerper extends Fuellung {
  kasten: Kasten;
  sdf: Abstand;
  teil: number;
  /** Breite der gewölbten Randzone in µm. */
  wulst: number;
  /** Helligkeitsverlauf von oben nach unten im Körper. */
  verlauf?: number;
  /** Zylinderschattierung: links heller, rechts dunkler. */
  walze?: number;
  band?: number;
  /** Kontur: Schattenseite und Lichtseite (null = keine). */
  schatten?: number | null;
  licht?: number | null;
  /** Dunkle Trennlinie außen, wo der Körper auf diese Teile trifft. */
  trenn?: readonly number[];
  /** Streiflicht innen an der Unterkante. */
  reflex?: boolean;
  /** Durchscheinender Innenraum ab dieser Tiefe (µm): hell liegt gegenüber dem Licht. */
  innen?: Fuellung & {
    tiefe: number; rand?: number; verlauf?: number;
    /** Wölbung um diesen Punkt statt nach dem Rand: keine Facetten bei gelappten Formen. */
    kugel?: { x: number; y: number; r: number };
  };
}

const LX = -0.35, LY = -0.8, LZ = 0.5;
let feldSpeicher = new Float64Array((BREIT + 2) * (HOCH + 2));

export class Stift {
  readonly px: number;
  readonly x0: number;
  readonly y0: number;

  constructor(readonly bild: PixelBild, readonly sicht: SichtUm) {
    this.px = sicht.b / BREIT;
    this.x0 = sicht.x - sicht.b / 2;
    this.y0 = sicht.y - (this.px * HOCH) / 2;
  }

  xUm(sx: number): number { return this.x0 + (sx + 0.5) * this.px; }
  yUm(sy: number): number { return this.y0 + (sy + 0.5) * this.px; }
  sx(x: number): number { return Math.floor((x - this.x0) / this.px); }
  sy(y: number): number { return Math.floor((y - this.y0) / this.px); }

  sichtbar(k: Kasten): boolean {
    return k.x1 >= this.x0 && k.x0 <= this.x0 + this.sicht.b &&
      k.y1 >= this.y0 && k.y0 <= this.y0 + this.px * HOCH;
  }

  setze(sx: number, sy: number, farbe: number, teil?: number): void {
    if (sx < 0 || sy < 0 || sx >= BREIT || sy >= HOCH) return;
    const i = sy * BREIT + sx;
    this.bild.farbe[i] = farbe;
    if (teil !== undefined) this.bild.teil[i] = teil;
  }

  /** Alle Pixel des Kastens, die im Bild liegen. */
  feld(k: Kasten, f: (x: number, y: number, sx: number, sy: number) => void): void {
    if (!this.sichtbar(k)) return;
    const ax = Math.max(0, this.sx(k.x0)), bx = Math.min(BREIT - 1, this.sx(k.x1));
    const ay = Math.max(0, this.sy(k.y0)), by = Math.min(HOCH - 1, this.sy(k.y1));
    for (let sy = ay; sy <= by; sy++) {
      const y = this.yUm(sy);
      for (let sx = ax; sx <= bx; sx++) f(this.xUm(sx), y, sx, sy);
    }
  }

  /** Schattierter Körper aus einer Abstandsfunktion (negativ = innen). */
  koerper(k: Koerper): void {
    if (!this.sichtbar(k.kasten)) return;
    const { sdf, rampe, von, bis, teil, innen } = k;
    const ax = Math.max(0, this.sx(k.kasten.x0)), bx = Math.min(BREIT - 1, this.sx(k.kasten.x1));
    const ay = Math.max(0, this.sy(k.kasten.y0)), by = Math.min(HOCH - 1, this.sy(k.kasten.y1));
    // ungerade Maße, damit die Randspalten beim halben Raster mit gerechnet werden
    const w = (bx - ax + 3) | 1, h = (by - ay + 3) | 1;
    if (bx < ax || by < ay) return;
    if (feldSpeicher.length < w * h) feldSpeicher = new Float64Array(w * h);
    const d = feldSpeicher;
    const px = this.px;
    // Große Körper: Abstand nur an jedem zweiten Pixel rechnen und dazwischen mitteln.
    const schritt = w > 20 && h > 20 ? 2 : 1;
    // Grobe Probe je 6×6-Block: liegt er weit draußen, muss nichts einzeln gerechnet werden.
    const fern = px * 6.5;
    for (let j = 0; j < h; j += 6) {
      for (let i = 0; i < w; i += 6) {
        const draussen = sdf(this.xUm(ax + i + 1.5), this.yUm(ay + j + 1.5)) > fern;
        for (let v = j; v < j + 6 && v < h; v += schritt) {
          const y = draussen ? 0 : this.yUm(ay + v - 1);
          for (let u = i; u < i + 6 && u < w; u += schritt) {
            d[v * w + u] = draussen ? fern : sdf(this.xUm(ax + u - 1), y);
          }
        }
      }
    }
    if (schritt === 2) {
      for (let v = 0; v < h; v += 2) {
        for (let q = v * w + 1; q < v * w + w; q += 2) d[q] = (d[q - 1] + d[q + 1]) * 0.5;
      }
      for (let v = 1; v < h; v += 2) {
        for (let q = v * w; q < (v + 1) * w; q++) d[q] = (d[q - w] + d[q + w]) * 0.5;
      }
    }
    const wulst = Math.max(k.wulst, px * 1.5);
    const band = k.band ?? 0.3;
    const verlauf = k.verlauf ?? 0;
    const schatten = k.schatten === undefined ? F.nacht : k.schatten;
    const licht = k.licht === undefined ? null : k.licht;
    const oben = k.kasten.y0, hoehe = Math.max(px, k.kasten.y1 - k.kasten.y0);
    const { farbe, teil: teile } = this.bild;
    const walze = k.walze ?? 0;
    const links = k.kasten.x0, weite = Math.max(px, k.kasten.x1 - k.kasten.x0);
    const { trenn, reflex } = k;
    const innen_ab = innen ? -innen.tiefe : -Infinity;
    const innen_rampe = innen?.rampe ?? rampe;
    const innen_von = innen?.von ?? 0, innen_spanne = innen ? innen.bis - innen.von : 0;
    const unten_hell = innen?.verlauf ?? 0.55;
    const kugel = innen?.kugel;
    const innen_rand = innen?.rand, spanne = bis - von;
    const tief_ab = innen ? innen_ab - wulst * 1.6 : -Infinity;

    for (let sy = ay; sy <= by; sy++) {
      const rel = (this.yUm(sy) - oben) / hoehe - 0.5;
      let p = (sy - ay + 1) * w + 1;
      for (let sx = ax; sx <= bx; sx++, p++) {
        const a = d[p];
        if (a >= 0) {
          if (trenn && a < px && trenn.includes(teile[sy * BREIT + sx])) farbe[sy * BREIT + sx] = 0;
          continue;
        }
        const quer_x = walze ? ((this.x0 + (sx + 0.5) * px - links) / weite - 0.5) * walze : 0;
        const q = sy * BREIT + sx;
        // tief im Inneren braucht es kein Gefälle
        if (kugel && a < innen_ab) {
          const s = 0.5 + (((this.x0 + (sx + 0.5) * px - kugel.x) * 0.45 + (this.y0 + (sy + 0.5) * px - kugel.y) * 0.8) / kugel.r) * 0.55;
          let c = stufe(innen_rampe, innen_von + innen_spanne * s, sx, sy, 0.28);
          if (innen_rand !== undefined && innen_ab - a < px) c = innen_rand;
          farbe[q] = c;
          teile[q] = teil;
          continue;
        }
        if (a < tief_ab) {
          farbe[q] = stufe(innen_rampe, innen_von + innen_spanne * (0.5 + rel * unten_hell - quer_x), sx, sy, 0.28);
          teile[q] = teil;
          continue;
        }
        const links_ = d[p - 1], rechts = d[p + 1], drueber = d[p - w], drunter = d[p + w];
        const gx = rechts - links_, gy = drunter - drueber;
        const g = Math.sqrt(gx * gx + gy * gy) || 1;
        const ny = gy / g;
        const zur = (gx / g) * LX + ny * LY;
        let c: number;
        if (a < innen_ab) {
          const t = Math.min(1, (innen_ab - a) / (wulst * 1.6));
          const s = 0.5 - zur * (1 - t) * 0.75 + rel * unten_hell - quer_x;
          c = stufe(innen_rampe, innen_von + innen_spanne * s, sx, sy, 0.28);
          if (innen_rand !== undefined && innen_ab - a < px) c = innen_rand;
        } else {
          let quer = 1 + a / wulst;
          if (quer < 0) quer = 0;
          const lambert = zur * quer + LZ * Math.sqrt(1 - quer * quer);
          const s = 0.5 + (lambert - 0.5) * 0.95 - rel * verlauf - quer_x;
          c = stufe(rampe, von + spanne * s, sx, sy, band);
          if (reflex && ny > 0.55 && a < -px && a >= -2 * px) c = stufe(rampe, von + spanne * (s + 0.32), sx, sy, band);
        }
        if (links_ >= 0 || rechts >= 0 || drueber >= 0 || drunter >= 0) {
          if (zur < 0.12) { if (schatten !== null) c = schatten; }
          else if (zur > 0.45 && licht !== null) c = licht;
        }
        farbe[q] = c;
        teile[q] = teil;
      }
    }
  }

  punkt(x: number, y: number, farbe: number, teil?: number): void {
    this.setze(this.sx(x), this.sy(y), farbe, teil);
  }

  linie(x1: number, y1: number, x2: number, y2: number, farbe: number, teil?: number): void {
    const ax = this.sx(x1), ay = this.sy(y1), bx = this.sx(x2), by = this.sy(y2);
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1);
    if (n > 2000) return;
    for (let i = 0; i <= n; i++) {
      this.setze(Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n), farbe, teil);
    }
  }

  /** Handgezeichnetes Zeichen aus Textzeilen, Mitte bei (x, y). Unbekannte Zeichen bleiben frei. */
  sprite(zeilen: readonly string[], x: number, y: number, farben: Record<string, number>, teil?: number): void {
    const ax = this.sx(x) - (zeilen[0].length >> 1), ay = this.sy(y) - (zeilen.length >> 1);
    zeilen.forEach((z, j) => {
      for (let i = 0; i < z.length; i++) {
        const c = farben[z[i]];
        if (c !== undefined) this.setze(ax + i, ay + j, c, teil);
      }
    });
  }
}

/* ---- Abstandsfunktionen (µm) ---- */

export function sdRundkasten(x: number, y: number, hb: number, hh: number, r: number): number {
  const qx = Math.abs(x) - hb + r, qy = Math.abs(y) - hh + r;
  const ex = qx > 0 ? qx : 0, ey = qy > 0 ? qy : 0;
  return Math.sqrt(ex * ex + ey * ey) + Math.min(Math.max(qx, qy), 0) - r;
}

export function sdEllipse(x: number, y: number, a: number, b: number): number {
  const k = Math.sqrt((x * x) / (a * a) + (y * y) / (b * b));
  return (k - 1) * Math.min(a, b);
}

/** Kapsel von (ax, ay) nach (bx, by), Radius läuft von ra nach rb. */
export function sdKapsel(
  x: number, y: number, ax: number, ay: number, bx: number, by: number, ra: number, rb = ra,
): number {
  const dx = bx - ax, dy = by - ay;
  const l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l));
  const ex = x - ax - dx * t, ey = y - ay - dy * t;
  return Math.sqrt(ex * ex + ey * ey) - ra - (rb - ra) * t;
}

export function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k);
}

/** Fester Wert 0..1 zu einem Gitterpunkt. */
export function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Weiches Rauschen -1..1, macht Ränder unregelmäßig. */
export function rauschen(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return (a + (b - a) * u + (c - a + (a - b - c + d) * u) * v) * 2 - 1;
}

/**
 * Zellverband mit gemeinsamen Wänden (Voronoi über einem gestreuten Sechseckgitter).
 * Die Saaten liegen fest in der Welt und werden einmal ausgerechnet.
 */
export class Waben {
  /** Abstand zur nächsten Wand (µm) und Lage zur Zellmitte, gesetzt von suche(). */
  rand = 0;
  dx = 0;
  dy = 0;
  private readonly spalten: number;
  private readonly zeilen: number;
  private readonly i0: number;
  private readonly j0: number;
  private readonly px: Float64Array;
  private readonly py: Float64Array;

  constructor(kasten: Kasten, readonly s: number, saat: number) {
    this.i0 = Math.floor(kasten.x0 / s) - 2;
    this.j0 = Math.floor(kasten.y0 / (s * 0.866)) - 2;
    this.spalten = Math.ceil((kasten.x1 - kasten.x0) / s) + 5;
    this.zeilen = Math.ceil((kasten.y1 - kasten.y0) / (s * 0.866)) + 5;
    this.px = new Float64Array(this.spalten * this.zeilen);
    this.py = new Float64Array(this.spalten * this.zeilen);
    for (let j = 0; j < this.zeilen; j++) {
      const gj = j + this.j0;
      for (let i = 0; i < this.spalten; i++) {
        const gi = i + this.i0, n = j * this.spalten + i;
        this.px[n] = (gi + 0.5 * (gj & 1) + (hash2(gi, gj, saat) - 0.5) * 0.6) * s;
        this.py[n] = (gj + (hash2(gi, gj, saat + 1) - 0.5) * 0.55) * s * 0.866;
      }
    }
  }

  /** Nummer der Zelle am Punkt (x, y). */
  suche(x: number, y: number): number {
    const s = this.s;
    const jm = Math.round(y / (s * 0.866)) - this.j0;
    let d1 = Infinity, d2 = Infinity, beste = 0;
    for (let j = jm - 1; j <= jm + 1; j++) {
      if (j < 0 || j >= this.zeilen) continue;
      const im = Math.round(x / s - 0.5 * ((j + this.j0) & 1)) - this.i0;
      for (let i = im - 1; i <= im + 1; i++) {
        if (i < 0 || i >= this.spalten) continue;
        const n = j * this.spalten + i;
        const ex = x - this.px[n], ey = y - this.py[n];
        const d = ex * ex + ey * ey;
        if (d < d1) {
          d2 = d1; d1 = d; beste = n; this.dx = ex; this.dy = ey;
        } else if (d < d2) d2 = d;
      }
    }
    this.rand = (Math.sqrt(d2) - Math.sqrt(d1)) / 2;
    return beste;
  }
}
