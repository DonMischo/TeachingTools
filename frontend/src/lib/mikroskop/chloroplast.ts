/**
 * Chloroplast in allen Vergrößerungen: Perle im Gewebe, Linse mit Grana in der Zelle,
 * aufgeschnitten mit allen Einzelheiten im eigenen Bild. Alles liegt im Körper-System
 * (u längs, v quer, µm bei 5,2 × 2,7), damit beim Zoomen nichts springt.
 */
import { DUNKLER, F, GRUEN, HELLER } from "./palette";
import { BREIT, HOCH, Stift, hash2, rauschen, schwelle, ton } from "./raster";
import { TEIL_NR } from "./teile";

export interface ChloroplastOpt {
  /** Füllung der Stärkekörner 0..1. */
  staerke?: number;
  /** Aufleuchten aller Grana 0..1. */
  blitz?: number;
  /** Aufleuchten je Granum, Reihenfolge wie GRANA. */
  blitze?: readonly number[];
}

const LANG = 5.2, DICK = 2.7;
const HALB_L = LANG / 2;
const SCHEIBE = 0.0625;

export interface Granum {
  u: number; v: number; breite: number; hoehe: number; hinten: boolean;
  /** Schräge: Versatz in u je µm in v. */
  neig: number;
  /** 0 = oberste Scheibe ist aufgeschnitten, -1 = zu. */
  offen: number;
}

const granum = (u: number, v: number, breite: number, anzahl: number, neig: number, offen = -1, hinten = false): Granum =>
  ({ u, v, breite, hoehe: anzahl * SCHEIBE, neig, offen, hinten });

export const GRANA: readonly Granum[] = [
  // hintere Ebene zuerst
  granum(-1.3, 0.04, 0.46, 9, -0.1, -1, true),
  granum(0.02, -0.74, 0.44, 7, 0.08, -1, true),
  granum(0.3, 0.77, 0.46, 6, -0.06, -1, true),
  granum(-1.78, -0.34, 0.62, 10, 0.1, 0),
  granum(-1.05, 0.62, 0.6, 8, -0.08),
  granum(-0.66, -0.47, 0.66, 11, -0.1, 0),
  granum(1.0, -0.77, 0.58, 7, 0.1),
  granum(1.22, 0.76, 0.58, 6, 0.1),
  granum(1.83, -0.47, 0.5, 9, -0.12),
];

/** Die Stapel, die man schon im Zellbild sieht. */
const PERLEN = [3, 5, 6, 7];

/** Freier Platz, an dem später der Zucker zusammengebaut wird. */
export const BAUPLATZ = { u: 0.74, v: 0.04, breite: 1.3, hoehe: 0.9 };

export const STAERKE: readonly { u: number; v: number; fa: number; fb: number; dreh: number }[] = [
  { u: -0.42, v: 0.4, fa: 1.16, fb: 0.9, dreh: -0.35 },
  { u: 1.93, v: 0.22, fa: 1.0, fb: 0.82, dreh: 0.5 },
];

const LIPIDE: readonly [number, number, number][] = [[0.53, -0.68, 0.085], [0.42, -0.53, 0.052], [-2.2, 0.02, 0.08], [-0.02, 0.5, 0.05]];
export const DNA_ORT = { u: -1.78, v: 0.46, r: 0.2 };

/** Stromathylakoide: von (u, v) nach (u, v), Durchhang in der Mitte. */
const BAENDER: readonly [number, number, number, number, number][] = [
  [-1.6, -0.53, -0.8, -0.66, -0.13], [-1.65, -0.22, -0.8, -0.3, 0.16], [-1.65, -0.13, -1.1, 0.5, 0.06],
  [-0.9, 0.72, -0.62, -0.28, 0.22], [-0.5, -0.66, 0.95, -0.92, -0.12], [-0.5, -0.4, 0.9, -0.66, 0.09],
  [-0.9, 0.66, 1.15, 0.89, 0.23], [-0.88, 0.5, 0.25, 0.68, 0.06], [1.05, -0.69, 1.8, -0.63, 0.1],
  [1.1, -0.8, 1.8, -0.35, -0.02], [1.28, 0.69, 1.9, -0.25, 0.18]
];

const P = 2.3, OBEN = 1.33, UNTEN = 1.25;

/** Mittellinie: leicht bohnenförmig. */
const bauch = (u: number): number => -0.24 * (1 - (u / HALB_L) ** 2) + 0.17 + 0.012 * u;

