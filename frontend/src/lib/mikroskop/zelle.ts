/**
 * Innenleben der Palisadenzellen, sobald die Vergrößerung reicht (px < 0,35 µm):
 * Zellwand, Membran, Plasma, Vakuole, Zellkern, Mitochondrien, Chloroplasten.
 * Jede Schicht blendet gerastert ein, nichts springt.
 */
import { wellen, zeichneChloroplast } from "./chloroplast";
import { zeichneGewebe, type Chloroplast, type Gewebe, type Palisade } from "./gewebe";
import { DUNKLER, F, GRUEN, HAUT, HELLER } from "./palette";
import { BREIT, HOCH, Stift, hash2, schwelle, smin, ton } from "./raster";
import { TEIL_NR } from "./teile";

export interface SzeneWahl {
  /** Zeit in Sekunden, für die Bewegung in Schritten. */
  t: number;
  /** Füllung der Stärkekörner im Ziel-Chloroplasten 0..1. */
  staerke: number;
}

/** Ab diesem Maßstab (µm je Pixel) wird das Innenleben gezeichnet. */
export const INNEN_AB = 0.35;

const WAND = 0.82;
const KERN = { x: 3.95, y: -14, a: 2.3, b: 3.05 };

/** 0..1: wie weit ein Detail eingeblendet ist, wenn es zwischen ab und voll erscheint. */
const blende = (px: number, ab: number, voll: number): number => Math.min(1, Math.max(0, (ab - px) / (ab - voll)));

const SAFT: readonly number[] = [F.luft0, F.luft1, F.luft2, F.haut0, F.haut1, F.haut2, F.haut3];
const PLASMA: readonly number[] = [F.gruen0, F.gruen1, F.gruen2, F.gruen3];
const KUGEL: readonly number[] = [F.luft1, F.wasser0, F.kohle0, F.kern, F.kern, F.kohle1];

/** Rand der Zelle an einer Stelle: Tiefe in µm und Richtung nach außen. Wie im Gewebebild. */
const ort = { d: 0, nx: 0, ny: 0 };
function randAbstand(z: Palisade, x: number, y: number, l: number, r: number): void {
  const oben = y - z.oben, unten = z.unten - y;
  const ab = oben < unten ? oben : unten;
  const rund = Math.min(z.rund, (r - l) / 2);
  const dl = x - l, dr = r - x;
  if (ab < rund) {
    const ex = Math.max(l + rund - x, x - (r - rund)), ey = rund - ab;
    if (ex > 0) {
      const w = Math.sqrt(ex * ex + ey * ey) || 1;
      ort.d = rund - w;
      ort.nx = (dl < dr ? -ex : ex) / w;
      ort.ny = (oben < unten ? -ey : ey) / w;
      return;
    }
  }
  const seite = dl < dr ? dl : dr;
  if (seite < ab) { ort.d = seite; ort.nx = dl < dr ? -1 : 1; ort.ny = 0; }
  else { ort.d = ab; ort.nx = 0; ort.ny = oben < unten ? -1 : 1; }
}

interface Mito { x: number; y: number; winkel: number; laenge: number }

/** Mitochondrien in den Lücken zwischen den Chloroplasten an den Wänden. */
function mitochondrien(z: Palisade, chl: readonly Chloroplast[], ziel: boolean): Mito[] {
  const liste: Mito[] = [];
  for (const seite of [-1, 1]) {
    const wand = chl.filter((c) => c.hell > 0 && Math.sign(c.x - z.cx) === seite && Math.abs(c.x - z.cx) > z.breite * 0.22)
      .sort((a, b) => a.y - b.y);
    for (let i = 0; i + 1 < wand.length; i++) {
      const h = hash2(z.id, i, 40 + seite);
      if (h > (ziel ? 0.85 : 0.4)) continue;
      const y = (wand[i].y + wand[i + 1].y) / 2;
      if (ziel && seite < 0 && Math.abs(y - KERN.y) < 4.5) continue;
      liste.push({
        x: (seite < 0 ? z.links(y) + 2.6 : z.rechts(y) - 2.6) + (h - 0.4), y,
        winkel: (hash2(z.id, i, 50) - 0.5) * 1.3 + (h < 0.4 ? 0 : 1.2), laenge: 1.65 + hash2(z.id, i, 60) * 0.55,
      });
    }
  }
  if (ziel) {
    liste.splice(5);
    liste.push({ x: z.cx - 2.3, y: z.unten - 6.4, winkel: 0.5, laenge: 2 }, { x: KERN.x + 2.9, y: KERN.y + 3.4, winkel: -0.7, laenge: 1.8 });
  }
  return liste;
}

