/**
 * Pixel-Studio: weitere Formen im aufgezogenen Rahmen — 2D (Dreieck, Vieleck, Stern, Herz …) und 3D-Körper
 * (Quader, Pyramide, Kugel, Zylinder, Kegel) in Pixelgrafik-Art: Licht von oben links, Flächen in Tonstufen.
 *
 * Ergebnis: `rand` (Umriss und Körperkanten, bekommt die linke Farbe) und `flaechen` mit Tonstufe je Pixel
 * (0 = Grundfarbe, negativ = heller, positiv = dunkler; der Editor tönt die rechte Farbe entlang der Palette ab).
 * Gerechnet wird mit Pixelmitten; Ecken und Kanten werden zusätzlich als Linien gesetzt, damit spitze Zacken bleiben.
 */
import { linie } from "./werkzeuge";

type Punkt = [number, number];
export type Form2D = "dreieck" | "rechtwinklig" | "raute" | "vieleck" | "stern" | "herz" | "pfeil" | "kreuz" | "abgerundet";
export type Koerper = "quader" | "pyramide" | "kugel" | "zylinder" | "kegel";

export const FORMEN_2D: { id: Form2D; icon: string; label: string }[] = [
  { id: "dreieck", icon: "△", label: "Dreieck" },
  { id: "rechtwinklig", icon: "◺", label: "Rechtwinkliges Dreieck" },
  { id: "raute", icon: "◇", label: "Raute" },
  { id: "vieleck", icon: "⬠", label: "Vieleck" },
  { id: "stern", icon: "☆", label: "Stern" },
  { id: "herz", icon: "♡", label: "Herz" },
  { id: "pfeil", icon: "➪", label: "Pfeil" },
  { id: "kreuz", icon: "✚", label: "Kreuz" },
  { id: "abgerundet", icon: "▢", label: "Abgerundetes Rechteck" },
];
export const KOERPER: { id: Koerper; icon: string; label: string }[] = [
  { id: "quader", icon: "🧊", label: "Würfel / Quader" },
  { id: "pyramide", icon: "🔺", label: "Pyramide" },
  { id: "kugel", icon: "🔵", label: "Kugel" },
  { id: "zylinder", icon: "🥫", label: "Zylinder" },
  { id: "kegel", icon: "🍦", label: "Kegel" },
];

export interface FormEinst { ecken: number; innen: number; drehung: number }
export const FORM_EINST: FormEinst = { ecken: 5, innen: 45, drehung: 0 };
export interface FormErgebnis { rand: Punkt[]; flaechen: [Punkt, number][] }

const LEER = -99;
/** Licht von oben links vorn */
const LICHT = (() => { const v = [-0.45, -0.55, 0.7], l = Math.hypot(...v); return v.map(x => x / l); })();
const ton = (i: number) => (i > 0.88 ? -2 : i > 0.62 ? -1 : i > 0.32 ? 0 : i > 0.08 ? 1 : 2);

class Raster {
  readonly w: number; readonly h: number; readonly ton: Int8Array; readonly kante: Uint8Array;
  constructor(readonly ax: number, readonly ay: number, bx: number, by: number) {
    this.w = bx - ax + 1; this.h = by - ay + 1;
    this.ton = new Int8Array(this.w * this.h).fill(LEER); this.kante = new Uint8Array(this.w * this.h);
  }
  private i(x: number, y: number) { const lx = x - this.ax, ly = y - this.ay; return lx < 0 || ly < 0 || lx >= this.w || ly >= this.h ? -1 : ly * this.w + lx; }
  /** jedes Pixel, dessen Mitte `drin` erfüllt, bekommt den Ton */
  fuelle(drin: (x: number, y: number) => boolean, t: number | ((x: number, y: number) => number)) {
    for (let y = this.ay; y < this.ay + this.h; y++) for (let x = this.ax; x < this.ax + this.w; x++)
      if (drin(x + 0.5, y + 0.5)) this.ton[this.i(x, y)] = typeof t === "number" ? t : t(x + 0.5, y + 0.5);
  }
  vieleck(pts: Punkt[], t: number) { this.fuelle((x, y) => imVieleck(pts, x, y), t); }
  /** Kanten als Pixellinien (Ecken auf Pixel gerundet und in den Rahmen gekappt) */
  kanten(pts: Punkt[], geschlossen = true) {
    const px = (p: Punkt): Punkt => [Math.max(this.ax, Math.min(this.ax + this.w - 1, Math.floor(p[0]))), Math.max(this.ay, Math.min(this.ay + this.h - 1, Math.floor(p[1])))];
    for (let k = 0; k < pts.length - (geschlossen ? 0 : 1); k++) {
      const [a, b] = [px(pts[k]), px(pts[(k + 1) % pts.length])];
      for (const [x, y] of linie(a[0], a[1], b[0], b[1])) { const i = this.i(x, y); if (i >= 0) { this.kante[i] = 1; if (this.ton[i] === LEER) this.ton[i] = 0; } }
    }
  }
  /** Rand eines Teilbereichs (z. B. Deckel eines Zylinders) als Kante markieren */
  kanteUm(drin: (x: number, y: number) => boolean) {
    for (let y = this.ay; y < this.ay + this.h; y++) for (let x = this.ax; x < this.ax + this.w; x++)
      if (drin(x + 0.5, y + 0.5) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !drin(x + dx + 0.5, y + dy + 0.5))) this.kante[this.i(x, y)] = 1;
  }
  ergebnis(): FormErgebnis {
    const rand: Punkt[] = [], flaechen: [Punkt, number][] = [];
    const leer = (x: number, y: number) => { const i = this.i(x, y); return i < 0 || this.ton[i] === LEER; };
    for (let ly = 0; ly < this.h; ly++) for (let lx = 0; lx < this.w; lx++) {
      const i = ly * this.w + lx, x = lx + this.ax, y = ly + this.ay;
      if (this.ton[i] === LEER) continue;
      if (this.kante[i] || leer(x + 1, y) || leer(x - 1, y) || leer(x, y + 1) || leer(x, y - 1)) rand.push([x, y]);
      else flaechen.push([[x, y], this.ton[i]]);
    }
    return { rand, flaechen };
  }
}