// Potenzen aus Tabellen: Math.pow je Pixel wäre zu teuer.
const tabelle = (ende: number, f: (x: number) => number): ((x: number) => number) => {
  const n = 1024, t = Float64Array.from({ length: n + 2 }, (_, i) => f((i * ende) / n));
  return (x) => {
    const k = (x / ende) * n;
    if (k >= n) return f(x);
    const i = k | 0;
    return t[i] + (t[i + 1] - t[i]) * (k - i);
  };
};
const hochP = tabelle(1.6, (x) => Math.pow(x, P));
const hochP1 = tabelle(1.6, (x) => Math.pow(x, P - 1));
const wurzelP = tabelle(3, (x) => Math.pow(x, 1 / P));

/** Tiefe unter der Hülle in µm (negativ = außen) und Richtung nach außen. */
const rand = { tiefe: 0, nx: 0, ny: 0 };
function huelle(u: number, v: number): void {
  const w = v - bauch(u);
  const hb = w < 0 ? OBEN : UNTEN;
  const a = Math.abs(u) / HALB_L, b = Math.abs(w) / hb;
  const summe = hochP(a) + hochP(b);
  if (summe < 0.2) { rand.tiefe = 1; rand.nx = 0; rand.ny = 0; return; }
  const q = wurzelP(summe);
  const gu = (hochP1(a / q) / HALB_L) * Math.sign(u);
  const gv = (hochP1(b / q) / hb) * Math.sign(w);
  const g = Math.sqrt(gu * gu + gv * gv);
  rand.tiefe = (1 - q) / g;
  rand.nx = gu / g;
  rand.ny = gv / g;
}

/** Abstand zur äußeren Hülle im Körper-System (negativ = innen). */
export function huellenAbstand(u: number, v: number): number {
  huelle(u, v);
  return -rand.tiefe;
}

// Rauschen aus einer einmal gefüllten Tafel: je Pixel viel billiger als rauschen().
const TAFEL = 512, JE = 24;
const tafel = Float32Array.from({ length: TAFEL * TAFEL }, (_, i) => rauschen((i % TAFEL) / JE, Math.floor(i / TAFEL) / JE, 12));
export function wellen(x: number, y: number, saat: number): number {
  return tafel[((((y + saat * 3.17) * JE) & (TAFEL - 1)) * TAFEL) | (((x + saat * 7.31) * JE) & (TAFEL - 1))];
}

/** Raster im Körper-System (0,2 µm): Bitmasken der Grana und Bänder in der Nähe. */
const EIMER = 0.2, SPALTEN = 28, ZEILEN = 16;
const grana_da = new Int32Array(SPALTEN * ZEILEN), baender_da = new Int32Array(SPALTEN * ZEILEN);
const eimer = (u: number, v: number): number =>
  Math.min(ZEILEN - 1, Math.max(0, ((v + 1.6) / EIMER) | 0)) * SPALTEN + Math.min(SPALTEN - 1, Math.max(0, ((u + 2.8) / EIMER) | 0));
for (let j = 0; j < ZEILEN; j++) {
  for (let i = 0; i < SPALTEN; i++) {
    const u0 = i * EIMER - 2.8, u1 = u0 + EIMER, v0 = j * EIMER - 1.6, v1 = v0 + EIMER;
    GRANA.forEach((g, n) => {
      const hw = g.breite / 2 + 0.25, hh = g.hoehe / 2 + 0.22;
      if (u1 > g.u - hw && u0 < g.u + hw && v1 > g.v - hh && v0 < g.v + hh) grana_da[j * SPALTEN + i] |= 1 << n;
    });
    BAENDER.forEach(([a, va, b, vb, sack], n) => {
      const tief = Math.min(va, vb, (va + vb) / 2 + sack) - 0.15, hoch = Math.max(va, vb, (va + vb) / 2 + sack) + 0.15;
      if (u1 > a && u0 < b && v1 > tief && v0 < hoch) baender_da[j * SPALTEN + i] |= 1 << n;
    });
  }
}
const KORN_DREH = STAERKE.map((k) => [Math.cos(k.dreh), Math.sin(k.dreh)]);

const KUEHL: readonly number[] = [F.gruen0, F.gruen1, F.haut0, F.haut1, F.haut2];
/** Stroma: im Schatten blaugrün, im Leuchten gelbgrün. */
const SAFT: readonly number[] = [F.gruen0, F.gruen1, F.haut0, F.gruen2, F.gruen3];
const KORN: readonly number[] = [F.zucker0, F.zucker1, F.zucker2, F.wachs, F.glanz];

