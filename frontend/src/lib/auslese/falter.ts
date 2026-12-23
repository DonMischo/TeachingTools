/**
 * Spanner mit flach ausgebreiteten Flügeln (Vorbild Birkenspanner), Pixel für Pixel.
 * Koordinaten in halben Spannweiten, Körpermitte im Ursprung, y nach oben. Die Form hängt nur
 * von |x| ab (spiegelgleich), allein die Sprenkelung darf links und rechts leicht abweichen.
 */
import type { Aussehen } from "./werte";
import { lab, labInBild } from "./farbe";
import { korn } from "./rinde";

type Punkt = readonly [number, number];

const weich = (a: number, b: number, x: number) => {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  return t * t * (3 - 2 * t);
};
const glocke = (d: number, b: number) => Math.exp(-(d * d) / (b * b));

const TEILE = 720;
/** Gesamtstärke der Zeichnung; zeichnung 0,75 ist so unruhig wie eine Borkenplatte ohne ihre Furchen */
const KONTRAST = 0.95;
const TAU = Math.PI * 2;

/** Umriss als Abstand je Winkel um einen Ursprung im Flügel. */
interface Fluegel { ox: number; oy: number; radius: Float32Array; weit: number }

function fluegel(ox: number, oy: number, punkte: Punkt[], bogen: number): Fluegel {
  // geschlossene Catmull-Rom-Kurve durch die Stützpunkte, dicht abgetastet
  const kurve: [number, number][] = [];
  const n = punkte.length;
  for (let i = 0; i < n; i++) {
    const p0 = punkte[(i + n - 1) % n], p1 = punkte[i], p2 = punkte[(i + 1) % n], p3 = punkte[(i + 2) % n];
    for (let k = 0; k < 24; k++) {
      const t = k / 24, t2 = t * t, t3 = t2 * t;
      const c = (j: 0 | 1) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t
        + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3);
      const x = c(0) - ox, y = c(1) - oy;
      kurve.push([Math.atan2(y, x), Math.hypot(x, y)]);
    }
  }
  const radius = new Float32Array(TEILE);
  for (let i = 0; i < kurve.length; i++) {
    const [a0, r0] = kurve[i], [a1, r1] = kurve[(i + 1) % kurve.length];
    let d = a1 - a0;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    const schritte = Math.ceil((Math.abs(d) / TAU) * TEILE * 2) + 1;
    for (let s = 0; s <= schritte; s++) {
      const a = a0 + (d * s) / schritte;
      const k = ((Math.round((a / TAU) * TEILE) % TEILE) + TEILE) % TEILE;
      radius[k] = Math.max(radius[k], r0 + ((r1 - r0) * s) / schritte);
    }
  }
  // Außenrand leicht gebogt
  for (let k = 0; k < TEILE; k++) {
    let a = (k / TEILE) * TAU;
    if (a > Math.PI) a -= TAU;
    const amSaum = weich(-1.35, -1.1, a) * (1 - weich(0, 0.15, a));
    radius[k] *= 1 - bogen * amSaum * Math.abs(Math.sin(a * 20));
  }
  return { ox, oy, radius, weit: Math.max(...radius) };
}

function randAbstand(f: Fluegel, winkel: number): number {
  const k = (winkel / TAU) * TEILE;
  const i = Math.floor(k), t = k - i;
  const a = f.radius[(i + TEILE) % TEILE], b = f.radius[(i + 1 + TEILE) % TEILE];
  return a + (b - a) * t;
}

function innen(f: Fluegel, x: number, y: number): boolean {
  const dx = x - f.ox, dy = y - f.oy;
  const q = dx * dx + dy * dy;
  if (q >= f.weit * f.weit) return false;
  const r = randAbstand(f, Math.atan2(dy, dx));
  return q < r * r;
}

const VORN = fluegel(0.07, 0.07, [
  [0.03, 0.18], [0.27, 0.26], [0.55, 0.325], [0.8, 0.3], [0.955, 0.21], [0.995, 0.09],
  [0.91, -0.08], [0.79, -0.265], [0.62, -0.415], [0.42, -0.34], [0.22, -0.2], [0.02, -0.08],
], 0.012);
const HINTEN = fluegel(0.1, -0.2, [
  [0.02, 0.0], [0.26, -0.03], [0.53, -0.16], [0.71, -0.35], [0.69, -0.54], [0.55, -0.68],
  [0.34, -0.76], [0.18, -0.72], [0.07, -0.56], [0.0, -0.3],
], 0.02);