export function imVieleck(pts: Punkt[], x: number, y: number): boolean {
  let drin = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) drin = !drin;
  }
  return drin;
}

/** Rahmen in Pixel- und Kontinuums-Koordinaten (Pixel x reicht von x bis x + 1) */
function rahmen(x0: number, y0: number, x1: number, y1: number) {
  const ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1);
  const X0 = ax, X1 = bx + 1, Y0 = ay, Y1 = by + 1;
  return { ax, ay, bx, by, X0, X1, Y0, Y1, cx: (X0 + X1) / 2, cy: (Y0 + Y1) / 2, rx: (X1 - X0) / 2, ry: (Y1 - Y0) / 2 };
}

function drehe(pts: Punkt[], cx: number, cy: number, grad: number): Punkt[] {
  if (!grad) return pts;
  const w = (grad * Math.PI) / 180, c = Math.cos(w), s = Math.sin(w);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
}

export function form2d(art: Form2D, x0: number, y0: number, x1: number, y1: number, e: FormEinst = FORM_EINST): FormErgebnis {
  const { ax, ay, bx, by, X0, X1, Y0, Y1, cx, cy, rx, ry } = rahmen(x0, y0, x1, y1);
  const r = new Raster(ax, ay, bx, by), w = X1 - X0, h = Y1 - Y0;
  const n = Math.max(3, Math.min(32, Math.round(e.ecken))), start = -Math.PI / 2 + (e.drehung * Math.PI) / 180;
  let pts: Punkt[] | null = null;
  switch (art) {
    case "dreieck": pts = [[cx, Y0], [X1, Y1], [X0, Y1]]; break;
    case "rechtwinklig": pts = [[X0, Y0], [X1, Y1], [X0, Y1]]; break;
    case "raute": pts = [[cx, Y0], [X1, cy], [cx, Y1], [X0, cy]]; break;
    case "vieleck": pts = Array.from({ length: n }, (_, k) => [cx + rx * Math.cos(start + (2 * Math.PI * k) / n), cy + ry * Math.sin(start + (2 * Math.PI * k) / n)]); break;
    case "stern": {
      const f = Math.max(0.1, Math.min(0.95, e.innen / 100));
      pts = Array.from({ length: 2 * n }, (_, k) => { const a = start + (Math.PI * k) / n, q = k % 2 ? f : 1; return [cx + rx * q * Math.cos(a), cy + ry * q * Math.sin(a)]; });
      break;
    }
    case "pfeil": { const hx = X0 + w * 0.55, s = h * 0.2; pts = [[X0, cy - s], [hx, cy - s], [hx, Y0], [X1, cy], [hx, Y1], [hx, cy + s], [X0, cy + s]]; break; }
    case "kreuz": {
      const a = X0 + w / 3, b = X0 + (2 * w) / 3, c = Y0 + h / 3, d = Y0 + (2 * h) / 3;
      pts = [[a, Y0], [b, Y0], [b, c], [X1, c], [X1, d], [b, d], [b, Y1], [a, Y1], [a, d], [X0, d], [X0, c], [a, c]];
      break;
    }
    case "herz":
      r.fuelle((x, y) => { const u = ((x - cx) / rx) * 1.14, v = 1.25 - ((y - Y0) / h) * 2.3; return (u * u + v * v - 1) ** 3 - u * u * v ** 3 <= 0; }, 0);
      break;
    case "abgerundet": {
      const rr = Math.min(w, h) * 0.28;
      r.fuelle((x, y) => { const dx = Math.max(X0 + rr - x, 0, x - (X1 - rr)), dy = Math.max(Y0 + rr - y, 0, y - (Y1 - rr)); return dx * dx + dy * dy <= rr * rr; }, 0);
      break;
    }
  }
  if (pts) {
    // Dreieck, Pfeil und Kreuz lassen sich auch drehen (Vieleck und Stern drehen über den Startwinkel)
    if (art !== "vieleck" && art !== "stern") pts = drehe(pts, cx, cy, e.drehung);
    r.vieleck(pts, 0);
    r.kanten(pts);
  }
  return r.ergebnis();
}

