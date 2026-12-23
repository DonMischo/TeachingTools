/**
 * Pixelbilder zum Blatt »Kamera und Auge«: die Bühne »Blume und Baum – Gerät im Schnitt« (320 × 160,
 * nicht maßstäblich) und das Foto, das entsteht (160 × 120). Die Zahlen kommen aus geraeteOptik.ts.
 */
import rampen from "../rampen.json";
import type { PixelBild } from "../typen";
import { D0 } from "../auge/optik";
import { AUGE_NORMAL, masse, zeichneAugapfel, type Kasten } from "../auge/schnitt";
import { blatt, brillenglas, formZu, linie, punkt, stufe, weich, type Blatt, type Punkt } from "../auge/szene";
import { bildAbstand, schirmAbstand, type Einstellung, type Ziel } from "./geraeteOptik";

export const KASTEN: Kasten = { breite: 320, hoehe: 160, pxProMm: 4.6, mitteX: 236, mitteY: 80 };
const ACHSE = KASTEN.mitteY, BODEN = 150;
export const SENSOR_X = 290;               // Kamera: Sensorebene
const PX_KAMERA = 1.6;                     // Bildpunkte je mm entlang der Achse
const UEBERTRIEBEN = 2.5;                  // Auge: Abstand Netzhaut ↔ scharfer Punkt vergrößert
// So nah an der Achse, dass die Mittelstrahlen höchstens 2,6 mm daneben auf die Netzhaut treffen (sonst blinder Fleck).
export const PUNKT: Record<Ziel, Punkt> = { blume: [82, 96], baum: [28, 56] };

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
const toene = (...h: string[]) => h.map(rgb);
// je Stoff: Index 0 = Umriss, dann dunkel → hell
const STOFF = {
  himmel: toene("#2a5a9a", "#3f78bd", "#5a98d4", "#7db6e6", "#a9d3f2", "#d3ecfb"),
  wolke: toene("#8fa9c6", "#b9cde2", "#d3e0ee", "#e6eef7", "#f4f8fc", "#ffffff"),
  berg: toene("#3d5578", "#516b8f", "#6682a5", "#7c99ba", "#96b1cc", "#b4cade"),
  wiese: toene("#17381c", "#285a28", "#3a7a30", "#549a38", "#7ab944", "#aad65c"),
  laub: toene("#0e2a18", "#174a26", "#22662e", "#358536", "#56a640", "#86c552"),
  rinde: toene("#22140c", "#3b2416", "#553521", "#72492c", "#8f613b", "#b08352"),
  blatt: toene("#12361c", "#1d5a2a", "#2b7c34", "#429c3c", "#66bc48", "#9bda62"),
  rot: toene("#4a0a1e", "#8c1532", "#c22443", "#e8435a", "#fa7a82", "#ffb8b4"),
  gelb: toene("#5a3406", "#9a600c", "#d08f10", "#f4bd22", "#ffdc4c", "#fff3a6"),
  falter: toene("#3a2208", "#8a4a08", "#c97410", "#f29c1e", "#ffc24a", "#ffe494"),
  metall: toene("#0b0d12", "#1d212b", "#2e3441", "#444c5d", "#636d80", "#939db0"),
  messing: toene("#3a2408", "#6a4612", "#96691a", "#c09028", "#e2ba48", "#fbe084"),
  platine: toene("#08261c", "#0f3f2c", "#175a3c", "#22774c", "#3a9a62", "#6cc48a"),
  sensor: toene("#101a44", "#1c2c70", "#2c429c", "#465fc0", "#6c88dc", "#a8c0f8"),
  glas: rampen.hornhaut.map(rgb),
};
const STRAHL: Record<Ziel, RGB> = { blume: rgb("#ff8fb4"), baum: rgb("#ffe066") };

/** Körnung, damit keine Fläche glatt bleibt: fester Zufall 0 … 1 je Punkt. */
const korn = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