/** Deckung 0..1 aus vier Unterpunkten; weit weg vom Rand genügt ein Blick auf die Mitte. */
function deckung(f: Fluegel, x: number, y: number, d: number): number {
  const dx = x - f.ox, dy = y - f.oy;
  const q = dx * dx + dy * dy;
  const aussen = f.weit + 2 * d;
  if (q >= aussen * aussen) return 0;
  const abstand = Math.sqrt(q) - randAbstand(f, Math.atan2(dy, dx));
  if (abstand > 4 * d) return 0;
  if (abstand < -4 * d) return 1;
  return ((innen(f, Math.abs(x - d), y - d) ? 1 : 0) + (innen(f, x + d, y - d) ? 1 : 0)
    + (innen(f, Math.abs(x - d), y + d) ? 1 : 0) + (innen(f, x + d, y + d) ? 1 : 0)) / 4;
}

/** Liegt der Punkt (x = |x|) auf dem Körper? Liefert, wie weit innen (0 Rand … 1 Mitte), sonst −1. */
function koerperTeil(x: number, y: number): number {
  if (x > 0.14 || y > 0.33 || y < -0.79) return -1;
  // Brust mit Pelz
  let dx = x / 0.115, dy = (y - 0.075) / 0.175;
  const w = Math.atan2(dy, dx);
  const pelz = 1 + 0.085 * Math.sin(w * 23) * Math.sin(w * 9 + 1) + 0.04 * Math.sin(w * 41);
  let d = Math.sqrt(dx * dx + dy * dy) / pelz;
  let tief = d < 1 ? 1 - d : -1;
  // Kopf
  dx = x / 0.072; dy = (y - 0.265) / 0.062;
  d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1) tief = Math.max(tief, 1 - d);
  // Hinterleib, nach unten spitzer
  const t = (0.02 - y) / 0.8;
  if (t > 0 && t < 1) {
    const b = 0.078 * (1 - t * t * 0.8) * Math.sqrt(1 - t * t * t * t);
    if (x < b) tief = Math.max(tief, 1 - x / b);
  }
  return tief;
}

/** Fühler als Bogen aus kurzen Strecken: je fünf Zahlen x1, y1, x2, y2, halbe Breite */
const FUEHLER: Float64Array = (() => {
  const punkt = (t: number): Punkt => {
    const u = 1 - t;
    return [u * u * 0.032 + 2 * u * t * 0.14 + t * t * 0.42, u * u * 0.3 + 2 * u * t * 0.53 + t * t * 0.575];
  };
  const teile: number[] = [];
  for (let i = 0; i < 16; i++) {
    const [x1, y1] = punkt(i / 16), [x2, y2] = punkt((i + 1) / 16);
    teile.push(x1, y1, x2, y2, 0.0105 - 0.00035 * i);
    // Kammzähne
    if (i > 2 && i < 15) {
      const l = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / l, ny = (x2 - x1) / l;
      const z = 0.024 * Math.sin((i / 16) * Math.PI);
      teile.push(x2, y2, x2 + nx * z + (x2 - x1) * 0.4, y2 + ny * z + (y2 - y1) * 0.4, 0.0045);
    }
  }
  return Float64Array.from(teile);
})();

function amFuehler(x: number, y: number, mindest: number): boolean {
  // der Bogen steigt stetig: weit darunter oder darüber braucht man nicht zu suchen
  if (y < 0.27 || y > 0.63 || x > 0.46) return false;
  const bogen = 0.29 + x * (1.3 - 1.5 * x);
  if (Math.abs(y - bogen) > 0.09) return false;
  for (let i = 0; i < FUEHLER.length; i += 5) {
    const x1 = FUEHLER[i], y1 = FUEHLER[i + 1];
    if (Math.abs(x - x1) > 0.07) continue;
    const dx = FUEHLER[i + 2] - x1, dy = FUEHLER[i + 3] - y1;
    let t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - x1 - dx * t, ey = y - y1 - dy * t;
    const halb = Math.max(FUEHLER[i + 4], mindest);
    if (ex * ex + ey * ey < halb * halb) return true;
  }
  return false;
}

interface Muster { z: number; binde: boolean; /** Versatz im Rauschen, je Tier anders */ ab: number }