export function koerper3d(art: Koerper, x0: number, y0: number, x1: number, y1: number): FormErgebnis {
  const { ax, ay, bx, by, X0, X1, Y0, Y1, cx, cy, rx, ry } = rahmen(x0, y0, x1, y1);
  const r = new Raster(ax, ay, bx, by), w = X1 - X0, h = Y1 - Y0;
  // Rauten im Pixelgrafik-Isometrie-Maß 2:1 (halbe Höhe = Breite / 4), bei flachen Rahmen gestaucht
  const q = Math.min(w / 4, h * 0.4);
  const eh = Math.min(w / 4, h / 3);
  const seite = (nx: number, nyNeigung = 0) => { const nz = Math.sqrt(Math.max(0, 1 - nx * nx)); return ton(nx * LICHT[0] + nyNeigung * LICHT[1] + nz * LICHT[2]); };
  switch (art) {
    case "quader": {
      const T: Punkt = [cx, Y0], L: Punkt = [X0, Y0 + q], R: Punkt = [X1, Y0 + q], F: Punkt = [cx, Y0 + 2 * q];
      const L2: Punkt = [X0, Y1 - q], R2: Punkt = [X1, Y1 - q], F2: Punkt = [cx, Y1];
      r.vieleck([T, R, F, L], -1); r.vieleck([L, F, F2, L2], 0); r.vieleck([F, R, R2, F2], 1);
      r.kanten([T, R, R2, F2, L2, L]); r.kanten([L, F, R], false); r.kanten([F, F2], false);
      break;
    }
    case "pyramide": {
      const A: Punkt = [cx, Y0], L: Punkt = [X0, Y1 - q], F: Punkt = [cx, Y1], R: Punkt = [X1, Y1 - q];
      r.vieleck([A, L, F], -1); r.vieleck([A, F, R], 1);
      r.kanten([A, R, F, L]); r.kanten([A, F], false);
      break;
    }
    case "kugel": {
      const drin = (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
      r.fuelle(drin, (x, y) => { const nx = (x - cx) / rx, ny = (y - cy) / ry, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); return ton(nx * LICHT[0] + ny * LICHT[1] + nz * LICHT[2]); });
      break;
    }
    case "zylinder": {
      const oben = Y0 + eh, unten = Y1 - eh;
      const deckel = (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - oben) / eh) ** 2 <= 1;
      const mantel = (x: number, y: number) => Math.abs(x - cx) <= rx && ((y >= oben && y <= unten) || ((x - cx) / rx) ** 2 + ((y - unten) / eh) ** 2 <= 1);
      r.fuelle((x, y) => mantel(x, y) && !deckel(x, y), (x) => seite((x - cx) / rx));
      r.fuelle(deckel, -1);
      r.kanteUm(deckel);
      break;
    }
    case "kegel": {
      const basis = Y1 - eh;
      const breite = (y: number) => (y <= basis ? rx * ((y - Y0) / (basis - Y0)) : rx);
      const drin = (x: number, y: number) => (y >= Y0 && y <= basis && Math.abs(x - cx) <= breite(y)) || (y > basis && ((x - cx) / rx) ** 2 + ((y - basis) / eh) ** 2 <= 1);
      r.fuelle(drin, (x, y) => seite(Math.max(-1, Math.min(1, (x - cx) / Math.max(0.5, breite(Math.min(y, basis))))), -0.35));
      r.kanten([[cx, Y0], [X0, basis]], false); r.kanten([[cx, Y0], [X1, basis]], false);
      break;
    }
  }
  return r.ergebnis();
}