/** Füllt alle Punkte, für die `hell` eine Zahl 0 … 1 liefert; Raster an den Tongrenzen, 1 Punkt Umriss. */
function flaeche(b: Blatt, kasten: [number, number, number, number], farben: RGB[], hell: (x: number, y: number) => number | null, umriss = true) {
  const [x0, y0, x1, y1] = kasten.map(Math.round);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const h = hell(x, y);
    if (h === null) continue;
    const rand = umriss && (hell(x - 1, y) === null || hell(x + 1, y) === null || hell(x, y - 1) === null || hell(x, y + 1) === null);
    punkt(b, x, y, rand ? farben[0] : stufe(farben.slice(1), h * 4, ((x % 4) + 4) % 4, ((y % 4) + 4) % 4));
  }
}

/** Kugeliges Stück (Ellipse), Licht von oben links. `rau` = Körnung. */
function kugel(b: Blatt, cx: number, cy: number, rx: number, ry: number, farben: RGB[], rau = 0.12, umriss = true) {
  flaeche(b, [cx - rx, cy - ry, cx + rx, cy + ry], farben, (x, y) => {
    const u = (x - cx) / rx, v = (y - cy) / ry, q = u * u + v * v;
    return q > 1 ? null : 0.55 - 0.3 * u - 0.38 * v - 0.12 * q + rau * (korn(x, y) - 0.5);
  }, umriss);
}

/** Rechteck als Metallkante: oben und links heller. */
function klotz(b: Blatt, x: number, y: number, breite: number, hoehe: number, farben: RGB[], hell = 0.45) {
  flaeche(b, [x, y, x + breite - 1, y + hoehe - 1], farben, (i, j) => (i < x || j < y || i >= x + breite || j >= y + hoehe ? null
    : hell + (j === y + 1 || i === x + 1 ? 0.35 : 0) - 0.3 * (j - y) / hoehe + 0.08 * (korn(i, j) - 0.5)));
}

/** Blüte: sechs Blätter um eine gelbe Mitte. */
function bluete(b: Blatt, x: number, y: number, r: number) {
  for (const w of [-90, -30, 30, 90, 150, 210].map(g => g * Math.PI / 180))
    kugel(b, x + Math.cos(w) * r * 0.62, y + Math.sin(w) * r * 0.62, r * 0.48, r * 0.48, STOFF.rot, 0.1);
  kugel(b, x, y, r * 0.38, r * 0.38, STOFF.gelb, 0.6);
}

function baum(b: Blatt, x: number, y: number, r: number) {
  klotz(b, Math.round(x - r / 6), Math.round(y + r * 0.4), Math.max(3, Math.round(r / 3)), Math.round(r * 1.2), STOFF.rinde);
  const bueschel: [number, number, number][] = [[-0.55, 0.2, 0.6], [0.55, 0.15, 0.6], [0, -0.45, 0.65], [-0.3, -0.1, 0.6], [0.3, -0.05, 0.62], [0, 0.25, 0.62]];
  for (const [dx, dy, s] of bueschel) kugel(b, x + dx * r, y + dy * r, s * r, s * r * 0.92, STOFF.laub, 0.55);
}

// ---------- Strahlen ----------

export type Strahl = { ziel: Ziel; punkte: Punkt[]; gestrichelt: Punkt[] };