interface Ell { x: number; y: number; cos: number; sin: number; ia: number; ib: number; b: number }
const alsEll = (c: Chloroplast): Ell =>
  ({ x: c.x, y: c.y, cos: Math.cos(c.winkel), sin: Math.sin(c.winkel), ia: 2 / c.laenge, ib: 2 / c.dicke, b: c.dicke / 2 });

/** Abstand zu einer gedrehten Ellipse, genau genug für weiche Ränder. */
function ellAbstand(x: number, y: number, c: Ell): number {
  const dx = x - c.x, dy = y - c.y;
  if (dx > 5 || dx < -5) return 9;
  const u = (dx * c.cos + dy * c.sin) * c.ia, v = (dy * c.cos - dx * c.sin) * c.ib;
  return (Math.sqrt(u * u + v * v) - 1) * c.b;
}

interface Lage {
  stift: Stift; z: Palisade; px: number; farbe: Uint8Array; teil: Uint8Array;
  wWand: number; wSaft: number; wFeld: number; wFein: number; wTon: number; hoehe: number; takt: number;
  wandchl: readonly Ell[]; kern: { x: number; y: number; a: number; b: number } | null; nah: Ell[];
}

// Eine Bildzeile als eigene Funktion: so übersetzt V8 die heiße Schleife einmal richtig.
function zeile(lage: Lage, sy: number): void {
  const {
    stift, z, px, farbe, teil, wWand, wSaft, wFeld, wFein, wTon, hoehe, takt, wandchl, kern, nah,
  } = lage;
  const y = stift.yUm(sy);
  if (y < z.oben || y > z.unten) return;
  const l = z.links(y), r = z.rechts(y);
  const a = Math.max(0, stift.sx(l)), b = Math.min(BREIT - 1, stift.sx(r));
  if (b < a) return;
  nah.length = 0;
  for (const c of wandchl) if (Math.abs(c.y - y) < 4.5) nah.push(c);
  const tief = (y - z.oben) / hoehe;
  for (let sx = a; sx <= b; sx++) {
    const x = stift.x0 + (sx + 0.5) * px;
    randAbstand(z, x, y, l, r);
    const d = ort.d;
    if (d < 0) continue;
    const s = schwelle(sx, sy);
    const i = sy * BREIT + sx;
    const licht = ort.nx * -0.4 + ort.ny * -0.9;
    /** Lage längs der Wand. */
    const laengs = Math.abs(ort.nx) > 0.7 ? y : x;
    let c: number, nr: number;
    if (d < WAND) {
      if (wWand <= s) continue;
      nr = TEIL_NR.zw;
      if (d < px) c = licht > 0.2 ? (tief < 0.55 ? F.haut3 : F.haut2) : F.nacht;
      else {
        let w = 1.45 + licht * 0.8 - tief * 0.8 + (d > WAND - 0.24 ? -0.35 : 0);
        // eingelegte Zellulosefasern
        if (wFeld > s) {
          const faser = wellen(laengs * 0.75 + d * 2.2, d * 6.5, z.id);
          if (faser > 0.34) w += 0.9; else if (faser < -0.42) w -= 0.7;
        }
        c = ton(HAUT, w / 3, sx, sy, 0.35);
      }
    } else if (d < WAND + Math.max(px * 1.05, 0.17)) {
      if (wWand <= s) continue;
      nr = TEIL_NR.zm;
      c = licht > 0.55 ? F.gruen6 : licht > -0.1 ? F.gruen5 : licht > -0.65 ? F.gruen4 : F.gruen3;
      if (tief > 0.62 && c > F.gruen3) c--;
    } else {
      if (wSaft <= s) continue;
      const innen = d - WAND - 0.17;
      // Plasma: Saum an der Wand, der sich um alles Eingelagerte legt
      let p = innen - 0.85 - wellen(x * 0.55, y * 0.42, z.id + 3) * 0.55;
      for (let k = 0; k < nah.length; k++) {
        const e = ellAbstand(x, y, nah[k]) - 0.55;
        if (e < p + 1.6) p = smin(p, e, 1.6);
      }
      if (kern && Math.abs(y - kern.y) < kern.b + 3) {
        const u = (x - kern.x) / kern.a, v = (y - kern.y) / kern.b;
        p = smin(p, (Math.sqrt(u * u + v * v) - 1) * kern.a - 1.15 - wellen(x, y * 0.8, 8) * 0.35, 2);
      }
      if (p < 0) {
        nr = TEIL_NR.cp;
        let w = 2.0 - tief * 1.0 + licht * 0.25;
        // zum Saftraum hin heller, an der Wand im Schatten
        if (innen < 0.35) w -= 0.45;
        else if (p > -0.4) w += 0.35;
        if (wFeld > s) w += wellen(x * 0.9, y * 0.55 - takt * 0.35, z.id + 11) * 0.55;
        c = ton(PLASMA, w / 4, sx, sy, 0.4);
        // strömende Körnchen: kurze Striche längs der Wand
        if (wFeld > s && px > 0.028 + s * 0.05) {
          const lauf = laengs + (ort.nx < 0 || ort.ny > 0 ? -takt : takt) * 0.8;
          const gi = Math.floor(lauf / 0.9), gj = Math.floor(innen / 0.42);
          const h = hash2(gi, gj, z.id);
          if (h < 0.2) {
            const du = Math.max(0, Math.abs(lauf - (gi + 0.5) * 0.9) - 0.18), dv = innen - (gj + 0.5) * 0.42;
            const dick = Math.max(px * 0.55, 0.055);
            if (du * du + dv * dv < dick * dick) c = h < 0.13 ? HELLER[c] : DUNKLER[c];
          }
        }
        // Ribosomen: feine runde Körnchen
        if (wFein > s) {
          const gi = Math.floor(x / 0.19), gj = Math.floor(y / 0.19);
          const h = hash2(gi, gj, 77);
          if (h < 0.13) {
            const du = x - (gi + 0.5) * 0.19, dv = y - (gj + 0.5) * 0.19;
            const r = Math.max(px * 0.6, 0.03);
            if (du * du + dv * dv < r * r) c = du + dv < 0 ? HELLER[c] : DUNKLER[c];
          }
        }
      } else {
        nr = TEIL_NR.vak;
        // die Membranlinie erscheint Stück für Stück, nicht als Punktreihe
          if (p < px * 1.1 && wFeld > hash2(Math.floor(x / 2.6), Math.floor(y / 2.6), z.id + 9)) {
          c = licht > 0.3 ? (tief < 0.5 ? F.haut1 : F.haut0) : tief < 0.6 ? F.haut3 : F.haut2;
        } else {
          const quer = (x - l) / (r - l);
          let w = 4.35 - tief * 2.7 - Math.max(0, quer - 0.6) * 2.2;
          // Schatten unter dem linken und oberen Plasmarand, Widerschein gegenüber
          if (p < 1.4) w += (1 - p / 1.4) * Math.max(-1.2, Math.min(1.2, (quer - 0.45) * 2.6 + (tief - 0.55) * 1.6));
          w += wellen(x * 0.28, (y - takt * 0.5) * 0.16, z.id) * 0.65;
          // wandernder Lichtstreifen, wie auf Glas
          const mitte = 0.27 + 0.05 * Math.sin(y * 0.19 + z.id) + 0.015 * Math.sin(takt * 1.7 + y * 0.3);
          const streif = Math.abs(quer - mitte) * (r - l);
          if (streif < 0.75 && tief > 0.14 && tief < 0.8) w += (1 - streif / 0.75) * 1.25 * Math.sin((tief - 0.14) * 4.7);
          if (Math.abs(quer - mitte - 0.13) * (r - l) < 0.22 && tief > 0.2 && tief < 0.52) w += 0.8;
          c = ton(SAFT, w / 6, sx, sy, 0.3);
          // Schwebeteilchen im Zellsaft
          if (wFeld > s) {
            const gi = Math.floor(x / 2.3), gj = Math.floor((y - takt * 0.25) / 2.3);
            if (hash2(gi, gj, 33) < 0.3) {
              const du = x - (gi + 0.2 + 0.6 * hash2(gi, gj, 34)) * 2.3;
              const dv = y - takt * 0.25 - (gj + 0.2 + 0.6 * hash2(gi, gj, 35)) * 2.3;
              if (du >= -px / 2 && du < px / 2 && dv >= -px / 2 && dv < px / 2) c = HELLER[HELLER[c]];
            }
          }
        }
      }
    }
    if (wTon <= s && d >= WAND) continue;
    farbe[i] = c;
    teil[i] = nr;
  }
}