// Ergebnis des Flügelmusters: Helligkeitsabweichung, Bindenanteil und Flechtenschuppen
let dL = 0, band = 0, bandRand = 0, flechtig = 0;

/** Wolken aus drei Oktaven, jede gedreht, damit kein Gitter entsteht. */
function wolken(x: number, y: number): number {
  return 0.57 * korn(x, y, 1, 1, 0.8, 0.6) + 0.29 * korn(x + 17, y, 2, 2, 0.28, -0.96) + 0.14 * korn(x, y + 5, 4, 4, 0.92, 0.39);
}

/** Zeichnung eines Flügels. u: Wurzel 0 … Saum 1, v: Vorderrand 0 … Innenrand 1. */
function zeichne(m: Muster, hinten: boolean, x: number, y: number, sx: number, u: number, v: number, r: number): void {
  const { z, binde, ab } = m;
  // je Tier ein anderer Ausschnitt aus dem Rauschen
  const n = (px: number, py: number) => korn(px + ab, py, 1, 1, 0.8, 0.6);
  const s = (px: number, py: number) => korn(px, py + ab + 40, 1, 1, 0.6, -0.8);
  const ax = Math.abs(sx);
  const versatz = hinten ? 3.7 : 0;

  // Flecken und Strichel so groß wie die Marken der Borke (ein Flügel ist im Spiel keine 40 px breit)
  const wolke = 0.6 * wolken(ax * 4.6 + versatz + ab, y * 5.4) + 0.4 * wolken(sx * 5 + 11, y * 6 + ab);
  // Längsstrichel wie die Borkenfasern
  const strich = wolken(ax * 11 + versatz + 0.6 * n(ax * 5, y * 5), y * 4.2 + 31 + ab);
  const sprenkel = korn(sx + ab, y, 17, 17, 0.8, 0.6);
  const fein = korn(sx + ab, y, 42, 42, 0.54, -0.84);
  let mal = 0.19 * wolke - 0.17 * weich(0.08, 0.45, strich) + 0.1 * weich(0.1, 0.45, -strich)
    - 0.17 * weich(0.12, 0.52, sprenkel) + 0.11 * weich(0.18, 0.58, -sprenkel) + 0.045 * fein;
  // wenige helle Schuppenfelder in der Farbe der Flechten
  flechtig = weich(0.16, 0.34, wolken(ax * 6.5 + 40 + versatz + ab, y * 6.5) + 0.14 * sprenkel);
  mal += 0.13 * flechtig;

  // Querlinien: zwei dunkle gewellte Bänder mit hellem Begleiter
  const zacke = 0.026 * Math.sin(v * 21 + versatz) + 0.012 * Math.sin(v * 47 + 2) + 0.045 * s(v * 7 + versatz, 3.3) + 0.018 * sprenkel;
  // die Linien reißen ab und zu ab, sonst wirkt das Muster wie gestickt
  const kraft = 0.8 + 0.8 * n(v * 11 + versatz, 8.1);
  const q = u + zacke;
  const l1 = hinten ? 0.47 : 0.36, l2 = hinten ? 0.73 : 0.69;
  const nah1 = glocke(q - l1, 0.03), nah2 = glocke(q - l2, 0.032);
  let linie = -0.3 * nah1 * kraft + 0.08 * glocke(q - l1 + 0.062, 0.028)
    - 0.32 * nah2 * kraft + 0.12 * glocke(q - l2 - 0.066, 0.03);
  // helle gezackte Wellenlinie vor dem Saum, innen dunkel gesäumt
  const welle = u + 0.022 * Math.asin(Math.sin(v * 34)) + 0.015 * s(v * 17, 5.5);
  linie += 0.16 * glocke(welle - 0.865, 0.022) - 0.07 * glocke(welle - 0.82, 0.028);
  // Mittelfleck
  const fx = ax - (hinten ? 0.34 : 0.5), fy = y - (hinten ? -0.34 : 0.085);
  linie -= 0.3 * (1 - weich(0.6, 1.3, Math.hypot(fx / (hinten ? 0.03 : 0.048), fy / 0.034)));
  // Vorderrand mit dunklen Randflecken
  if (!hinten) linie -= (1 - weich(0.03, 0.16, v)) * (0.03 + 0.17 * weich(0.1, 0.6, Math.sin(u * 27 + 1)));

  // Adern strahlen von der Wurzel aus
  const lauf = v * 7.5 + 0.35;
  const ader = glocke((Math.abs(lauf - Math.floor(lauf) - 0.5) * r * (hinten ? 0.2 : 0.22)), 0.0065) * weich(0.12, 0.35, u);
  // Fransen am Saum, abwechselnd hell und dunkel
  const franse = weich(0.925, 0.945, u);
  const wuerfel = 0.18 * weich(-0.4, 0.4, Math.sin(v * 62)) - 0.11;

  // nahe den Linien tritt die Marmorierung zurück, damit sie lesbar bleiben
  mal = (mal * (1 - 0.25 * Math.max(nah1, nah2)) + linie - 0.055 * ader) * (1 - franse)
    + franse * (wuerfel + 0.03 * fein);
  mal -= 0.08 * glocke(u, 0.2);

  band = 0;
  bandRand = 0;
  let ruhig = 1;
  if (binde) {
    ruhig = 0.3;
    flechtig = 0;
    // quer über beide Flügel, nicht um die Wurzel gebogen: nach unten etwas schmaler
    const q2 = ax * 0.92 - y * 0.27 + 0.26 * (y + 0.2) * (y + 0.2)
      + 0.018 * Math.sin(y * 23) + 0.008 * sprenkel;
    const von = 0.41 - 0.04 * y, bis = 0.66 + 0.09 * y;
    band = weich(von - 0.012, von + 0.012, q2) * (1 - weich(bis - 0.012, bis + 0.012, q2));
    bandRand = Math.max(glocke(q2 - von + 0.022, 0.028), glocke(q2 - bis - 0.022, 0.028));
  }
  // bei zeichnung 0 bleiben nur ganz schwache Adern
  dL = mal * z * KONTRAST * ruhig - 0.012 * ader * (1 - z);
}