/** Je drei Strahlen von Blüte und Baumkrone; `scharf` = Treffpunkt je Ziel. */
export function strahlengang(e: Einstellung) {
  const kamera = e.geraet === "kamera";
  const m = masse(kamera ? AUGE_NORMAL : { ...AUGE_NORMAL, laenge: e.laenge });
  const linseX = kamera ? SENSOR_X - schirmAbstand(e) * PX_KAMERA : KASTEN.mitteX + m.linseX * KASTEN.pxProMm;
  const netz = KASTEN.mitteX + m.netzhautX * KASTEN.pxProMm;
  const schirm = (y: number) => (kamera ? SENSOR_X : netz - (50 - Math.sqrt(2500 - Math.min(40, Math.abs(y - ACHSE)) ** 2)));
  const glasX = KASTEN.mitteX + m.hornhautX * KASTEN.pxProMm - 14;
  const brille = kamera ? 0 : e.brille;
  const oeffnung = kamera ? 13 : 7;
  const strahlen: Strahl[] = [];
  const scharf = {} as Record<Ziel, Punkt>;
  for (const ziel of ["baum", "blume"] as const) {
    const p = PUNKT[ziel];
    const gerade = (x: number) => ACHSE + (ACHSE - p[1]) * (x - linseX) / (linseX - p[0]);   // durch die Linsenmitte
    let fx = linseX + bildAbstand(e, ziel) * PX_KAMERA;
    if (!kamera) {
      const daneben = (bildAbstand(e, ziel) - schirmAbstand(e)) * KASTEN.pxProMm * UEBERTRIEBEN;
      fx = netz;
      for (let i = 0; i < 3; i++) fx = Math.min(316, Math.max(linseX + 14, schirm(gerade(fx)) + daneben));
    }
    const f: Punkt = [fx, gerade(fx)];
    scharf[ziel] = f;
    for (const o of [-1, 0, 1]) {
      const l: Punkt = [linseX, ACHSE + o * oeffnung];
      const punkte: Punkt[] = [p];
      if (brille) punkte.push([glasX, p[1] + (l[1] - p[1]) * (glasX - p[0]) / (l[0] - p[0]) + o * brille * 0.6]);
      punkte.push(l);
      const auf = (x: number) => l[1] + (f[1] - l[1]) * (x - l[0]) / (f[0] - l[0]);
      let ende = schirm(auf(schirm(ACHSE)));
      ende = schirm(auf(ende));
      const treffer: Punkt = [ende, auf(ende)];
      if (f[0] < ende - 0.5) punkte.push(f);
      punkte.push(treffer);
      strahlen.push({ ziel, punkte, gestrichelt: f[0] > ende + 0.5 ? [treffer, f] : [] });
    }
  }
  return { strahlen, scharf, linseX, glasX, schirm };
}

// ---------- Die Bühne ----------

function landschaft(b: Blatt) {
  const grund = toene("#161c2b", "#1b2233", "#212a3e");
  for (let y = 0; y < b.hoehe; y++) for (let x = 0; x < b.breite; x++) punkt(b, x, y, stufe(grund, 2.2 - y / 90, x % 4, y % 4));
  // Hügel hinten mit dem Baum
  const huegel = (x: number) => 70 + ((x - 28) / 9) ** 2;
  flaeche(b, [0, 68, 112, BODEN], STOFF.wiese, (x, y) => (x < 0 || y > BODEN || y < huegel(x) ? null
    : 0.34 - (x - 28) / 160 - (y - huegel(x)) / 260 + 0.25 * (korn(x, y) - 0.5)));
  for (const [x, y, r] of [[8, 96, 5], [15, 99, 4], [47, 90, 4], [54, 118, 6], [27, 126, 5]]) kugel(b, x, y, r, r * 0.8, STOFF.laub, 0.7);
  baum(b, PUNKT.baum[0], PUNKT.baum[1], 15);
  // Wiese vorn
  flaeche(b, [0, BODEN - 2, 319, 159], STOFF.wiese, (x, y) => (x < 0 || x > 319 || y > 159 || y < BODEN - 2 * korn(x >> 1, 3) ? null
    : 0.6 - (y - BODEN) / 20 - x / 700 + 0.4 * (korn(x, y) - 0.5)), false);
  // Blume
  const [x, y] = PUNKT.blume;
  klotz(b, x - 1, y, 3, BODEN - y, STOFF.blatt, 0.55);
  kugel(b, x - 9, y + 30, 9, 4, STOFF.blatt);
  kugel(b, x + 9, y + 21, 9, 4, STOFF.blatt);
  bluete(b, x, y, 14);
}