function grund(stift: Stift, z: Palisade, chl: readonly Chloroplast[], ziel: boolean, t: number): void {
  const px = stift.px;
  const { farbe, teil } = stift.bild;
  const wWand = blende(px, INNEN_AB, 0.32), wSaft = blende(px, INNEN_AB, 0.315);
  const wFeld = blende(px, 0.27, 0.17), wFein = blende(px, 0.14, 0.07), wTon = blende(px, 0.34, 0.32);
  const hoehe = z.unten - z.oben;
  const takt = Math.floor(t * 7) / 7;
  const wandchl = chl.filter((c) => c.hell > 0 && Math.abs(c.x - z.cx) + Math.max(0, z.oben + 8 - c.y) > z.breite * 0.2).map(alsEll);
  const kern = ziel ? KERN : z.kern;
  const von = Math.max(0, stift.sy(z.oben)), bis = Math.min(HOCH - 1, stift.sy(z.unten));
  const nah: Ell[] = [];
  const lage: Lage = { stift, z, px, farbe, teil, wWand, wSaft, wFeld, wFein, wTon, hoehe, takt, wandchl, kern, nah };
  for (let sy = von; sy <= bis; sy++) zeile(lage, sy);
}

/** Schlagschatten der Chloroplasten: eine Stufe dunkler, nach unten rechts versetzt. */
function schatten(stift: Stift, chl: readonly Chloroplast[]): void {
  const px = stift.px;
  const w = blende(px, 0.3, 0.25);
  if (w <= 0) return;
  const { farbe } = stift.bild;
  for (const c of chl) {
    const x = c.x + 0.25, y = c.y + 0.4, r = c.laenge / 2 + 0.2;
    stift.feld({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }, (qx, qy, sx, sy) => {
      const dx = qx - x, dy = qy - y;
      const cos = Math.cos(c.winkel), sin = Math.sin(c.winkel);
      const u = (dx * cos + dy * sin) / (c.laenge / 2), v = (dy * cos - dx * sin) / (c.dicke / 2);
      if (u * u + v * v < 1 && w > schwelle(sx, sy)) { const i = sy * BREIT + sx; farbe[i] = DUNKLER[farbe[i]]; }
    });
  }
}

