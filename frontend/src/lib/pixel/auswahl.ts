/**
 * Pixel-Studio: Auswahl als Rechteck mit optionaler Maske (Lasso, Zauberstab, Kombinationen).
 * `maske` hat w × h Werte (1 = ausgewählt) relativ zu (x, y); ohne Maske ist das ganze Rechteck gewählt.
 */
import { linie, type Punkt, type Rahmen } from "./werkzeuge";

export interface Auswahl extends Rahmen { maske?: Uint8Array | null }

export const drin = (a: Auswahl, x: number, y: number) =>
  x >= a.x && y >= a.y && x < a.x + a.w && y < a.y + a.h && (!a.maske || a.maske[(y - a.y) * a.w + (x - a.x)] === 1);

/** Maske über die ganze Leinwand → knappe Auswahl (null, wenn leer) */
export function ausMaske(m: Uint8Array, W: number, H: number): Auswahl | null {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, maske = new Uint8Array(w * h);
  let voll = true;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = m[(y0 + y) * W + x0 + x] ? 1 : 0; maske[y * w + x] = v; if (!v) voll = false; }
  return { x: x0, y: y0, w, h, maske: voll ? null : maske };
}

/** Auswahl → Maske über die ganze Leinwand */
export function zuMaske(a: Auswahl | null, W: number, H: number): Uint8Array {
  const m = new Uint8Array(W * H);
  if (!a) return m;
  for (let y = Math.max(0, a.y); y < Math.min(H, a.y + a.h); y++) for (let x = Math.max(0, a.x); x < Math.min(W, a.x + a.w); x++) if (drin(a, x, y)) m[y * W + x] = 1;
  return m;
}

/** neu, dazu (Shift) oder weg (Alt) */
export function kombinieren(alt: Auswahl | null, neu: Auswahl | null, art: "neu" | "dazu" | "weg", W: number, H: number): Auswahl | null {
  if (art === "neu" || !alt) return art === "weg" ? null : neu;
  const a = zuMaske(alt, W, H), b = zuMaske(neu, W, H);
  for (let i = 0; i < a.length; i++) a[i] = art === "dazu" ? a[i] | b[i] : a[i] & (b[i] ^ 1);
  return ausMaske(a, W, H);
}

/** Lasso: Pixel, deren Mitte im Vieleck liegt, plus der Rand selbst (Pfad wird geschlossen) */
export function lasso(pfad: Punkt[], W: number, H: number): Auswahl | null {
  if (!pfad.length) return null;
  const m = new Uint8Array(W * H), n = pfad.length;
  if (n >= 3) for (let y = 0; y < H; y++) {
    const py = y + 0.5, xs: number[] = [];
    for (let i = 0; i < n; i++) {
      const [ax, ay] = pfad[i], [bx, by] = pfad[(i + 1) % n];
      const y0 = ay + 0.5, y1 = by + 0.5;
      if ((y0 <= py) !== (y1 <= py)) xs.push(ax + 0.5 + (py - y0) / (y1 - y0) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x < Math.min(W, Math.ceil(xs[k + 1] - 0.5)); x++) m[y * W + x] = 1;
  }
  // der Rand (auch die schließende Kante) gehört dazu
  for (let i = 0; i < n; i++) for (const [x, y] of linie(pfad[i][0], pfad[i][1], pfad[(i + 1) % n][0], pfad[(i + 1) % n][1]))
    if (x >= 0 && y >= 0 && x < W && y < H) m[y * W + x] = 1;
  return ausMaske(m, W, H);
}

/** Zauberstab: gleicher Palettenwert, zusammenhängend (4er-Nachbarn) oder überall */
export function zauberstab(z: Uint8Array, W: number, H: number, x: number, y: number, ueberall = false): Auswahl | null {
  if (x < 0 || y < 0 || x >= W || y >= H) return null;
  const v = z[y * W + x], m = new Uint8Array(W * H);
  if (ueberall) { for (let i = 0; i < z.length; i++) if (z[i] === v) m[i] = 1; return ausMaske(m, W, H); }
  const stapel = [y * W + x];
  m[y * W + x] = 1;
  while (stapel.length) {
    const i = stapel.pop()!, px = i % W;
    const nb = [px > 0 ? i - 1 : -1, px < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < z.length - W ? i + W : -1];
    for (const j of nb) if (j >= 0 && !m[j] && z[j] === v) { m[j] = 1; stapel.push(j); }
  }
  return ausMaske(m, W, H);
}

/** Pixel der Auswahl als eigene Zelle (außerhalb der Maske 0) */
export function ausschnittAuswahl(z: Uint8Array, W: number, a: Auswahl): Uint8Array {
  const n = new Uint8Array(a.w * a.h);
  for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) if (!a.maske || a.maske[j * a.w + i]) n[j * a.w + i] = z[(a.y + j) * W + a.x + i];
  return n;
}

/** Pixel der Auswahl durchsichtig machen */
export function leeren(z: Uint8Array, W: number, a: Auswahl) {
  for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) if (!a.maske || a.maske[j * a.w + i]) z[(a.y + j) * W + a.x + i] = 0;
}

/** Kanten der Auswahl (für die »Ameisen«): je Pixelkante [x0, y0, x1, y1] in Pixelkoordinaten */
export function kanten(a: Auswahl): [number, number, number, number][] {
  if (!a.maske) return [[a.x, a.y, a.x + a.w, a.y], [a.x + a.w, a.y, a.x + a.w, a.y + a.h], [a.x, a.y + a.h, a.x + a.w, a.y + a.h], [a.x, a.y, a.x, a.y + a.h]];
  const aus: [number, number, number, number][] = [], m = a.maske, w = a.w, h = a.h;
  const an = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!an(x, y)) continue;
    const X = a.x + x, Y = a.y + y;
    if (!an(x, y - 1)) aus.push([X, Y, X + 1, Y]);
    if (!an(x, y + 1)) aus.push([X, Y + 1, X + 1, Y + 1]);
    if (!an(x - 1, y)) aus.push([X, Y, X, Y + 1]);
    if (!an(x + 1, y)) aus.push([X + 1, Y, X + 1, Y + 1]);
  }
  return aus;
}