// Ergebnis der Schichten eines Pixels: Modulwerte statt einer Funktion je Pixel, das ist deutlich schneller
let L = 0, A = 0, B = 0, alpha = 0, frei = 0;

/** Schicht mit Deckung c obenauf legen; starr 1 = von der Helligkeitskorrektur ausgenommen. */
function lege(l: number, a: number, b: number, c: number, starr: number): void {
  const neu = c + alpha * (1 - c);
  const t = c / neu;
  L += (l - L) * t;
  A += (a - A) * t;
  B += (b - B) * t;
  frei += (starr - frei) * t;
  alpha = neu;
}

export function malFalter(a: Aussehen, pixel: number, seed: number): Uint8ClampedArray {
  const m: Muster = {
    ab: ((seed * 37) % 101) * 0.53,
    z: a.zeichnung, binde: a.binde,
  };
  const [basisL, basisA, basisB] = lab(a.hell, a.ton);
  const anzahl = pixel * pixel;
  const Ls = new Float32Array(anzahl), As = new Float32Array(anzahl), Bs = new Float32Array(anzahl);
  const deck = new Float32Array(anzahl), fest = new Float32Array(anzahl);
  const einheit = 0.47 * pixel;
  const mitte = pixel / 2;
  const d = 0.25 / einheit;
  const fein = 0.32 / einheit;

  for (let py = 0; py < pixel; py++) {
    const y = (mitte - py - 0.5) / einheit;
    if (y > 0.66 || y < -0.83) continue;
    for (let px = 0; px < pixel; px++) {
      const sx = (px + 0.5 - mitte) / einheit;
      const x = Math.abs(sx);
      if (x > 1.02) continue;

      // Deckung je Schicht
      const cv = deckung(VORN, x, y, d);
      const ch = cv === 1 ? 0 : deckung(HINTEN, x, y, d);
      let ck = 0, cf = 0;
      for (let k = 0; k < 4; k++) {
        const ux = Math.abs(x + (k & 1 ? d : -d)), uy = y + (k & 2 ? d : -d);
        if (koerperTeil(ux, uy) >= 0) ck += 0.25;
        if (amFuehler(ux, uy, fein)) cf += 0.25;
      }
      if (cv + ch + ck + cf === 0) continue;

      // Schichten von unten nach oben übereinanderlegen
      L = A = B = alpha = frei = 0;
      // Licht von links oben: kaum merklich über die ganze Fläche
      const licht = 0.018 * (y - sx);

      for (let lage = 0; lage < 2; lage++) {
        const hinten = lage === 0;
        const c = hinten ? ch : cv;
        if (c === 0) continue;
        const f = hinten ? HINTEN : VORN;
        // Muster-Ursprung für den Hinterflügel an der Wurzel, damit die Linien weiterlaufen
        const dx = x - f.ox, dy = y - f.oy;
        const w = Math.atan2(dy, dx);
        const rr = Math.hypot(dx, dy);
        const rand = randAbstand(f, w);
        const u = Math.min(1, rr / rand);
        const v = hinten
          ? Math.min(1, Math.max(0, (0.25 - w) / 2))
          : Math.min(1, Math.max(0, (0.42 - w) / 1.6));
        zeichne(m, hinten, x, y, sx, u, v, rr);
        let l = basisL + dL;
        let s = 0;
        // Schuppen: dunkle Zeichnung wärmer, helle blasser
        let ab = dL < 0 ? 1 - dL * 0.2 : Math.max(0.5, 1 - dL * 2.2);
        let la = l;
        if (band > 0 || bandRand > 0) {
          la += (0.2 - la) * bandRand * (1 - band);
          la += (0.855 + dL * 0.18 - la) * band;
          s = Math.max(band, bandRand);
          ab = ab * (1 - s);
        }
        let aa = basisA * ab, bb = basisB * ab;
        // Flechtenschuppen: ein Hauch Graugrün
        const gruen = flechtig * a.zeichnung * 0.7;
        aa += (-0.016 - aa) * gruen;
        bb += (0.016 - bb) * gruen;
        if (band > 0) {
          aa += 0.004 * band;
          bb += 0.04 * band;
        }
        // Rand etwas dunkler, der Vorderflügel wirft einen weichen Schatten nach unten
        let schatten = 0.04 * weich(0.9, 1, u);
        if (hinten) {
          schatten += innen(VORN, x - 0.01, y + 0.035) ? 0.085 : innen(VORN, x - 0.02, y + 0.075) ? 0.035 : 0;
          schatten += 0.012;
        }
        // Körper wirft Schatten auf die Flügel
        const nah = (sx - 0.04) / 0.19;
        schatten += 0.07 * glocke(nah, 0.8) * weich(-0.75, -0.45, y) * (1 - weich(0.15, 0.3, y));
        l = la + licht - schatten;
        lege(l, aa, bb, c, s);
      }

      if (ck > 0) {
        const tief = Math.max(0, koerperTeil(x, y));
        const haar = korn(sx + m.ab, y, 34, 14, 0.99, 0.12) * 0.6 + korn(sx + m.ab, y, 55, 28, 0.9, 0.44) * 0.5;
        let l = basisL - 0.035 + (0.05 + 0.1 * a.zeichnung) * haar;
        // Ringe am Hinterleib
        if (y < -0.1) l -= (0.03 + 0.07 * a.zeichnung) * weich(0.55, 0.9, Math.sin((y - x * x * 3) * 68));
        // dunkle Halsbinde
        l -= 0.09 * a.zeichnung * glocke(y - 0.2 + x * x * 2, 0.022);
        // Rundung mit Licht von links
        l += 0.075 * (weich(0, 0.8, tief) - 0.6) - 0.45 * sx * (1 - tief);
        // Augen
        const auge = 1 - weich(0.016, 0.024, Math.hypot(x - 0.055, y - 0.27));
        l += (0.16 - l) * auge * 0.85;
        lege(l, basisA, basisB, ck, 0);
      }
      if (cf > 0) lege(basisL - 0.08, basisA, basisB, cf * 0.92, 1);

      const i = py * pixel + px;
      Ls[i] = L;
      As[i] = A;
      Bs[i] = B;
      deck[i] = alpha;
      fest[i] = frei;
    }
  }

  // Zeichnung, Schatten und Körper verschieben die mittlere Helligkeit: zurück auf den Genwert
  let summe = 0, gewicht = 0;
  for (let i = 0; i < anzahl; i++) {
    const g = deck[i] * (1 - fest[i]);
    summe += Ls[i] * g;
    gewicht += g;
  }
  const ausgleich = gewicht > 0 ? basisL - summe / gewicht : 0;

  const bild = new Uint8ClampedArray(anzahl * 4);
  for (let i = 0; i < anzahl; i++) {
    if (deck[i] === 0) continue;
    const L = Math.min(0.93, Math.max(0.1, Ls[i] + ausgleich * (1 - fest[i])));
    labInBild(bild, i * 4, L, As[i], Bs[i]);
    bild[i * 4 + 3] = Math.round(deck[i] * 255);
  }
  return bild;
}