/** Von oben gesehene Chloroplasten vor der Vakuole: rund und etwas unscharf. */
function scheibe(stift: Stift, c: Chloroplast): void {
  const px = stift.px;
  const w = blende(px, 0.33, 0.2);
  const a = (c.laenge + (4 - c.laenge) * w) / 2, b = (c.dicke + (3.7 - c.dicke) * w) / 2;
  const cos = Math.cos(c.winkel), sin = Math.sin(c.winkel);
  const { farbe, teil } = stift.bild;
  stift.feld({ x0: c.x - a - 0.4, y0: c.y - a - 0.4, x1: c.x + a + 0.4, y1: c.y + a + 0.4 }, (x, y, sx, sy) => {
    const dx = x - c.x, dy = y - c.y;
    const u = (dx * cos + dy * sin) / a, v = (dy * cos - dx * sin) / b;
    const q = Math.sqrt(u * u + v * v);
    const s = schwelle(sx, sy);
    // weicher, gerasterter Saum
    if (q > 1 + (s - 0.5) * 0.16) return;
    const i = sy * BREIT + sx;
    const l = (dx * -0.4 + dy * -0.9) / a;
    let wert = 2 + l * 1.1 + c.hell * 1.5;
    if (q > 0.74) wert += l > 0.25 ? 1 : -0.6;
    else {
      // von oben sind die Grana runde Münzen: versetzte Reihen, weich gezeichnet
      const zr = Math.floor(dy / 0.72), zs = Math.floor(dx / 0.82 + (zr & 1) * 0.5);
      const gx = dx - (zs + 0.5 - (zr & 1) * 0.5) * 0.82, gy = dy - (zr + 0.5) * 0.72;
      const r2 = gx * gx + gy * gy;
      if (px < 0.19 + s * 0.05 && r2 < 0.07 && q < 0.72) wert -= 0.85;
    }
    farbe[i] = ton(GRUEN, wert / 6, sx, sy, 0.3);
    teil[i] = TEIL_NR.chl;
  });
}