/** Chloroplast als schattierte grüne Linse. teil fehlt = Nummer darunter behalten. */
export function zeichneChloroplast(
  stift: Stift, x: number, y: number, laenge: number, dicke: number, winkel: number,
  teil: number, hell = 0.7, opt?: ChloroplastOpt,
): void {
  const r = laenge / 2 + stift.px;
  const k = { x0: x - r, y0: y - r, x1: x + r, y1: y + r };
  if (!stift.sichtbar(k)) return;
  if (laenge < stift.px * 3) {
    stift.punkt(x, y, hell > 0.5 ? F.gruen4 : F.gruen3, teil);
    stift.punkt(x + stift.px, y + stift.px, F.gruen1, teil);
    return;
  }
  if (laenge >= stift.px * 12) { gross(stift, x, y, laenge, dicke, winkel, teil, hell, opt); return; }
  // Eigene kleine Schleife statt koerper(): davon gibt es Hunderte je Bild.
  const cos = Math.cos(winkel), sin = Math.sin(winkel), a = laenge / 2, b = dicke / 2;
  const von = 0.9 + hell * 1.3, spanne = 2 + hell;
  const px = stift.px;
  const ax = Math.max(0, stift.sx(k.x0)), bx = Math.min(BREIT - 1, stift.sx(k.x1));
  const ay = Math.max(0, stift.sy(k.y0)), by = Math.min(HOCH - 1, stift.sy(k.y1));
  const draussen = (dx: number, dy: number) => {
    const u = (dx * cos + dy * sin) / a, v = (dy * cos - dx * sin) / b;
    return u * u + v * v >= 1;
  };
  const { farbe, teil: teile } = stift.bild;
  for (let sy = ay; sy <= by; sy++) {
    const dy = stift.yUm(sy) - y;
    for (let sx = ax; sx <= bx; sx++) {
      const dx = stift.xUm(sx) - x;
      const u = (dx * cos + dy * sin) / a, v = (dy * cos - dx * sin) / b;
      const q = u * u + v * v;
      if (q >= 1) continue;
      const nx = u * cos - v * sin, ny = u * sin + v * cos;
      const licht = -0.35 * nx - 0.8 * ny + 0.5 * Math.sqrt(1 - q);
      let c = ton(GRUEN, (von + spanne * (0.5 + (licht - 0.5) * 0.9)) / 6, sx, sy);
      // dunkle Kontur nur auf der Schattenseite
      if (-0.35 * nx - 0.8 * ny < 0.1 && (draussen(dx + px, dy) || draussen(dx, dy + px) || draussen(dx - px, dy))) c = F.gruen0;
      const i = sy * BREIT + sx;
      farbe[i] = c;
      teile[i] = teil;
    }
  }
}

/** Scheibenabstand in Stufen: nie feiner als knapp zwei Pixel. */
function teilung(s: number, p: number): number {
  const min = p * (1.75 + (s - 0.5) * 0.3);
  return min <= SCHEIBE ? SCHEIBE : min <= 0.12 ? 0.125 : min <= 0.2 ? 0.2 : 0.34;
}

