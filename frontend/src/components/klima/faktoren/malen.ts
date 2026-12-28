/**
 * Die Reliefkarte Bildpunkt für Bildpunkt und die Windstriche. Klimazonen werden nur an jedem dritten
 * Punkt gerechnet und dazwischen gemischt; so bleibt das Malen schnell.
 */
import { hoehe, jahreszeit, KM, kuesten, lage, NORDRAND, SUEDRAND, vegetation, werteBei, ZONEN, type Gebirge } from "@/lib/klima/kontinent";
import { anLand } from "./ort";

export const BILD_B = 300, BILD_H = 268;
/** Karte im SVG: 900 × 800 */
export const xVon = (km: number) => (km / KM) * 900;
export const yVon = (breite: number) => ((NORDRAND - breite) / (NORDRAND - SUEDRAND)) * 800;
export const punktBei = (x: number, y: number) => ({ km: (x / 900) * KM, breite: NORDRAND - (y / 800) * (NORDRAND - SUEDRAND) });

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const KUESTE = [126, 196, 214], TIEF = [22, 62, 112];

/** Feines Korn ohne Streifen, zwischen 0 und 1 */
const koernung = (x: number, y: number) => {
  const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Gibt zwischendurch ab (`yield`), damit die Seite beim Rechnen nicht stockt. */
export function* maleKarte(g: Gebirge): Generator<void, Uint8ClampedArray<ArrayBuffer>> {
  const bild = new Uint8ClampedArray(BILD_B * BILD_H * 4);
  const kmJe = KM / BILD_B, gradJe = (NORDRAND - SUEDRAND) / BILD_H;
  const breite = (y: number) => NORDRAND - (y + 0.5) * gradJe, km = (x: number) => (x + 0.5) * kmJe;

  // Farbe der Klimazone an jedem dritten Punkt (auf dem Meer: die der nächsten Küste)
  const S = 3, nb = Math.ceil(BILD_B / S) + 1, nh = Math.ceil(BILD_H / S) + 1, farben: number[][] = [];
  for (let j = 0; j < nh; j++) {
    for (let i = 0; i < nb; i++) {
      const p = anLand({ breite: breite(j * S), km: km(i * S) });
      farben.push(rgb(ZONEN[vegetation(werteBei(p, g)!, p.breite)].farbe));
    }
    yield;
  }

  const land = new Uint8Array(BILD_B * BILD_H), hoch = new Float32Array(BILD_B * BILD_H);
  for (let y = 0; y < BILD_H; y++) for (let x = 0; x < BILD_B; x++) {
    const p = { breite: breite(y), km: km(x) }, n = y * BILD_B + x;
    if (lage(p)) { land[n] = 1; hoch[n] = hoehe(p, g); }
    if (x === BILD_B - 1 && y % 8 === 7) yield;
  }
  // Entfernung zum Land (in Bildpunkten) in zwei Durchgängen
  const weit = new Float32Array(BILD_B * BILD_H).map((_, n) => (land[n] ? 0 : 999));
  const pruefe = (n: number, x: number, y: number, d: number) => {
    if (x >= 0 && x < BILD_B && y >= 0 && y < BILD_H) weit[n] = Math.min(weit[n], weit[y * BILD_B + x] + d);
  };
  for (let y = 0; y < BILD_H; y++) for (let x = 0; x < BILD_B; x++) {
    const n = y * BILD_B + x;
    pruefe(n, x - 1, y, 1); pruefe(n, x, y - 1, 1); pruefe(n, x - 1, y - 1, 1.4); pruefe(n, x + 1, y - 1, 1.4);
  }
  for (let y = BILD_H - 1; y >= 0; y--) for (let x = BILD_B - 1; x >= 0; x--) {
    const n = y * BILD_B + x;
    pruefe(n, x + 1, y, 1); pruefe(n, x, y + 1, 1); pruefe(n, x + 1, y + 1, 1.4); pruefe(n, x - 1, y + 1, 1.4);
  }

  yield;

  for (let y = 0; y < BILD_H; y++) for (let x = 0; x < BILD_B; x++) {
    const n = y * BILD_B + x;
    if (x === 0 && y % 16 === 15) yield;
    let r: number, gr: number, b: number;
    if (land[n]) {
      const i = Math.floor(x / S), j = Math.floor(y / S), u = x / S - i, v = y / S - j;
      const [a, c, d, e] = [farben[j * nb + i], farben[j * nb + i + 1], farben[(j + 1) * nb + i], farben[(j + 1) * nb + i + 1]];
      [r, gr, b] = [0, 1, 2].map(k => (a[k] * (1 - u) + c[k] * u) * (1 - v) + (d[k] * (1 - u) + e[k] * u) * v);
      // Schattierung: Licht von Nordwesten
      const nw = x > 0 && y > 0 ? hoch[n - BILD_B - 1] : 0, so = x < BILD_B - 1 && y < BILD_H - 1 ? hoch[n + BILD_B + 1] : 0;
      const licht = Math.max(-70, Math.min(70, (so - nw) * 0.16)) + koernung(x, y) * 12 - 6;
      const fels = Math.min(0.75, Math.max(0, (hoch[n] - 700) / 2600));
      [r, gr, b] = [r, gr, b].map((k, q) => k * (1 - fels) + [150, 132, 112][q] * fels + licht);
      if (hoch[n] > 2850) [r, gr, b] = [r, gr, b].map(k => k * 0.4 + 150);
      const rand = (x > 0 && !land[n - 1]) || (x < BILD_B - 1 && !land[n + 1]) || (y > 0 && !land[n - BILD_B]) || (y < BILD_H - 1 && !land[n + BILD_B]);
      if (rand) [r, gr, b] = [r * 0.5 + 118, gr * 0.5 + 112, b * 0.5 + 88];
    } else {
      const t = Math.min(1, weit[n] / 38) ** 0.6;
      const welle = Math.sin(x * 0.33 + Math.sin(y * 0.21) * 3) * Math.sin(y * 0.55 + x * 0.07) * 6;
      [r, gr, b] = [0, 1, 2].map(k => KUESTE[k] * (1 - t) + TIEF[k] * t + welle);
    }
    bild.set([r, gr, b, 255], n * 4);
  }
  return bild;
}

type Strich = { km: number; breite: number; dkm: number; dbreite: number; farbe: string; versatz: number };
/** Feste, gestreute Startpunkte: kein Zufall beim Zeichnen */
const streu = (i: number, a: number) => (i * a) % 1;
export function winde(monat: number): Strich[] {
  const s = jahreszeit(monat), aus: Strich[] = [];
  for (let i = 0; i < 22; i++) {
    const nord = i % 2 ? 1 : -1;
    aus.push({ km: 900 + streu(i, 0.618) * 7800, breite: nord * (9 + streu(i, 0.377) * 19), dkm: -1100, dbreite: -nord * 6, farbe: "#ffffff", versatz: streu(i, 0.233) });
    const b = nord * (37 + streu(i, 0.534) * 26);
    if (b > SUEDRAND + 1) aus.push({ km: streu(i, 0.755) * 7800, breite: b, dkm: 1200, dbreite: 0, farbe: "#fde68a", versatz: streu(i, 0.419) });
  }
  if (Math.abs(s) > 0.3) {
    for (let i = 0; i < 6; i++) {
      const breite = 22 + i * 2.6, kueste = kuesten(breite)![1], rein = s > 0;
      aus.push({ km: rein ? kueste + 800 : kueste - 1100, breite: breite - (rein ? 3 : 0), dkm: rein ? -1700 : 1700, dbreite: rein ? 3 : -3, farbe: "#f0abfc", versatz: streu(i, 0.618) });
    }
  }
  return aus;
}

export function maleWinde(g: CanvasRenderingContext2D, b: number, h: number, monat: number, zeit: number) {
  g.clearRect(0, 0, b, h);
  g.lineCap = "round";
  for (const w of winde(monat)) {
    const u = (zeit * 0.28 + w.versatz) % 1;
    const bei = (t: number) => [xVon(w.km + w.dkm * t) * (b / 900), yVon(w.breite + w.dbreite * t) * (h / 800)];
    const [x0, y0] = bei(u * 0.7), [x1, y1] = bei(u * 0.7 + 0.3);
    g.globalAlpha = 0.25 + 0.7 * Math.sin(Math.PI * u);
    g.strokeStyle = w.farbe; g.lineWidth = 2;
    const a = Math.atan2(y1 - y0, x1 - x0);
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
    g.lineTo(x1 - 6 * Math.cos(a - 0.5), y1 - 6 * Math.sin(a - 0.5));
    g.moveTo(x1, y1); g.lineTo(x1 - 6 * Math.cos(a + 0.5), y1 - 6 * Math.sin(a + 0.5));
    g.stroke();
  }
  g.globalAlpha = 1;
}