function zellkern(stift: Stift, x: number, y: number, a: number, b: number, w: number): void {
  const px = stift.px;
  const { farbe, teil } = stift.bild;
  stift.feld({ x0: x - a - 1, y0: y - b - 1, x1: x + a + 1.4, y1: y + b + 1.6 }, (qx, qy, sx, sy) => {
    const s = schwelle(sx, sy);
    if (w <= s) return;
    const i = sy * BREIT + sx;
    const u = (qx - x) / a, v = (qy - y) / b;
    const q = u * u + v * v;
    if (q >= 1) {
      const su = u - 0.18, sv = v - 0.2;
      if (su * su + sv * sv < 1) farbe[i] = DUNKLER[farbe[i]];
      return;
    }
    const lz = Math.sqrt(1 - q);
    const l = u * -0.4 + v * -0.68 + lz * 0.62;
    let wert = 1.05 + l * 3.3;
    // Widerschein am unteren Rand
    if (q > 0.72 && u + v > 0.55) wert += 0.9;
    let c = ton(KUGEL, wert / 5, sx, sy, 0.55);
    if (px < 0.24) {
      // Chromatin in feinen Klumpen
      const korn = wellen(qx * 2.1, qy * 2.1, 61) + wellen(qx * 4.3, qy * 4.3, 62) * 0.5;
      if (korn > 0.42) c = c === F.kern ? F.kohle0 : c === F.kohle1 ? F.kern : F.wasser0;
      else if (korn < -0.62 && l > 0.3) c = F.kohle1;
    }
    // Kernkörperchen
    const ku = (qx - x - a * 0.2) / (a * 0.27), kv = (qy - y - b * 0.1) / (a * 0.27);
    const kq = ku * ku + kv * kv;
    if (kq < 1) {
      c = ku + kv < -0.6 ? (kq < 0.55 ? F.kohle1 : F.kern) : ku + kv > 0.8 && kq > 0.5 ? F.kohle0 : F.wasser0;
    }
    else if (kq < 1.5 && ku + kv > 0) c = F.kohle0;
    // Kernhülle: heller Saum im Licht, dunkel im Schatten
    const rand = (1 - Math.sqrt(q)) * a;
    const licht = u * -0.4 + v * -0.9;
    const pore = px < 0.15 && Math.abs(((Math.atan2(v, u) * 7) % 1 + 1) % 1 - 0.5) < 0.1;
    if (rand < px * 1.05) c = licht > 0.35 ? F.haut3 : licht > -0.2 ? F.kohle1 : F.nacht;
    else if (rand < Math.max(px * 2.1, 0.2) && !pore) c = licht > 0.1 ? F.wasser0 : F.kern;
    farbe[i] = c;
    teil[i] = TEIL_NR.zk;
  });
}

