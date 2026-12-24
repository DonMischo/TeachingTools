/**
 * Mittelrippe: Oberhaut unten, Kollenchym, große Parenchymzellen, Ring aus Sklerenchym,
 * darin Xylem in Strahlen oben und Phloem als Sichel unten.
 */
import { zufallsquelle } from "../bausteine/zufall";
import { F, HAUT, WASSER } from "./palette";
import { RIPPE, bauch, randOben, randUnten } from "./gewebeForm";
import { BREIT, HOCH, Stift, Waben, hash2, rauschen, ton, type Kasten } from "./raster";

const BUENDEL = { x: RIPPE.x, y: 152, a: 215, b: 122 };
/** Mittelpunkt der Sicheln: Xylem innen, Phloem außen darunter. */
const FOKUS = { x: RIPPE.x, y: 22 };
const KASTEN: Kasten = { x0: RIPPE.x - RIPPE.halb - 10, y0: -90, x1: RIPPE.x + RIPPE.halb + 10, y1: 430 };

export interface Gefaess { x: number; y: number; r: number }
export interface Rippe {
  gefaesse: Gefaess[];
  kolle: Waben; mark: Waben; skler: Waben; holz: Waben; sieb: Waben;
}

export function erzeugeRippe(seed: number): Rippe {
  const rnd = zufallsquelle(seed);
  const gefaesse: Gefaess[] = [];
  for (let k = 0; k < 13; k++) {
    // Winkel gegen die Senkrechte nach unten
    const w = (k - 6) * 0.17 + (rnd() - 0.5) * 0.03;
    let weit = 98 + rnd() * 9;
    const ende = 190 - Math.abs(k - 6) * 3;
    while (weit < ende) {
      const r = 3.8 + ((weit - 98) / 90) * 5.5 + rnd() * 1.4;
      weit += r;
      gefaesse.push({ x: FOKUS.x + Math.sin(w) * weit, y: FOKUS.y + Math.cos(w) * weit, r });
      weit += r + 1 + rnd() * 2;
    }
  }
  return {
    gefaesse,
    kolle: new Waben(KASTEN, 19, seed + 1),
    mark: new Waben(KASTEN, 40, seed + 2),
    skler: new Waben(KASTEN, 13, seed + 3),
    holz: new Waben(KASTEN, 11, seed + 4),
    sieb: new Waben(KASTEN, 14, seed + 5),
  };
}

/* ---- Abstand zur Unterseite, einmal als Gitter ausgerechnet ---- */

const SCHRITT = 3;
const GB = Math.ceil((KASTEN.x1 - KASTEN.x0) / SCHRITT) + 1, GH = Math.ceil((KASTEN.y1 - KASTEN.y0) / SCHRITT) + 1;
let abstand: Float32Array | null = null, bogen: Float32Array | null = null;

function gitter(): void {
  if (abstand) return;
  const n = Math.ceil((KASTEN.x1 - KASTEN.x0) / 2) + 1;
  const lx = new Float64Array(n), ly = new Float64Array(n), ls = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    lx[i] = KASTEN.x0 + i * 2;
    ly[i] = randUnten(lx[i]);
    if (i) ls[i] = ls[i - 1] + Math.hypot(2, ly[i] - ly[i - 1]);
  }
  abstand = new Float32Array(GB * GH);
  bogen = new Float32Array(GB * GH);
  for (let j = 0; j < GH; j++) {
    const y = KASTEN.y0 + j * SCHRITT;
    for (let i = 0; i < GB; i++) {
      const x = KASTEN.x0 + i * SCHRITT;
      const mitte = Math.min(n - 1, Math.round((i * SCHRITT) / 2));
      let best = (ly[mitte] - y) ** 2 + (lx[mitte] - x) ** 2, wo = mitte;
      for (const r of [-1, 1]) {
        for (let k = mitte + r; k >= 0 && k < n && (lx[k] - x) ** 2 < best; k += r) {
          const d = (lx[k] - x) ** 2 + (ly[k] - y) ** 2;
          if (d < best) { best = d; wo = k; }
        }
      }
      abstand[j * GB + i] = Math.sqrt(best);
      bogen[j * GB + i] = ls[wo];
    }
  }
}