function kameraGehaeuse(b: Blatt, linseX: number) {
  for (const dx of [-24, 0, 24]) for (let k = -1; k <= 1; k++)                   // Stativ
    linie(b, [266 + k, 128], [266 + dx + k, BODEN], STOFF.metall[k < 0 ? 4 : k ? 0 : 3]);
  klotz(b, 258, 124, 17, 6, STOFF.metall, 0.5);
  klotz(b, 244, 25, 40, 12, STOFF.metall, 0.5);                 // Sucherbuckel
  klotz(b, 294, 28, 11, 7, STOFF.messing, 0.6);                 // Auslöser
  klotz(b, 220, 35, 96, 90, STOFF.metall, 0.5);                 // Gehäuse …
  klotz(b, 226, 41, 72, 78, STOFF.metall, 0.04);                // … aufgeschnitten
  klotz(b, 174, 46, 52, 8, STOFF.metall, 0.55);                 // Tubus oben und unten
  klotz(b, 174, 106, 52, 8, STOFF.metall, 0.55);
  klotz(b, 220, 54, 6, 52, STOFF.metall, 0.04);
  klotz(b, 170, 45, 5, 10, STOFF.messing, 0.5);                 // Ring vorn am Tubus
  klotz(b, 170, 105, 5, 10, STOFF.messing, 0.5);
  for (const x of [222, 311]) for (const y of [37, 120]) kugel(b, x + 1, y + 1, 2, 2, STOFF.messing);    // Schrauben
  for (let x = 179; x < 220; x += 5) for (const y of [48, 108]) klotz(b, x, y, 2, 4, STOFF.metall, 0.2);   // Rillen
  klotz(b, SENSOR_X + 3, 46, 5, 68, STOFF.platine);             // Platine mit Sensor
  klotz(b, SENSOR_X, 50, 4, 60, STOFF.sensor, 0.6);
  for (let y = 53; y < 108; y += 4) punkt(b, SENSOR_X + 1, y, STOFF.sensor[5]);
  // Linse in ihrer Fassung: beides fährt, die Form bleibt
  const x = Math.round(linseX);
  klotz(b, x - 5, 54, 11, 7, STOFF.messing);
  klotz(b, x - 5, 99, 11, 7, STOFF.messing);
  flaeche(b, [x - 7, 60, x + 7, 100], STOFF.glas, (i, j) => {
    const q = ((j - ACHSE) / 20) ** 2;
    return q > 1 || Math.abs(i - x) > 1.5 + 5.5 * (1 - q) ? null : 0.45 - (i - x) / 22 - (j - ACHSE) / 70;
  });
  linie(b, [x - 3, 68], [x - 4, 75], STOFF.glas[5]);
}

export function zeichneGeraet(e: Einstellung): PixelBild {
  const { breite, hoehe } = KASTEN;
  const b = blatt(breite, hoehe);
  landschaft(b);
  linie(b, [4, ACHSE], [breite - 5, ACHSE], rgb("#3a4766"), 0.7, 4);      // optische Achse
  const weg = strahlengang(e);
  if (e.geraet === "kamera") kameraGehaeuse(b, weg.linseX);
  else {
    const auge = zeichneAugapfel(formZu({ ...AUGE_NORMAL, laenge: e.laenge }, D0 + e.akk), KASTEN).farben;
    for (let i = 0; i < breite * hoehe; i++)
      if (auge[i * 4 + 3]) punkt(b, i % breite, Math.floor(i / breite), [auge[i * 4], auge[i * 4 + 1], auge[i * 4 + 2]], auge[i * 4 + 3] / 255);
    if (e.brille) brillenglas(b, Math.round(weg.glasX), e.brille);
  }
  for (const s of weg.strahlen)                                          // Schatten: hell auf hell bleibt lesbar
    for (let i = 1; i < s.punkte.length; i++) {
      const [p, q] = [s.punkte[i - 1], s.punkte[i]];
      linie(b, [p[0], p[1] + 1], [q[0], q[1] + 1], STOFF.metall[0], 0.45);
    }
  for (const s of weg.strahlen) {
    for (let i = 1; i < s.punkte.length; i++) linie(b, s.punkte[i - 1], s.punkte[i], STRAHL[s.ziel], 0.9);
    if (s.gestrichelt.length) linie(b, s.gestrichelt[0], s.gestrichelt[1], STRAHL[s.ziel], 0.9, 2);
  }
  // Treffpunkte als kleine Sterne
  for (const ziel of ["baum", "blume"] as const) {
    const [x, y] = weg.scharf[ziel].map(Math.round);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]])
      punkt(b, x + dx, y + dy, dx || dy ? STRAHL[ziel] : [255, 255, 255]);
  }
  return { ...b, ids: new Uint16Array(breite * hoehe), teile: [] };
}