/** Falten des endoplasmatischen Retikulums und Bläschen beim Zellkern. */
function beimKern(stift: Stift): void {
  const px = stift.px;
  const w = blende(px, 0.28, 0.2);
  if (w <= 0) return;
  const { farbe, teil } = stift.bild;
  const male = (x: number, y: number, c: number) => {
    const sx = stift.sx(x), sy = stift.sy(y);
    if (sx < 0 || sy < 0 || sx >= BREIT || sy >= HOCH || w <= schwelle(sx, sy)) return;
    const i = sy * BREIT + sx;
    if (teil[i] !== TEIL_NR.cp) return;
    farbe[i] = c;
  };
  const schritt = Math.max(px * 0.7, 0.02);
  for (const [weit, von, bis] of [[0.45, -1.3, 1.5], [0.85, -0.9, 1.15], [1.25, 0.1, 1.9]]) {
    for (let w0 = von; w0 < bis; w0 += schritt / 3) {
      const welle = Math.sin(w0 * 11 + weit * 5) * 0.14;
      const x = KERN.x + Math.cos(w0) * (KERN.a + weit + welle), y = KERN.y + Math.sin(w0) * (KERN.b + weit + welle);
      male(x, y, Math.sin(w0) < 0.2 ? F.haut2 : F.haut1);
      male(x, y + px, F.gruen0);
    }
  }
  for (const [x, y, r] of [[2.9, -18.6, 0.42], [6.9, -16.4, 0.3], [3.1, -9.2, 0.36], [2.5, -7.9, 0.25], [6.6, -11.3, 0.22], ...BLASEN]) {
    stift.feld({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }, (qx, qy, sx, sy) => {
      const d = Math.hypot(qx - x, qy - y);
      if (d >= r || w <= schwelle(sx, sy)) return;
      const l = (qx - x) * -0.4 + (qy - y) * -0.9;
      const i = sy * BREIT + sx;
      const glanz = Math.hypot(qx - x + r * 0.32, qy - y + r * 0.42) < Math.max(r * 0.22, px);
      // durchsichtig: außen dunkel, gegenüber dem Licht sammelt es sich
      farbe[i] = glanz ? F.glanz
        : d > r - Math.max(px * 1.1, 0.035) ? (l > r * 0.2 ? F.haut3 : l > -r * 0.5 ? F.haut1 : F.haut2)
          : ton([F.luft2, F.haut0, F.haut1, F.haut2], (1.4 - l / r * 1.3) / 3, sx, sy, 0.4);
      teil[i] = TEIL_NR.cp;
    });
  }
}

function mitochondrium(stift: Stift, m: Mito, w: number): void {
  const px = stift.px;
  const cos = Math.cos(m.winkel), sin = Math.sin(m.winkel);
  const halb = m.laenge / 2 - 0.42, r = 0.44;
  const { farbe, teil } = stift.bild;
  const R = m.laenge / 2 + 0.3;
  stift.feld({ x0: m.x - R, y0: m.y - R, x1: m.x + R, y1: m.y + R }, (x, y, sx, sy) => {
    if (w <= schwelle(sx, sy)) return;
    const dx = x - m.x, dy = y - m.y;
    const u = dx * cos + dy * sin, v = dy * cos - dx * sin;
    const e = Math.max(0, Math.abs(u) - halb);
    const d = Math.sqrt(e * e + v * v) - r;
    const i = sy * BREIT + sx;
    if (d >= 0) {
      if (d < px * 1.1) farbe[i] = dy + dx > 0 ? F.nacht : DUNKLER[farbe[i]];
      return;
    }
    const nx = (Math.sign(u) * e) / (d + r || 1), ny = v / (d + r || 1);
    const l = (nx * cos - ny * sin) * -0.4 + (nx * sin + ny * cos) * -0.9;
    let c: number;
    const tiefe = -d;
    if (px >= 0.07) {
      // klein: gewölbte Kapsel mit hellen Querfalten
      if (tiefe < Math.max(px, 0.09)) c = l > 0.3 ? F.zucker2 : l > -0.35 ? F.zucker1 : F.zucker0;
      else {
        c = l > -0.5 ? F.sauer : F.zucker0;
        const feld = (u + 5) / 0.34 + Math.sin(v * 9) * 0.16;
        const k = Math.floor(feld);
        if (px < 0.2 && feld - k < Math.max(0.3, px / 0.34) && (k % 2 ? v < 0.1 : v > -0.1)) c = F.zucker2;
        if (l > 0.75) c = F.licht;
      }
    } else if (tiefe < 0.045) c = l > 0.55 ? F.licht : l > -0.1 ? F.zucker2 : l > -0.6 ? F.zucker1 : F.zucker0;
    else if (tiefe < 0.07) c = F.zucker0;
    else if (tiefe < 0.105) c = l > 0 ? F.zucker2 : F.zucker1;
    else {
      // Matrix, von den Falten der inneren Membran durchzogen
      c = ton([F.zucker0, F.sauer, F.zucker1], (1.1 + l * 0.7 - v * 0.8) / 2, sx, sy, 0.4);
      const feld = (u + 5) / 0.29 + Math.sin(v * 8 + u * 2) * 0.17;
      const k = Math.floor(feld);
      const f = feld - k - 0.5;
      const reicht = k % 2 ? v < 0.12 + hash2(k, 1, 45) * 0.1 : v > -0.12 - hash2(k, 2, 45) * 0.1;
      if (reicht && Math.abs(f) < 0.26) c = Math.abs(f) < 0.11 ? F.zucker0 : f < 0 ? F.licht : F.zucker2;
      else if (hash2(Math.floor(u / 0.11), Math.floor(v / 0.11), 46) < 0.07) c = F.zucker2;
    }
    farbe[i] = c;
    teil[i] = TEIL_NR.mit;
  });
}

