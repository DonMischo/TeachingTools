/**
 * Borke mit Flechten, Pixel für Pixel. Erst ein Höhenfeld (Platten, Furchen, Schuppen, Fasern),
 * dann Licht darauf und die Farbe aus demselben Farbraum wie die Falter.
 * Jede Zeile hängt nur von ihrer Lage ab, damit der Aufrufer die Arbeit beliebig zerteilen kann.
 */
import { fbm, gradientRauschen, type Rauschen } from "@/lib/bausteine/welt/rauschen";
import { labInBild, saettigung } from "./farbe";

const weich = (a: number, b: number, x: number) => {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  return t * t * (3 - 2 * t);
};

// Ergebnis der letzten Zellensuche, damit je Pixel nichts angelegt wird. Als Feld, weil Kommazahlen
// in Modulvariablen bei jedem Schreiben neuen Speicher bräuchten.
const ZELLE = new Float64Array(5);
const KANTE = 0, QUER = 1, MITTEX = 2, MITTEY = 3, NUMMER = 4;

function streu(i: number, j: number, seed: number): number {
  let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(seed, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Die neun Punkte rund um die letzte Zelle: Nachbarpixel liegen fast immer in derselben. */
interface Merker { iu: number; iv: number; seed: number; x: Float64Array; y: Float64Array; h: Uint32Array }
const merker = (): Merker => ({ iu: NaN, iv: NaN, seed: 0, x: new Float64Array(9), y: new Float64Array(9), h: new Uint32Array(9) });
const PLATTEN = merker(), RISSE = merker();

/**
 * Worley-Zellen im gestreckten Raum (sx × sy Zellen je Einheit). `kante` ist der Abstand zur
 * Zellgrenze in Bildeinheiten, `quer` wie senkrecht die Grenze dort verläuft (1 = Längsfurche).
 */
function zellen(m: Merker, X: number, Y: number, sx: number, sy: number, seed: number): void {
  const u = X * sx, v = Y * sy;
  const iu = Math.floor(u), iv = Math.floor(v);
  if (iu !== m.iu || iv !== m.iv || seed !== m.seed) {
    m.iu = iu;
    m.iv = iv;
    m.seed = seed;
    for (let n = 0; n < 9; n++) {
      const i = iu - 1 + (n % 3), j = iv - 1 + ((n / 3) | 0);
      const h = streu(i, j, seed);
      m.x[n] = i + (h & 0xffff) / 65536;
      m.y[n] = j + (h >>> 16) / 65536;
      m.h[n] = h;
    }
  }
  let d1 = 1e9, d2 = 1e9, x1 = 0, y1 = 0, x2 = 0, y2 = 0, h1 = 0;
  for (let n = 0; n < 9; n++) {
    const px = m.x[n] - u, py = m.y[n] - v;
    const d = px * px + py * py;
    if (d < d1) { d2 = d1; x2 = x1; y2 = y1; d1 = d; x1 = px; y1 = py; h1 = m.h[n]; }
    else if (d < d2) { d2 = d; x2 = px; y2 = py; }
  }
  const nx = x2 - x1, ny = y2 - y1;
  const laenge = Math.sqrt(nx * nx + ny * ny) || 1;
  const gx = (nx / laenge) * sx, gy = (ny / laenge) * sy;
  const g = Math.sqrt(gx * gx + gy * gy);
  ZELLE[KANTE] = (d2 - d1) / (2 * laenge) / g;
  ZELLE[QUER] = Math.abs(gx) / g;
  ZELLE[NUMMER] = h1;
  ZELLE[MITTEX] = -x1 / sx;
  ZELLE[MITTEY] = -y1 / sy;
}

/** Kanäle je Abtastpunkt */
const N = 6;
const H = 0, SPALTE = 1, HELL = 2, TON = 3, FLECHTE = 4, GELB = 5;

interface Quelle { seed: number; r: Rauschen; s: Rauschen; t: Rauschen }
let zuletzt: Quelle | null = null;
function quelle(seed: number): Quelle {
  if (zuletzt?.seed !== seed) {
    zuletzt = { seed, r: gradientRauschen(seed), s: gradientRauschen(seed + 101), t: gradientRauschen(seed + 202) };
  }
  return zuletzt;
}

// Feines Korn aus einer einmal gerechneten Kachel: weich wie Gradientenrauschen, aber viel schneller
const KACHEL = 512;
let kachel: Float32Array | null = null;
function baueKachel(): Float32Array {
  const r = gradientRauschen(4711);
  const roh = new Float32Array(KACHEL * KACHEL);
  // vier Werte je Zelle; an den Rändern ineinandergeblendet, damit die Kachel nahtlos ist
  const n = KACHEL / 4;
  for (let y = 0; y < KACHEL; y++) for (let x = 0; x < KACHEL; x++) {
    const u = x / 4 + 0.13, v = y / 4 + 0.29, a = x / KACHEL, b = y / KACHEL;
    const oben = r(u, v) * (1 - a) + r(u - n, v) * a;
    const unten = r(u, v - n) * (1 - a) + r(u - n, v - n) * a;
    // beim Blenden verliert die Mitte Kontrast: ausgleichen
    roh[y * KACHEL + x] = (oben * (1 - b) + unten * b)
      / Math.sqrt((a * a + (1 - a) * (1 - a)) * (b * b + (1 - b) * (1 - b)));
  }
  return roh;
}

/**
 * Korn mit fx × fy Zellen je Einheit, um einen eigenen Winkel (c = cos, s = sin) gedreht:
 * Liegen alle Schichten gleich, sieht man ihr Gitter als Gewebe. Die Falter nutzen dasselbe Korn.
 */
export function korn(X: number, Y: number, fx: number, fy: number, c: number, s: number): number {
  const k = kachel ?? (kachel = baueKachel());
  const u = (X * c - Y * s) * fx * 4, v = (X * s + Y * c) * fy * 4;
  const iu = Math.floor(u), iv = Math.floor(v);
  const a = u - iu, b = v - iv;
  const x0 = iu & (KACHEL - 1), x1 = (iu + 1) & (KACHEL - 1);
  const y0 = (iv & (KACHEL - 1)) * KACHEL, y1 = ((iv + 1) & (KACHEL - 1)) * KACHEL;
  const o = k[y0 + x0] + (k[y0 + x1] - k[y0 + x0]) * a;
  const n = k[y1 + x0] + (k[y1 + x1] - k[y1 + x0]) * a;
  return o + (n - o) * b;
}

/** Runde, körnige Tupfen: je Zelle höchstens einer, mit zufälligem Ort und Halbmesser. */
function tupfen(X: number, Y: number, seed: number): number {
  const u = (X * 0.82 - Y * 0.57) * 90, v = (X * 0.57 + Y * 0.82) * 90;
  const iu = Math.floor(u), iv = Math.floor(v);
  const h = streu(iu, iv, seed);
  if ((h >>> 30) < 2) return 0;
  const radius = 0.14 + 0.2 * (((h >>> 16) & 255) / 255);
  const dx = u - iu - 0.35 - 0.3 * ((h & 255) / 255), dy = v - iv - 0.35 - 0.3 * (((h >>> 8) & 255) / 255);
  const d = Math.sqrt(dx * dx + dy * dy) + 0.11 * korn(X, Y, 260, 260, 0.6, 0.8);
  return 1 - weich(radius * 0.6, radius * 1.15, d);
}

/** Langsam veränderliche Größen: nur jedes vierte Pixel rechnen und in der Zeile dazwischen mitteln. */
const SCHRITT = 4;
const G = 7;
const WARPX = 0, WARPY = 1, BREIT = 2, TONG = 3, WOLKE = 4, NEBEN = 5, NEST = 6;

function grob(q: Quelle, X: number, Y: number, g: Float32Array, o: number): void {
  const { r, s, t } = q;
  g[o + WARPX] = 0.05 * fbm(r, X * 5, Y * 3, 2) + 0.015 * s(X * 17 + Y * 5, Y * 8 - X * 3);
  g[o + WARPY] = 0.09 * fbm(s, X * 6 + 9.1, Y * 4, 2) + 0.012 * r(X * 25 - Y * 11, Y * 20 + X * 9);
  // Furchen von haarfein bis breit
  g[o + BREIT] = 0.0098 + 0.0125 * r(X * 7 + Y * 3 + 40, Y * 4.5);
  // der Farbton wandert nur großflächig, sonst werden die Platten zu bunten Feldern
  g[o + TONG] = 0.11 * fbm(t, X * 1.7 + 3, Y * 1.5, 2);
  g[o + WOLKE] = s(X * 21 + Y * 8, Y * 10 - X * 6);
  g[o + NEBEN] = weich(-0.35, 0.35, t(X * 15 + 3, Y * 9));
  g[o + NEST] = s(X * 7 + 31, Y * 7);
}

function taste(q: Quelle, X: number, Y: number, g: Float32Array, z: Float32Array, o: number): void {
  // Verzerren, damit nichts nach Gitter aussieht; die feine Stufe franst die Ränder aus
  const wx = X + g[WARPX] + 0.005 * korn(X, Y, 62, 31, 0.94, 0.34);
  const wy = Y + g[WARPY];

  // Platten und tiefe Furchen
  zellen(PLATTEN, wx, wy, 9.6, 2.5, q.seed);
  const platte = ZELLE[NUMMER], k = ZELLE[KANTE], q1 = ZELLE[QUER], dx = ZELLE[MITTEX], dy = ZELLE[MITTEY];
  const breit = g[BREIT] + 0.0022 * korn(X, Y, 48, 30, 0.83, -0.56);
  // Querrisse bleiben schmaler und flacher, sonst sieht es nach Pflaster aus
  const w = Math.max(0.0016, breit * (0.3 + 0.7 * q1 * q1));
  const tiefe = 0.4 + 0.6 * q1;
  const furche = (1 - weich(w * 0.15, w * 1.25, k)) * tiefe;
  // schräge Wand aus der Furche heraus, danach rundet sich die Platte weiter
  const wand = weich(0, w * 2.1, k);
  const rund = 1 - Math.min(1, k / 0.042);
  const woelbung = 1 - rund * rund;

  // Nebenrisse innerhalb der Platten
  zellen(RISSE, wx + 0.006 * korn(X, Y, 45, 30, 0.7, 0.71), wy, 21, 8, q.seed + 7);
  const riss = (1 - weich(0.0006, 0.0034, ZELLE[KANTE])) * g[NEBEN] * (0.3 + 0.7 * ZELLE[QUER]);

  // Schuppen: Schichten mit scharfer Unterkante, wie abgeblätterte Borke
  const fein = korn(X, Y, 150, 120, 0.82, 0.57);
  const krume = korn(X, Y, 100, 62, 0.91, -0.41);
  // das Korn zackt die Schuppenkanten aus, sonst sehen sie wie Höhenlinien aus
  const lage = (korn(wx, wy, 27, 9, 0.99, -0.14) + 0.45 * korn(wx, wy, 58, 26, 0.96, 0.28) + 0.1 * krume + 1.5) * 1.8;
  const stufe = Math.floor(lage), rest = lage - stufe;
  const schuppe = stufe + weich(0.8, 1, rest);

  // Längsfasern: schmale Grate
  const faser = korn(wx, wy, 96, 15, 0.995, 0.09);
  const grat = 1 - 2 * Math.abs(faser);

  const wx2 = ((platte >>> 3) & 255) / 255 - 0.5, wy2 = ((platte >>> 11) & 255) / 255 - 0.5;
  let h = 0.0085 * wand * tiefe + 0.0085 * woelbung * tiefe
    // jede Platte etwas gekippt
    + (dx * wx2 * 0.08 + dy * wy2 * 0.024) * wand
    + 0.0023 * schuppe * wand
    + 0.0012 * grat + 0.0006 * fein + 0.0007 * krume
    - 0.0026 * riss;

  // Flechten: Lappen mit gekräuseltem Rand, in den Furchen unterbrochen
  let flechte = 0;
  const grund = 0.67 * korn(X, Y, 11, 9.5, 0.97, 0.24) + 0.33 * korn(X, Y, 23, 20, 0.5, -0.87);
  if (grund > -0.04) {
    const roh = grund + 0.26 * korn(X, Y, 42, 42, 0.93, 0.36) + 0.17 * korn(X, Y, 110, 110, 0.6, -0.8);
    flechte = weich(0.205, 0.255, roh);
    if (flechte > 0) {
      flechte *= 1 - weich(0.15, 0.6, furche);
      h += flechte * (0.0017 + 0.0016 * korn(X, Y, 170, 170, 0.77, 0.64));
    }
  }

  // ockergelbe Tupfen, nur in wenigen Nestern
  let gelb = 0;
  if (g[NEST] > 0.5) {
    gelb = tupfen(X, Y, q.seed + 13) * (1 - furche) * weich(0.5, 0.6, g[NEST]);
    h += 0.0012 * gelb;
  }

  z[o + H] = h;
  z[o + SPALTE] = Math.min(1, furche + 0.45 * riss);
  z[o + HELL] = (((platte >>> 19) & 255) / 255 - 0.5) * 0.04
    + 0.04 * g[WOLKE] + 0.022 * grat + 0.034 * fein
    // jede Schuppe dunkelt zu ihrer Kante hin ab
    + 0.042 * (0.5 - rest) + 0.042 * krume
    // dunkle und helle Sprenkel
    - 0.1 * weich(0.2, 0.55, korn(X, Y, 80, 48, 0.88, 0.47))
    + 0.075 * weich(0.25, 0.6, korn(X, Y, 88, 62, 0.74, -0.67));
  z[o + TON] = 0.35 + (((platte >>> 24) & 255) / 255 - 0.5) * 0.08 + g[TONG];
  z[o + FLECHTE] = flechte;
  z[o + GELB] = gelb;
}

// Licht von links oben
const LX = -0.55, LY = -0.6, LZ = 0.58;

export function malRinde(
  ziel: Uint8ClampedArray, breite: number, hoehe: number, einheit: number, seed: number,
  vonZeile: number, bisZeile: number,
): void {
  const von = Math.max(0, vonZeile), bis = Math.min(hoehe, bisZeile);
  if (bis <= von) return;
  const q = quelle(seed);
  const spalten = breite + 2;
  // drei Zeilen reichen für die Neigung: darüber, hier, darunter
  let oben = new Float32Array(spalten * N), hier = new Float32Array(spalten * N), unten = new Float32Array(spalten * N);
  const stuetzen = Math.ceil(spalten / SCHRITT) + 1;
  const raster = new Float32Array(stuetzen * G);
  const g = new Float32Array(G);
  const zeile = (z: Float32Array, y: number) => {
    const Y = y / einheit;
    for (let i = 0; i < stuetzen; i++) grob(q, (i * SCHRITT - 1) / einheit, Y, raster, i * G);
    for (let x = 0; x < spalten; x++) {
      const i = (x / SCHRITT) | 0, f = x / SCHRITT - i;
      for (let c = 0; c < G; c++) {
        const a = raster[i * G + c];
        g[c] = a + (raster[(i + 1) * G + c] - a) * f;
      }
      taste(q, (x - 1) / einheit, Y, g, z, x * N);
    }
  };
  zeile(oben, von - 1);
  zeile(hier, von);
  const steil = einheit / 2;

  for (let y = von; y < bis; y++) {
    zeile(unten, y + 1);
    const Y = y / einheit;
    for (let x = 0; x < breite; x++) {
      const o = (x + 1) * N;
      const X = x / einheit;
      const gx = (hier[o + N + H] - hier[o - N + H]) * steil;
      const gy = (unten[o + H] - oben[o + H]) * steil;
      const licht = (-gx * LX - gy * LY + LZ) / Math.sqrt(gx * gx + gy * gy + 1) - LZ;
      const spalte = hier[o + SPALTE];
      const flechte = hier[o + FLECHTE];
      const gelb = hier[o + GELB];

      let L = 0.43 + hier[o + HELL];
      let ton = hier[o + TON];
      // Furchen: dunkelbraun
      L += (0.255 - L) * spalte * 0.88;
      ton += (0.6 - ton) * spalte;
      let s = saettigung(L);
      let a = (-0.008 + 0.036 * ton) * s, b = (-0.022 + 0.097 * ton) * s;

      // etwas Moos tief in manchen Furchen
      if (spalte > 0.35) {
        const moos = weich(0.15, 0.55, q.s(X * 11 + 60, Y * 8)) * weich(0.35, 0.8, spalte);
        if (moos > 0) {
          const krume = korn(X, Y, 200, 200, 0.8, 0.6);
          L += (0.35 + 0.09 * krume - L) * moos * 0.85;
          a += (-0.035 - a) * moos * 0.85;
          b += (0.062 - b) * moos * 0.85;
        }
      }
      if (flechte > 0) {
        // silbrige Kruste: heller Rand, körnige Mitte mit dunklen Poren; dünne Stellen lassen die Borke durch
        const rand = 4 * flechte * (1 - flechte);
        const fleck = 1.4 * korn(X, Y, 130, 130, 0.54, 0.84);
        const poren = weich(0.2, 0.5, korn(X, Y, 165, 165, 0.92, -0.39));
        const art = q.s(X * 5 + 80, Y * 5);
        const fl = 0.565 + 0.035 * art + 0.085 * fleck + 0.09 * rand - 0.15 * poren + 0.5 * hier[o + HELL];
        const deckt = flechte * (0.86 + 0.12 * fleck);
        L += (fl - L) * deckt;
        a += (-0.014 - 0.008 * art - a) * deckt;
        b += (0.012 + 0.016 * art - b) * deckt;
      }
      if (gelb > 0) {
        L += (0.6 - L) * gelb * 0.85;
        a += (0.012 - a) * gelb;
        b += (0.085 - b) * gelb;
      }

      L += licht * (licht > 0 ? 0.27 : 0.22);
      // Verschattung am Grund der Furchen
      L -= 0.035 * spalte * spalte;
      // weiches, fleckiges Sonnenlicht
      L += 0.04 * q.r(X * 2.6 + 90, Y * 2.6);
      if (L < 0.17) L = 0.17;

      const i = (y * breite + x) * 4;
      labInBild(ziel, i, L, a, b);
      ziel[i + 3] = 255;
    }
    const frei = oben;
    oben = hier;
    hier = unten;
    unten = frei;
  }
}