/** Gehört der Punkt zur Rippe (und nicht zum dünnen Blatt)? */
function inRippe(x: number, y: number): boolean {
  const dx = Math.abs(x - RIPPE.x);
  // ausgefranster Übergang ins dünne Blatt: Palisaden und Schwamm liegen darüber
  // schräge Schulter statt Kante
  const t = Math.min(1, Math.max(0, (y + 45) / 80));
  const grenze = 312 + t * (48 + 18 * rauschen(y / 17, 0.5, 33));
  return dx < grenze || (y > 46.5 && bauch(x) > 0.004);
}

export function zeichneRippe(stift: Stift, r: Rippe, teil: number): void {
  if (!stift.sichtbar(KASTEN)) return;
  gitter();
  const px = stift.px, fern = px > 2.6;
  const { farbe, teil: teile } = stift.bild;
  const ax = Math.max(0, stift.sx(KASTEN.x0)), bx = Math.min(BREIT - 1, stift.sx(KASTEN.x1));
  const ay = Math.max(0, stift.sy(KASTEN.y0)), by = Math.min(HOCH - 1, stift.sy(KASTEN.y1));
  const duenn = (w: number) => Math.max(w, px * 0.55);
  for (let sx = ax; sx <= bx; sx++) {
    const x = stift.xUm(sx), oben = randOben(x), unten = randUnten(x);
    const gi = Math.round((x - KASTEN.x0) / SCHRITT);
    for (let sy = ay; sy <= by; sy++) {
      const y = stift.yUm(sy);
      if (y < oben || y > unten || !inRippe(x, y)) continue;
      const g = Math.round((y - KASTEN.y0) / SCHRITT) * GB + gi;
      const du = abstand![g], d = Math.min(du, y - oben + 1);
      const ex = (x - BUENDEL.x) / BUENDEL.a, ey = (y - BUENDEL.y) / BUENDEL.b;
      const q = Math.sqrt(ex * ex + ey * ey);
      let c: number;
      if (du < Math.max(2, px)) {
        c = F.haut2;
      } else if (du < 17) {
        // Oberhaut entlang der Kontur
        const s = bogen![g] / 19;
        const wand = !fern && ((s - Math.floor(s)) * 19 < px || du > 17 - px || du < 2 + px);
        c = wand ? F.haut2 : ton(HAUT, (du - 2) / 26 + 0.12, sx, sy, 0.25);
      } else if (d < 56 && q > 1.2) {
        r.kolle.suche(x, y);
        // dicke Wände, ruhiges Lumen
        const k = r.kolle;
        if (k.rand < duenn(3.6)) c = fern || k.rand > 1.4 || k.dx + k.dy < 0 ? F.haut2 : F.haut1;
        else c = fern ? F.haut1 : k.dx + k.dy > 3 ? F.haut1 : F.haut0;
      } else if (q < 1) {
        c = imBuendel(stift, r, x, y);
      } else if (q < 1.17) {
        r.skler.suche(x, y);
        if (fern) c = r.skler.rand < 1.5 ? F.haut2 : q < 1.085 ? F.haut3 : F.haut2;
        else if (r.skler.rand < duenn(3.4)) c = r.skler.dx + r.skler.dy < 0 ? F.haut3 : F.haut2;
        else c = r.skler.dx * r.skler.dx + r.skler.dy * r.skler.dy < 5 ? F.haut1 : F.haut2;
      } else {
        r.mark.suche(x, y);
        const m = r.mark, weit = Math.sqrt(m.dx * m.dx + m.dy * m.dy);
        if (weit > m.s * 0.57 && m.rand < 6) c = F.luft1;
        else if (m.rand < duenn(1.5)) c = m.dx + m.dy < 0 ? F.haut2 : F.haut1;
        else if (!fern && m.rand < 1.5 + px) c = F.gruen0;
        else c = ton([F.gruen1, F.haut0, F.haut1, F.haut2], 0.36 + (m.dx * 0.35 + m.dy * 0.65) / m.s * 0.75, sx, sy, 0.22);
      }
      const i = sy * BREIT + sx;
      farbe[i] = c;
      teile[i] = teil;
    }
  }

  for (const v of r.gefaesse) {
    const dick = Math.max(2.4, px * 0.9), a = v.r + dick * 0.4;
    stift.feld({ x0: v.x - a, y0: v.y - a, x1: v.x + a, y1: v.y + a }, (x, y, sx, sy) => {
      const ex = x - v.x, ey = y - v.y, d = Math.sqrt(ex * ex + ey * ey);
      if (d >= a) return;
      let c: number;
      if (d > a - Math.min(dick, a * 0.45)) c = ex + ey < 0 ? (fern ? F.haut3 : F.wachs) : F.haut2;
      else c = ton(WASSER, 0.3 + (ex * 0.35 + ey * 0.65) / v.r * 0.55, sx, sy, 0.25);
      if (!fern && d >= a - px) c = F.gruen0;
      stift.setze(sx, sy, c, teil);
    });
    if (v.r > px * 2.5) stift.punkt(v.x - v.r * 0.3, v.y - v.r * 0.3, F.wasser3);
  }
}