/** Was rund um den Ziel-Chloroplasten im Plasma liegt, am Rand seines Bildes. */
const BEIWERK: readonly Mito[] = [{ x: 5.25, y: -39.55, winkel: -0.5, laenge: 1.7 }, { x: 11.9, y: -43.1, winkel: 0.9, laenge: 1.6 }];
const BLASEN: readonly [number, number, number][] = [[10.95, -39.75, 0.22], [11.35, -40.1, 0.13], [5.45, -42.55, 0.17], [7.3, -39.35, 0.1]];

/** Feine Kanäle durch die Wand zum Nachbarn. */
function plasmodesmen(stift: Stift, z: Palisade): void {
  const px = stift.px;
  const w = blende(px, 0.22, 0.15);
  if (w <= 0) return;
  for (const seite of [-1, 1]) {
    for (let y0 = z.oben + 8 + hash2(z.id, seite, 5) * 4, n = 0; y0 < z.unten - 7; y0 += 7.5, n++) {
      for (let k = 0; k < 2; k++) {
        const y = y0 + k * 0.65;
        const wand = seite < 0 ? z.links(y) : z.rechts(y);
        for (let d = 0.05; d <= WAND; d += px * 0.8) {
          const x = wand - seite * d;
          const sx = stift.sx(x), sy = stift.sy(y);
          if (w <= schwelle(sx, sy)) continue;
          stift.setze(sx, sy, F.gruen1, TEIL_NR.zw);
          stift.setze(sx, sy + 1, d < WAND * 0.4 ? F.haut1 : F.haut2);
        }
      }
    }
  }
}