// ---------- Das Foto ----------

const B = 160, H = 120, R = 10;           // R = Rand, damit die Unschärfe an den Kanten nicht ausfranst

/** Hinten (deckend): Himmel, Berge, Hügel mit Baum und Zaun. */
function hinten(b: Blatt) {
  const W = b.breite, U = b.hoehe;
  flaeche(b, [0, 0, W, U], STOFF.himmel, (x, y) => 0.3 + y / 110 - x / 900, false);
  for (const [x, y, r] of [[40, 30, 11], [52, 26, 14], [66, 31, 10], [128, 20, 8], [138, 22, 10]]) kugel(b, x, y, r, r * 0.65, STOFF.wolke, 0.2, false);
  const berg = (x: number) => 62 - 16 * Math.max(0, 1 - Math.abs(x - 36) / 40) - 22 * Math.max(0, 1 - Math.abs(x - 90) / 46) + 2 * korn(x >> 2, 1);
  flaeche(b, [0, 20, W, 80], STOFF.berg, (x, y) => (y < berg(x) ? null : 0.75 - (y - berg(x)) / 40 + (berg(x + 3) < berg(x - 3) ? 0.2 : -0.15)));
  const huegel = (x: number) => 74 - 14 * Math.exp(-(((x - 128) / 34) ** 2)) + 3 * Math.sin(x / 19);
  flaeche(b, [0, 50, W, U], STOFF.wiese, (x, y) => (y < huegel(x) ? null : 0.72 - (y - huegel(x)) / 90 + (x - 128) / -500 + 0.35 * (korn(x, y) - 0.5)));
  for (let n = 0; n < 9; n++) {                                  // Tannen am Waldrand
    const x = 82 + n * 8 + 4 * korn(n, 21), y = huegel(x) + 2 + 3 * korn(n, 22);
    if (x > 112 && x < 142) continue;
    flaeche(b, [x - 5, y - 13, x + 5, y], STOFF.laub, (i, j) => (j > y || j < y - 13 || Math.abs(i - x) > (j - y + 14) / 3 ? null
      : 0.35 - (i - x) / 12 + 0.3 * (korn(i, j) - 0.5)));
  }
  baum(b, 128, 36, 17);
  // Haus mit rotem Dach rechts unter dem Baum
  klotz(b, 138, 76, 19, 13, STOFF.wolke, 0.55);
  flaeche(b, [135, 66, 160, 76], STOFF.rot, (x, y) => (y < 66 || y > 76 || Math.abs(x - 147.5) > y - 64 ? null : 0.55 - (x - 147) / 30 - (y % 3 ? 0 : 0.2)));
  klotz(b, 145, 81, 5, 8, STOFF.rinde, 0.5);
  klotz(b, 140, 79, 4, 4, STOFF.sensor, 0.7);
  klotz(b, 152, 79, 4, 4, STOFF.sensor, 0.7);
  for (let x = 4; x < 100; x += 11) klotz(b, x, Math.round(huegel(x)) + 3, 3, 10, STOFF.rinde, 0.65);
  linie(b, [4, huegel(4) + 6], [48, huegel(48) + 6], STOFF.rinde[3]);
  linie(b, [48, huegel(48) + 6], [96, huegel(96) + 6], STOFF.rinde[3]);
  for (let n = 0; n < 40; n++) punkt(b, Math.round(korn(n, 7) * W), Math.round(88 + korn(n, 9) * 30), n % 3 ? STOFF.wolke[5] : STOFF.gelb[4]);
}