function gross(
  stift: Stift, x: number, y: number, laenge: number, dicke: number, winkel: number,
  teil: number, hell: number, opt?: ChloroplastOpt,
): void {
  const px = stift.px;
  const cos = Math.cos(winkel), sin = Math.sin(winkel);
  const fu = LANG / laenge, fv = DICK / dicke;
  /** Ein Bildpixel im Körper-System. */
  const p = px * fu;
  const L = laenge / px;
  const ziel = Math.abs(x - 8.2) < 0.01 && Math.abs(y + 41.2) < 0.01;
  const saat = Math.floor(hash2(Math.round(x * 10), Math.round(y * 10), 90) * 997);
  const spiegel = !ziel && saat % 2 === 1 ? -1 : 1;
  const koerner = ziel ? 2 : saat % 5 < 2 ? 0 : 1;
  const staerke = opt?.staerke ?? 0.5;
  const kornR = 0.125 + 0.25 * Math.min(1, Math.max(0, staerke));
  // Richtung zum Licht im Körper-System
  const lu = (-0.35 * cos - 0.8 * sin) / 0.873, lv = (-0.8 * cos + 0.35 * sin) / 0.873;

  const nrChl = L >= 20 ? TEIL_NR.chl : teil;
  const fein = L >= 150;
  const am = fein ? TEIL_NR.am : nrChl, st = fein ? TEIL_NR.st : nrChl, gr = fein ? TEIL_NR.gr : nrChl;
  const lumen = fein ? TEIL_NR.lu : nrChl, sk = fein ? TEIL_NR.sk : nrChl, dna = fein ? TEIL_NR.dna : nrChl;

  // Ausdehnung des gedrehten Körpers
  const rx = (Math.abs(cos) * laenge + Math.abs(sin) * dicke * 1.1) / 2 + px * 2;
  const ry = (Math.abs(sin) * laenge + Math.abs(cos) * dicke * 1.1) / 2 + px * 2;
  const ax = Math.max(0, stift.sx(x - rx)), bx = Math.min(BREIT - 1, stift.sx(x + rx));
  const ay = Math.max(0, stift.sy(y - ry)), by = Math.min(HOCH - 1, stift.sy(y + ry));
  const { farbe, teil: teile } = stift.bild;

  const lage: Lage = { stift, x, y, hell, opt, px, cos, sin, fu, fv, p, L, ziel, saat, spiegel, koerner, kornR, lu, lv, nrChl, am, st, gr, lumen, sk, dna, ax, bx, farbe, teile };
  for (let sy = ay; sy <= by; sy++) zeile(lage, sy);
  // Glanzlicht auf der Hülle oben links
  if (L < 96) {
    const gx = x - Math.abs(cos) * laenge * 0.2 - Math.abs(sin) * dicke * 0.2;
    const gy = y - Math.abs(cos) * dicke * 0.32 - Math.abs(sin) * laenge * 0.2;
    stift.punkt(gx, gy, hell > 0.5 ? F.gruen6 : F.gruen5);
  }
}

interface Lage {
  stift: Stift; x: number; y: number; hell: number; opt: ChloroplastOpt | undefined;
  px: number; cos: number; sin: number; fu: number; fv: number; p: number; L: number;
  ziel: boolean; saat: number; spiegel: number; koerner: number; kornR: number; lu: number; lv: number;
  nrChl: number; am: number; st: number; gr: number; lumen: number; sk: number; dna: number;
  ax: number; bx: number; farbe: Uint8Array; teile: Uint8Array;
}