/** Alles, was in einer Palisadenzelle liegt. Zeichnet über das Gewebebild. */
export function zeichneZellInneres(stift: Stift, g: Gewebe, z: Palisade, wahl: SzeneWahl): void {
  const px = stift.px;
  if (px >= INNEN_AB || !stift.sichtbar(z.kasten)) return;
  const zielChl = g.chloroplasten[0];
  const ziel = z.id === zielChl.zelle;
  const alle = g.jeZelle.get(z.id) ?? [];
  const vorn = alle.filter((c) => Math.abs(c.x - z.cx) > z.breite * 0.2 || c.y < z.oben + 6 || c.y > z.unten - 6);
  const mitten = alle.filter((c) => !vorn.includes(c));
  grund(stift, z, alle, ziel, wahl.t);
  plasmodesmen(stift, z);
  schatten(stift, vorn);
  const kern = ziel ? KERN : z.kern;
  if (ziel) beimKern(stift);
  for (const c of mitten) {
    zeichneChloroplast(stift, c.x, c.y, c.laenge, c.dicke, c.winkel, TEIL_NR.chl, c.hell);
    scheibeEinblenden(stift, c);
  }
  const wMit = blende(px, 0.3, 0.28);
  if (wMit > 0) for (const m of mitochondrien(z, alle, ziel)) mitochondrium(stift, m, wMit);
  if (wMit > 0 && ziel) for (const m of BEIWERK) mitochondrium(stift, m, wMit);
  for (const c of vorn) {
    zeichneChloroplast(stift, c.x, c.y, c.laenge, c.dicke, c.winkel, TEIL_NR.chl, c.hell,
      c === zielChl ? { staerke: wahl.staerke } : undefined);
  }
  if (kern) zellkern(stift, kern.x, kern.y, kern.a, kern.b, blende(px, INNEN_AB, 0.28));
  if (!ziel) abdunkeln(stift, z);
}

function scheibeEinblenden(stift: Stift, c: Chloroplast): void {
  if (stift.px < 0.33) scheibe(stift, c);
}

/** Die Nachbarn treten eine Stufe zurück, damit die Zielzelle vorn steht. */
function abdunkeln(stift: Stift, z: Palisade): void {
  const px = stift.px;
  const w = blende(px, INNEN_AB, 0.315);
  if (w <= 0) return;
  const { farbe } = stift.bild;
  const von = Math.max(0, stift.sy(z.oben)), bis = Math.min(HOCH - 1, stift.sy(z.unten));
  for (let sy = von; sy <= bis; sy++) {
    const y = stift.yUm(sy);
    if (y < z.oben || y > z.unten) continue;
    const l = z.links(y), r = z.rechts(y);
    const a = Math.max(0, Math.ceil((l - stift.x0) / px - 0.5)), b = Math.min(BREIT - 1, Math.floor((r - stift.x0) / px - 0.5));
    for (let sx = a; sx <= b; sx++) {
      randAbstand(z, stift.x0 + (sx + 0.5) * px, y, l, r);
      if (ort.d >= 0 && w > schwelle(sx, sy)) { const i = sy * BREIT + sx; farbe[i] = DUNKLER[farbe[i]]; }
    }
  }
}

const ohne = new WeakMap<Gewebe, Gewebe>();

/** Gewebe ohne die Chloroplasten der Palisaden: die zeichnet das Zellinnere selbst. */
function ohnePalisadenChl(g: Gewebe): Gewebe {
  let o = ohne.get(g);
  if (!o) {
    const jeZelle = new Map(g.jeZelle);
    for (const z of g.palisaden) jeZelle.delete(z.id);
    o = { ...g, jeZelle };
    ohne.set(g, o);
  }
  return o;
}

/** Liegt der Bildausschnitt ganz in der Zelle? Dann braucht es das Gewebe darum nicht. */
function fuelltBild(stift: Stift, z: Palisade): boolean {
  for (const sy of [0, HOCH - 1]) {
    for (const sx of [0, BREIT - 1]) {
      const x = stift.xUm(sx), y = stift.yUm(sy);
      if (y < z.oben || y > z.unten) return false;
      randAbstand(z, x, y, z.links(y), z.rechts(y));
      if (ort.d < 0.3) return false;
    }
  }
  return true;
}

/** Das ganze ruhende Bild für jede Vergrößerung zwischen Gewebe und Chloroplast. */
export function zeichneSzene(stift: Stift, g: Gewebe, wahl: SzeneWahl): void {
  const nah = stift.px < INNEN_AB;
  const ziel = g.palisaden.find((z) => z.id === g.chloroplasten[0].zelle);
  if (!nah) { zeichneGewebe(stift, g); return; }
  if (ziel && fuelltBild(stift, ziel)) { zeichneZellInneres(stift, g, ziel, wahl); return; }
  zeichneGewebe(stift, ohnePalisadenChl(g));
  for (const z of g.palisaden) zeichneZellInneres(stift, g, z, wahl);
}