/** Alles innerhalb des Sklerenchymrings: Sicheln um einen Punkt darüber. */
function imBuendel(stift: Stift, r: Rippe, x: number, y: number): number {
  const px = stift.px, fern = px > 2.6;
  const ex = x - FOKUS.x, ey = y - FOKUS.y;
  const weit = Math.sqrt(ex * ex + ey * ey);
  const w = Math.atan2(ex, ey);
  // Die Sicheln laufen zu den Enden hin spitz aus.
  const spitz = Math.max(0, (Math.abs(w) - 0.72) / 0.45);
  if (Math.abs(w) < 1.17) {
    // Phloem: kleine Zellen, bernsteinfarben
    if (weit > 207 + spitz * 14 && weit < 247 - spitz * 20) {
      r.sieb.suche(x, y);
      if (r.sieb.rand < Math.max(1.2, px * 0.4)) return fern ? F.zucker1 : r.sieb.dx + r.sieb.dy < 0 ? F.haut2 : F.haut1;
      if (hash2(Math.round(x - r.sieb.dx), Math.round(y - r.sieb.dy), 9) < 0.2) return F.gruen0;
      return r.sieb.dx + r.sieb.dy > 3 ? F.zucker1 : r.sieb.dx + r.sieb.dy > -3 ? F.zucker0 : F.gruen1;
    }
    // Kambium: dünne flache Zellen
    if (weit >= 195 && weit <= 207 + spitz * 14) {
      return !fern && (weit - 195) % 6 < px ? F.haut1 : F.gruen2;
    }
    // Xylem: verholzte helle Wände, dazwischen dunkle Markstrahlen
    if (weit > 92 + spitz * 40 && weit < 195) {
      const strahl = (w + 6 * 0.17 + 0.085) / 0.17;
      if (Math.abs(strahl - Math.round(strahl)) * 0.17 * weit < Math.max(2.2, px * 0.5)) return F.gruen1;
      r.holz.suche(x, y);
      if (r.holz.rand < Math.max(1.3, px * 0.4)) return F.haut2;
      return r.holz.dx + r.holz.dy > 0 ? F.haut1 : F.haut0;
    }
  }
  r.holz.suche(x, y);
  if (r.holz.rand < Math.max(1.1, px * 0.3)) return F.haut0;
  return r.holz.dx + r.holz.dy > 1 ? F.gruen1 : F.gruen0;
}