// Eine Bildzeile als eigene Funktion: so übersetzt V8 die heiße Schleife einmal richtig.
function zeile(lage: Lage, sy: number): void {
  const {
    stift, x, y, hell, opt, px, cos, sin, fu, fv, p, L, ziel, saat, spiegel, koerner, kornR, lu, lv, nrChl, am, st, gr, lumen, sk, dna, ax, bx, farbe, teile,
  } = lage;
  const dy = stift.yUm(sy) - y;
  for (let sx = ax; sx <= bx; sx++) {
    const dx = stift.xUm(sx) - x;
    const ur = (dx * cos + dy * sin) * fu, v = (dy * cos - dx * sin) * fv;
    huelle(ur, v);
    const e = rand.tiefe;
    if (e < 0) continue;
    const i = sy * BREIT + sx;
    const s = schwelle(sx, sy);
    /** Darf ein Detail mit dieser Mindestlänge in Pixeln hier schon erscheinen? */
    const Ls = L * (1 + (s - 0.5) * 0.45);
    const licht = rand.nx * lu + rand.ny * lv;
    const u = ur * spiegel;

    // Mittlere Stufe: eine pralle Linse in den Farben der Perle, mit angedeuteten Grana
    if (L * (1 + (s - 0.5) * 0.2) < 96) {
      const a = u * spiegel / HALB_L, b = v / (DICK / 2);
      const nx = a * cos - b * sin, ny = a * sin + b * cos;
      const tag = -0.35 * nx - 0.8 * ny;
      const l = tag + 0.5 * Math.sqrt(Math.max(0, 1 - a * a - b * b));
      let c = ton(GRUEN, (0.9 + hell * 1.3 + (2 + hell) * (0.5 + (l - 0.5) * 0.9)) / 6, sx, sy);
      // Hüllsaum: nur oben links eine Spur heller, auf der Schattenseite dunkel
      if (e < p * 1.05 && tag < 0.1) c = F.gruen0;
      else if (Ls > 24 && e < p * 1.1 && tag > 0.35) c = HELLER[c];
      else if (Ls > 14) {
        for (const n of PERLEN) {
          const g = GRANA[n];
          const du = u - g.u, dv = v - g.v * 0.85;
          const hw = Math.max(g.breite * 0.62, p * 1.2), hh = Math.max(g.hoehe * 0.6, p * 1.2);
          if (Ls <= 30) {
            // erst nur weiche Tupfen
            if ((du * du) / (hw * hw) + (dv * dv) / (hh * hh) > 1.15) continue;
            c = DUNKLER[c];
          } else {
            // ab dem Zellbild kurze Stapel: dunkle Zeilen, dazwischen bleibt der Körper
            if (Math.abs(du) > hw * 1.1 || Math.abs(dv) > hh * 1.15) continue;
            if (Math.floor((dv + hh) / (p * 2)) % 2 === 0) c = DUNKLER[DUNKLER[c]];
          }
          if (Math.max(opt?.blitz ?? 0, opt?.blitze?.[n] ?? 0) > s) c = HELLER[HELLER[c]];
        }
        if (Ls > 24) {
          for (let j = 0; j < koerner; j++) {
            const k = STAERKE[ziel ? j : saat % 2];
            const du = u - k.u, dv = v - k.v, gr_ = Math.max(kornR * k.fa * 0.85, p * 0.8);
            if (du * du + dv * dv < gr_ * gr_) c = du + dv > p * 0.5 ? F.haut2 : F.haut3;
          }
        }
      }
      farbe[i] = c;
      teile[i] = nrChl;
      continue;
    }

    /* ---- Hülle: zwei helle Membranen mit dunklem Spalt ---- */
    const doppelt = Ls > 130;
    const m1 = Math.max(p * 1.05, 0.036), spalt = Math.max(p, 0.028), m2 = Math.max(p * 1.05, 0.032);
    if (e < m1) {
      let c: number;
      if (e < p && licht < -0.05) c = F.gruen0;
      else if (Ls < 45) c = licht > 0.75 ? F.gruen6 : licht > 0.2 ? F.gruen5 : licht > -0.45 ? F.gruen3 : F.gruen2;
      else c = licht > 0.8 ? F.gruen6 : licht > 0.25 ? F.gruen5 : licht > -0.6 ? F.gruen4 : F.gruen3;
      farbe[i] = c;
      teile[i] = am;
      continue;
    }
    if (doppelt && e < m1 + spalt) {
      farbe[i] = licht > 0.3 ? F.gruen1 : F.gruen0;
      teile[i] = am;
      continue;
    }
    if (doppelt && e < m1 + spalt + m2) {
      farbe[i] = licht > 0.55 ? F.gruen5 : licht > -0.2 ? F.gruen4 : licht > -0.75 ? F.gruen3 : F.gruen2;
      teile[i] = am;
      continue;
    }
    const innen = e - (doppelt ? m1 + spalt + m2 : m1);

    /* ---- Stroma: Flüssigkeit mit Tiefe ---- */
    const oben = -(u * spiegel * lu * -0.16 + v * 0.62);
    // Leuchten in der Flüssigkeit: das Licht sammelt sich unten rechts von der Mitte
    const gu = (u - 0.75) / 2.1, gv = (v - 0.3) / 1.05;
    const glut = Math.max(0, 1 - gu * gu - gv * gv);
    const wogen = wellen(u * 1.3 + 7, v * 1.8, 4);
    let wert = 1.7 + Math.min(1, Math.max(0, (240 - L) / 140)) * 0.85 + glut * 1.25 + oben * 0.35 + (hell - 0.9) * 1.2 + wogen * 0.3;
    // feine Schlieren: schmale helle Bögen in der Flüssigkeit
    const schliere = wellen(u * 1.1 + wellen(u * 1.6, v * 2.2, 9) * 0.9, v * 2.8, 5);
    if (Ls > 90 && Math.abs(schliere) < 0.055 && wellen(u * 1.9, v * 1.9, 6) > -0.15) wert += 0.75;
    // zwei breite Lichtbahnen quer durch die Flüssigkeit
    const bahn = (u * 0.62 + v * 1.0) * 1.25 + wogen * 0.2;
    if (Math.abs(bahn - 0.55) < 0.22 || Math.abs(bahn + 0.5) < 0.09) wert += 0.45;
    // Wölbung der angeschnittenen Schale: oben links liegt sie im Schatten, unten rechts im Licht
    const tiefe = 0.38;
    if (innen < tiefe) {
      const nah = 1 - innen / tiefe;
      wert += licht > 0 ? -nah * licht * 1.7 : -licht * nah * 1.5;
      if (Ls > 130 && innen < p && licht < -0.45) wert += 1;
    }
    // am Rand kühl (Widerschein), sonst nach Helligkeit von Blaugrün zu Gelbgrün
    let c = ton(innen < tiefe && licht < -0.2 ? KUEHL : SAFT, wert / 4, sx, sy, 0.45);
    let t = st;
    // Enzymknäuel: kleine Perlen mit Licht und Schatten
    if (Ls > 200) {
      const eu = Math.floor(u / 0.21), ev = Math.floor((v + (eu & 1) * 0.1) / 0.19);
      if (hash2(eu, ev, 81) < 0.34) {
        const du = (u - (eu + 0.3 + 0.4 * hash2(eu, ev, 82)) * 0.21) / p;
        const dv = (v + (eu & 1) * 0.1 - (ev + 0.3 + 0.4 * hash2(eu, ev, 83)) * 0.19) / p;
        const d = du * du + dv * dv;
        if (d < 2.3) c = du + dv < -0.4 ? HELLER[HELLER[c]] : du + dv > 0.9 ? DUNKLER[c] : HELLER[c];
      }
    }
    // Ribosomen als feine Körnchen
    if (Ls > 170) {
      const gu = Math.floor(u / 0.095), gv = Math.floor(v / 0.095);
      const h = hash2(gu, gv, 71);
      if (h < 0.16 + 0.22 * Math.max(0, wogen)) {
        const du = u - (gu + 0.25 + 0.5 * hash2(gu, gv, 72)) * 0.095;
        const dv = v - (gv + 0.25 + 0.5 * hash2(gu, gv, 73)) * 0.095;
        if (du >= -p / 2 && du < p * (h < 0.05 ? 1.5 : 0.5) && dv >= -p / 2 && dv < p / 2) {
          c = h < 0.24 ? HELLER[c] : DUNKLER[c];
        }
      }
    }

    /* ---- hintere Grana, dann Bänder, dann vordere Grana ---- */
    let getroffen = false;
    const ei = eimer(u, v);
    const gm = grana_da[ei], bm = baender_da[ei];
    // erst die hintere Ebene, dann die Bänder, dann die vordere
    for (let ebene = 0; ebene < 2; ebene++) {
      if (ebene === 1) {
        // Stromathylakoide liegen zwischen den beiden Ebenen
        if (Ls > 48 && bm) {
          const dick = Math.max(p * 1.1, 0.03);
          for (let rest = bm; rest; rest &= rest - 1) {
            const j = 31 - Math.clz32(rest & -rest);
            const band = BAENDER[j];
            const u0 = band[0], v0 = band[1], u1 = band[2], v1 = band[3], sack = band[4];
            if (u < u0 || u > u1) continue;
            const q = (u - u0) / (u1 - u0);
            const d = v - (v0 + (v1 - v0) * q + sack * 4 * q * (1 - q));
            if (d < -dick || d > dick + p * 2) continue;
            if (d > dick) { c = DUNKLER[c]; continue; }
            const fern = j % 3 === 2;
            c = d < -dick + Math.max(p, 0.017)
              ? (fern ? F.gruen3 : oben > -0.2 ? F.gruen5 : F.gruen4)
              : d > dick - p ? F.gruen1 : fern ? F.gruen2 : F.gruen3;
            t = gr;
            getroffen = false;
          }
        }
      }
      for (let rest = gm & (ebene ? ~7 : 7); rest; rest &= rest - 1) {
      const n = 31 - Math.clz32(rest & -rest);
      const g = GRANA[n];
      if (g.hinten && Ls < 40) continue;
      const dv = v - g.v;
      const hh = g.hoehe / 2;
      if (dv < -hh - 0.12 || dv > hh + 0.14) continue;
      const du = u - g.u - g.neig * dv;
      const hw = g.breite / 2;
      if (du < -hw - 0.12 || du > hw + 0.18) continue;
      const blitz = Math.max(opt?.blitz ?? 0, opt?.blitze?.[n] ?? 0);

      const teil_h = teilung(s, p);
      const scheiben = teil_h === SCHEIBE;
      const anzahl = Math.max(1, Math.round(g.hoehe / teil_h));
      const hoehe = anzahl * teil_h;
      // die Münzen sieht man leicht von oben: ihre Kanten hängen in der Mitte durch
      const lage0 = Math.min(1, Math.abs(du) / (hw * 1.04));
      const rund = scheiben ? 0.06 * (Math.sqrt(1 - lage0 * lage0) - 0.7) : 0;
      const ab = dv + hoehe / 2 - rund;
      const nr = Math.floor(ab / teil_h);
      let farbton = -1;
      let offen = false;
      if (nr >= 0 && nr < anzahl) {
        const h1 = hash2(n, nr, 17), h2 = hash2(n, nr, 23);
        const versatz = scheiben ? (h1 - 0.5) * 0.06 : 0;
        const halb = hw * (scheiben ? 0.94 + h2 * 0.1 : 1);
        const q = du - versatz;
        const f = ab / teil_h - nr;
        const kante = Math.abs(q) - (halb - teil_h * 0.8);
        const hy = (f - 0.45) * teil_h;
        const drin = kante <= 0 || kante * kante + hy * hy * 2.2 < teil_h * teil_h * 0.6;
        if (drin) {
          const zeile = p / teil_h;
          const fuge = f > 1 - Math.max(zeile, 0.22);
          const lage = q / halb;
          if (g.hinten) {
            farbton = fuge ? F.gruen0 : f < 0.34 ? (lage < 0.2 ? F.haut1 : F.haut0) : lage < 0.45 ? F.gruen2 : F.gruen1;
          } else if (fuge) {
            farbton = F.gruen0;
          } else if (f < Math.max(zeile, 0.27)) {
            farbton = lage < -0.62 ? F.gruen6 : lage < 0.3 ? F.gruen5 : lage < 0.72 ? F.gruen4 : F.gruen3;
          } else {
            farbton = lage < -0.7 ? F.gruen4 : lage < 0.22 ? F.gruen3 : lage < 0.68 ? F.gruen2 : F.gruen1;
            if (nr > anzahl * 0.62 && farbton > F.gruen1) farbton--;
          }
        } else if (Math.abs(q) < halb + p * 0.5) {
          farbton = g.hinten ? F.gruen1 : F.gruen0;
        }
      }
      // Deckel: die oberste Münze sieht man leicht von oben
      if (p < 0.055 && ab < teil_h * 0.55) {
        const q = du / (hw * 0.97), w = (dv + hoehe / 2 - teil_h * 0.2 + 0.018) / 0.07;
        const d = q * q + w * w;
        if (d < 1 && g.offen >= 0 && p < 0.04) {
          // Deckel abgeschnitten: Membranring und heller Innenraum
          const ring = 1 - Math.max(p * 1.7, 0.024) / 0.066;
          const d2 = (du / (hw * 0.97 - 0.045)) ** 2 + (w / ring) ** 2;
          if (d2 < 1) { farbton = w < -ring * 0.35 ? F.haut1 : q + w * 0.5 > 0.45 ? F.haut3 : F.haut2; offen = true; }
          else farbton = w < 0 ? F.gruen6 : q < 0.2 ? F.gruen5 : F.gruen4;
        } else if (d < 1) {
          const rim = d > 1 - 2.4 * p / 0.066;
          farbton = g.hinten
            ? (rim && w < 0 ? F.haut1 : F.gruen2)
            : rim ? (w < 0 ? (q < 0.25 ? F.gruen6 : F.gruen5) : F.gruen2)
              : q + w * 0.6 < -0.3 ? F.gruen5 : q + w * 0.6 < 0.55 ? F.gruen4 : F.gruen3;
        }
      }
      if (farbton >= 0) {
        c = blitz > s ? HELLER[farbton] : farbton;
        t = offen ? lumen : gr;
        getroffen = true;
      } else if (!g.hinten && !getroffen) {
        // Schlagschatten nach unten rechts
        const sv = dv - 0.085, su = du - 0.075;
        if (Math.abs(sv) < hoehe / 2 && Math.abs(su) < hw) c = DUNKLER[c];
      }
      }
    }

    /* ---- DNA-Schlaufe und Ribosomen ---- */
    if (Ls > 75) {
      const du = u - DNA_ORT.u, dv = (v - DNA_ORT.v) * 1.15;
      const d2 = du * du + dv * dv;
      const aussen = DNA_ORT.r + 0.14;
      if (d2 < aussen * aussen) {
        t = dna;
        const d = Math.sqrt(d2), w = Math.atan2(dv, du);
        const ab = d - DNA_ORT.r * (1 + 0.2 * Math.sin(3 * w + 1) + 0.09 * Math.sin(5 * w));
        const dreh = 0.03 * Math.sin(11 * w);
        const dick = Math.max(p * 1.05, 0.016);
        if (Math.abs(ab) < dick * 2 + 0.04) c = DUNKLER[c];
        const vorn = Math.cos(11 * w) > 0;
        const a = Math.abs(ab - dreh) < dick, b = Math.abs(ab + dreh) < dick;
        if (a && (vorn || !b)) c = dv + du * 0.4 < -0.05 ? F.kohle1 : F.kern;
        else if (b) c = vorn ? F.kern : F.kohle1;
        for (let j = 0; j < 7; j++) {
          const wj = j * 0.9 + 0.3, rj = j % 3 === 1 ? 0.05 : DNA_ORT.r + 0.09;
          const qu = du - Math.cos(wj) * rj, qv = dv - Math.sin(wj) * rj;
          if (qu * qu + qv * qv < 0.0007 + p * p * 0.4) c = qu + qv < -p ? F.haut3 : qu + qv > p ? F.haut1 : F.kohle1;
        }
      }
    }

    /* ---- Fetttröpfchen ---- */
    if (Ls > 70) {
      for (let j = 0; j < LIPIDE.length; j++) {
        const ou = LIPIDE[j][0], ov = LIPIDE[j][1], or = LIPIDE[j][2];
        const du = u - ou, dv = v - ov;
        if (Math.abs(du) > or + p * 2 || Math.abs(dv) > or + p * 2) continue;
        const d = Math.sqrt(du * du + dv * dv);
        if (d < or) {
          const l = (du * lu * spiegel + dv * lv) / or;
          c = d > or - p && l < 0.1 ? F.zucker0 : l > 0.5 && d < or - p ? (l > 0.7 && d > or * 0.35 ? F.glanz : F.licht) : l > -0.25 ? F.zucker2 : F.zucker1;
          t = st;
        } else if (d < or + p * 2 && du + dv > 0) c = DUNKLER[c];
      }
    }

    /* ---- Stärkekörner: Schalen wie bei einer Perle ---- */
    for (let j = 0; j < koerner; j++) {
      const k = STAERKE[ziel ? j : saat % 2];
      const du = u - k.u, dv = v - k.v;
      const gr_ = (ziel && j === 1 ? 0.84 : 1) * (ziel ? kornR : Math.max(kornR * 0.8, 0.18));
      if (Math.abs(du) > gr_ * 1.6 + 0.1 || Math.abs(dv) > gr_ * 1.6 + 0.1) continue;
      const dreh = KORN_DREH[ziel ? j : saat % 2];
      const kc = dreh[0], ks = dreh[1];
      const a = (du * kc + dv * ks) / (gr_ * k.fa), b = (dv * kc - du * ks) / (gr_ * k.fb);
      const q = a * a + b * b;
      if (q >= 1) {
        // Schatten ins Stroma und Hof im Licht
        const sa = a - 0.2, sb = b - 0.3;
        if (sa * sa + sb * sb < 1) c = DUNKLER[c];
        continue;
      }
      const nu = a * kc - b * ks, nv = a * ks + b * kc;
      const l = nu * lu * spiegel + nv * lv;
      const lambert = l * 0.62 + Math.sqrt(1 - q) * 0.62;
      let stufe = 1.25 + lambert * 2.15;
      if (Ls > 110) {
        // Schalen um den außermittigen Bildungskern
        const hu = du + gr_ * 0.24, hv = dv + gr_ * 0.16;
        const ring = Math.sqrt(hu * hu + hv * hv * 1.5) / 0.062;
        const f = ring - Math.floor(ring);
        if (ring > 0.7 && f < Math.max(p / 0.062, 0.2)) stufe -= 0.75;
        else if (ring > 0.7 && f > 1 - p / 0.062) stufe += 0.35;
        if (ring < 0.35) stufe -= 0.8;
      }
      let kf = ton(KORN, stufe / 4, sx, sy, 0.25);
      const am_rand = q > 1 - 2 * p / gr_;
      if (am_rand) kf = l < -0.55 ? F.zucker1 : l < 0.15 ? F.zucker0 : l > 0.75 ? F.glanz : kf;
      const gu = a + 0.36, gv = b + 0.44;
      if (gu * gu * 0.6 + gv * gv * 1.8 < 0.05 + p * 0.5) kf = F.glanz;
      c = kf;
      t = sk;
    }

    farbe[i] = c;
    teile[i] = t;
  }
}