/** Vorn (durchsichtig): Grasbüschel, Blume mit Knospe und Schmetterling. */
function vorn(b: Blatt) {
  for (let n = 0; n < 130; n++) {
    const x = R + korn(n, 1) * B, h = 8 + korn(n, 2) * 18 * (0.5 + Math.abs(x - R - 80) / 120), y = b.hoehe - korn(n, 3) * 6;
    const farbe = STOFF.blatt[1 + Math.floor(korn(n, 4) * 5)];
    linie(b, [x, y], [x + (korn(n, 5) - 0.5) * 9, y - h], farbe);
    linie(b, [x + 1, y], [x + (korn(n, 5) - 0.5) * 9, y - h + 2], farbe);
  }
  const x = R + 58, y = R + 58;
  for (const [gx, gy, r] of [[138, 116, 9], [118, 122, 6]]) {      // zwei Gänseblümchen
    linie(b, [gx, gy], [gx - 2, b.hoehe - 1], STOFF.blatt[3]);
    for (let w = 0; w < 10; w++) kugel(b, gx + Math.cos(w * 0.628) * r * 0.65, gy + Math.sin(w * 0.628) * r * 0.45, r * 0.34, r * 0.28, STOFF.wolke, 0.1);
    kugel(b, gx, gy, r * 0.36, r * 0.3, STOFF.gelb, 0.4);
  }
  for (let j = y; j < b.hoehe; j++) klotz(b, Math.round(x - 2 + 5 * Math.sin((j - y) / 22)), j, 4, 1, STOFF.blatt, 0.6);
  for (const [bx, by, rx, ry] of [[x - 14, y + 40, 16, 7], [x + 19, y + 30, 17, 7]]) {
    kugel(b, bx, by, rx, ry, STOFF.blatt, 0.18);
    linie(b, [bx - rx + 3, by], [bx + rx - 3, by], STOFF.blatt[2]);
  }
  linie(b, [x + 3, y + 46], [x + 28, y + 10], STOFF.blatt[3]);
  kugel(b, x + 28, y + 9, 5, 7, STOFF.rot);
  kugel(b, x + 28, y + 14, 5, 3, STOFF.blatt);
  bluete(b, x, y, 33);
  for (const w of [-90, -30, 30, 90, 150, 210].map(g => g * Math.PI / 180))        // Adern auf den Blütenblättern
    for (const d of [-0.16, 0, 0.16])
      linie(b, [x + Math.cos(w + d) * 14, y + Math.sin(w + d) * 14], [x + Math.cos(w + d * 1.6) * (d ? 24 : 28), y + Math.sin(w + d * 1.6) * (d ? 24 : 28)], STOFF.rot[2], 0.8);
  for (let n = 0; n < 14; n++) punkt(b, Math.round(x - 8 + korn(n, 11) * 16), Math.round(y - 8 + korn(n, 12) * 16), STOFF.gelb[n % 2 ? 0 : 5]);
  // Schmetterling oben links auf der Blüte
  for (const [dx, dy, rx, ry] of [[-6, -3, 6, 6], [6, -5, 6, 5], [-4, 4, 4, 4], [5, 3, 4, 4]]) kugel(b, x - 27 + dx, y - 28 + dy, rx, ry, STOFF.falter);
  klotz(b, x - 28, y - 34, 3, 15, STOFF.rinde, 0.3);
  linie(b, [x - 27, y - 34], [x - 31, y - 40], STOFF.rinde[1]);
  linie(b, [x - 27, y - 34], [x - 23, y - 40], STOFF.rinde[1]);
}

let lagen: [Blatt, Blatt] | null = null;

/**
 * Das Foto: jede Schicht mit ihrem eigenen Lichtfleck (Radius in Bildpunkten) weichgezeichnet.
 * `gedreht` = so liegt es auf Sensor oder Netzhaut (kopfüber und seitenverkehrt).
 */
export function zeichneFoto({ blume, baum: fern, gedreht }: { blume: number; baum: number; gedreht: boolean }): PixelBild {
  if (!lagen) {
    lagen = [blatt(B + 2 * R, H + 2 * R), blatt(B + 2 * R, H + 2 * R)];
    hinten(lagen[0]);
    vorn(lagen[1]);
  }
  const a = weich(lagen[0], fern).farben, v = weich(lagen[1], blume).farben;
  const b = blatt(B, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const i = ((y + R) * (B + 2 * R) + x + R) * 4, d = v[i + 3] / 255;
    const j = (gedreht ? (H - 1 - y) * B + (B - 1 - x) : y * B + x) * 4;
    for (let c = 0; c < 3; c++) b.farben[j + c] = a[i + c] * (1 - d) + v[i + c] * d;
    b.farben[j + 3] = 255;
  }
  return { ...b, ids: new Uint16Array(B * H), teile: [] };
}
