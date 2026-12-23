/**
 * Optische Bank in Pixeln (»Linse und Bild«): Schiene mit cm-Teilung, Kerze, Linse, Schirm und Strahlen,
 * dazu das Bild auf dem Schirm von vorn und der Blick durch die Lupe. Maßstäblich: 4 Punkte = 1 cm,
 * in beiden Richtungen. Alle Lagen in cm: x von der Linse aus (rechts positiv), y über der optischen Achse.
 */
import rampen from "../rampen.json";
import type { PixelBild } from "../typen";
import { lichtfleck, bildweite, type StrahlArt } from "./optik";

export const BANK = { breite: 320, hoehe: 200, pxProCm: 4, achse: 84, rand: 8 };
export const LINSE_CM = 36;              // Platz der Linse auf der Schiene (cm ab dem linken Ende)
export const SCHIENE_CM = 76;
export const KERZE_CM = 6;               // Gegenstandsgröße G
export const OEFFNUNG = 12;              // Öffnung der Linse in cm: so breit fällt Licht hindurch
export const LINSE_HALB = 7.5;           // gezeichnete halbe Linsenhöhe in cm

/** cm (von der Linse aus) → Bildpunkt und zurück; `linse` = Platz der Linse auf der Schiene. */
export const xVon = (cm: number, linse = LINSE_CM) => BANK.rand + (linse + cm) * BANK.pxProCm;
export const cmBei = (x: number, linse = LINSE_CM) => (x - BANK.rand) / BANK.pxProCm - linse;
export const yVon = (cm: number) => BANK.achse - cm * BANK.pxProCm;
export const hochBei = (y: number) => (BANK.achse - y) / BANK.pxProCm;

/** Zeigerlage in Bildpunkten aus dem Rechteck der Zeichenfläche; null ohne Ausdehnung (Tests). */
export function bildPunkt(clientX: number, clientY: number, r: { left: number; top: number; width: number } | undefined) {
  if (!r?.width) return null;
  const s = BANK.breite / r.width;
  return { x: (clientX - r.left) * s, y: (clientY - r.top) * s };
}

// ---------- Farben und Zeichenhelfer ----------

type RGB = readonly [number, number, number];
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const reihe = (...h: string[]) => h.map(rgb);
const MESSING = reihe("#2a1a08", "#6e4a14", "#a87a1e", "#d4a636", "#f0cf6a", "#fff0b0");
const STAHL = reihe("#0e1118", "#2c3342", "#454e62", "#66708a", "#8d97ae", "#c3cbdc");
const HOLZ = reihe("#1c100a", "#3c2416", "#5a3820", "#76502e", "#946a40", "#b48a58");
const PAPIER = reihe("#3a4052", "#8a90a2", "#b4bac8", "#d6dae2", "#eef0f4", "#ffffff");
const GLAS = rampen.hornhaut.map(rgb);
const KERZE_FARBEN: Record<string, RGB> = Object.fromEntries(([
  ["a", "#f07a22"], ["b", "#ffd23f"], ["c", "#fffbe0"], ["k", "#2a1a14"],
  ["1", "#4a0d14"], ["2", "#8a1c24"], ["3", "#b8302f"], ["4", "#d9503f"], ["5", "#ef7a5c"], ["6", "#ffab8a"],
  ["A", "#3a2408"], ["C", "#b0801f"], ["D", "#d8ac38"], ["E", "#f8dc78"],
] as const).map(([z, h]) => [z, rgb(h)]));

export type Farbe = StrahlArt | "licht" | "frei";
const STRAHL: Record<Farbe, RGB> = {
  parallel: rgb("#ffd454"), mittelpunkt: rgb("#8cf08c"), brennpunkt: rgb("#6fd0ff"), licht: rgb("#ffe27a"), frei: rgb("#ffffff"),
};

type Blatt = { breite: number; hoehe: number; farben: Uint8ClampedArray };
const blatt = (breite: number, hoehe: number): Blatt => ({ breite, hoehe, farben: new Uint8ClampedArray(breite * hoehe * 4) });
const fertig = (b: Blatt): PixelBild => ({ ...b, ids: new Uint16Array(b.breite * b.hoehe), teile: [] });

function punkt(b: Blatt, x: number, y: number, [r, g, bl]: RGB, a = 1) {
  if (x < 0 || y < 0 || x >= b.breite || y >= b.hoehe) return;
  const i = (y * b.breite + x) * 4, f = b.farben, unten = f[i + 3] / 255, aus = a + unten * (1 - a);
  if (aus <= 0) return;
  f[i] = (r * a + f[i] * unten * (1 - a)) / aus;
  f[i + 1] = (g * a + f[i + 1] * unten * (1 - a)) / aus;
  f[i + 2] = (bl * a + f[i + 2] * unten * (1 - a)) / aus;
  f[i + 3] = aus * 255;
}
const feld = (b: Blatt, x: number, y: number, w: number, h: number, farbe: RGB, a = 1) => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) punkt(b, x + i, y + j, farbe, a);
};

const MUSTER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Farbstufe mit Raster-Übergang (4 × 4). */
const stufe = (farben: RGB[], wert: number, x: number, y: number) =>
  farben[Math.max(0, Math.min(farben.length - 1, Math.floor(wert + MUSTER[(y & 3) * 4 + (x & 3)] / 16)))];

/** Kasten aus einem Material: dunkler Umriss, Licht von oben links. */
function block(b: Blatt, x: number, y: number, w: number, h: number, farben: RGB[]) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const rand = i === 0 || j === 0 || i === w - 1 || j === h - 1;
    const wert = 3.6 - 2.4 * (i / w) - 0.9 * (j / h) + (j === 1 ? 1.2 : 0);
    punkt(b, x + i, y + j, rand ? farben[0] : stufe(farben, wert, x + i, y + j));
  }
}

/** Bresenham; `strich` = Länge von Strich und Lücke; `bis` = nur so viele Punkte. Gibt die Punktzahl zurück. */
function linie(b: Blatt, x: number, y: number, x1: number, y1: number, farbe: RGB, a = 1, strich = 0, bis = Infinity) {
  x = Math.round(x); y = Math.round(y); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x), dy = -Math.abs(y1 - y), sx = x < x1 ? 1 : -1, sy = y < y1 ? 1 : -1;
  for (let fehler = dx + dy, n = 0; n < bis; n++) {
    if (!strich || Math.floor(n / strich) % 2 === 0) punkt(b, x, y, farbe, a);
    if (x === x1 && y === y1) return n + 1;
    const e = 2 * fehler;
    if (e >= dy) { fehler += dy; x += sx; }
    if (e <= dx) { fehler += dx; y += sy; }
  }
  return bis;
}

// Kleine Schrift für die Teilung und F, F′
const ZEICHEN: Record<string, string> = {
  "0": "111101101101111", "1": "010110010010111", "2": "111001111100111", "3": "111001011001111", "4": "101101111001001",
  "5": "111100111001111", "6": "111100111101111", "7": "111001010010010", "8": "111101111101111", "9": "111101111001111",
  F: "111100110100100", "'": "010100000000000", c: "000000011100011", m: "000000111111101",
};
function schrift(b: Blatt, text: string, mitte: number, y: number, farbe: RGB) {
  let x = Math.round(mitte - (text.length * 4 - 1) / 2);
  for (const z of text) {
    [...ZEICHEN[z]].forEach((p, i) => { if (p === "1") punkt(b, x + (i % 3), y + Math.floor(i / 3), farbe); });
    x += 4;
  }
}

// ---------- Die Kerze: 15 × 24 Punkte, Fußmitte in Spalte 5, Ringgriff rechts ----------

const KERZE = [
  ".....a",
  ".....aa",
  "....aba",
  "...abbba",
  "...abcba",
  "...abcba",
  "....aka",
  ".....k",
  "..111k111",
  "..1655431",
  "..1654431",
  "..1564431",
  "..1554431",
  "..1554431",
  "..1554431",
  "..1454431",
  "..1454321",
  "..1443321",
  "..1332221",
  "AAAAAAAAAAAAA",
  "AEEDDDCCCCAEEA",
  ".ACCCCCCCAAD.DA",
  "..AAAAAAA..ADDA",
  "..AAAAAAA...AA",
];
const KERZE_FUSS = 5;

/** Kerze mit der Fußmitte bei (x, y), `mass`-mal so groß; negativ = um 180° gedreht (reelles Bild). */
function kerze(b: Blatt, x: number, y: number, mass: number, a = 1) {
  const m = Math.abs(mass), d = Math.sign(mass), h = KERZE.length;
  if (!(m > 0) || !isFinite(m)) return;
  const w = 15, links = d > 0 ? x - KERZE_FUSS * m : x - (w - KERZE_FUSS) * m, oben = d > 0 ? y - h * m : y;
  const n = m < 1 ? 4 : 1;       // verkleinert: mehrere Proben je Punkt, sonst verschwinden Docht und Flamme
  for (let py = Math.max(0, Math.floor(oben)); py < Math.min(b.hoehe, oben + h * m); py++)
    for (let px = Math.max(0, Math.floor(links)); px < Math.min(b.breite, links + w * m); px++) {
      let r = 0, g = 0, bl = 0, treffer = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const u = Math.floor(KERZE_FUSS + (px + (i + 0.5) / n - x) / mass), v = Math.floor(h + (py + (j + 0.5) / n - y) / mass);
        const farbe = KERZE_FARBEN[KERZE[v]?.[u]];
        if (farbe) { r += farbe[0]; g += farbe[1]; bl += farbe[2]; treffer++; }
      }
      if (treffer) punkt(b, px, py, [r / treffer, g / treffer, bl / treffer], a * treffer / (n * n));
    }
}

// ---------- Die Bank ----------

export type Weg = [number, number][];                  // Punkte in cm (x von der Linse, y über der Achse)
export type BankStrahl = { punkte: Weg; farbe: Farbe; gestrichelt?: boolean; anteil?: number };
export type BankOpt = {
  f: number;                       // Brennweite in cm; negativ = Zerstreuungslinse
  form?: number;                   // Brennweite, nach der die Linse gezeichnet wird (Messaufgabe: immer gleich)
  linse?: number;                  // Platz der Linse auf der Schiene
  g?: number;                      // Kerze im Abstand g; ohne: keine Kerze (paralleles Licht von links)
  schirm?: number;                 // Schirm im Abstand hinter der Linse
  brennpunkte?: boolean;
  ebene?: boolean;                 // Linsenebene verlängert zeichnen (zum Konstruieren)
  bild?: { b: number; virtuell: boolean };
  strahlen?: BankStrahl[];
  kreuz?: [number, number];
};

const SCHIENE_Y = 168;

function hintergrund(b: Blatt) {
  const wand = reihe("#111626", "#171d30", "#1d2439", "#232c44", "#29334e"), tisch = reihe("#140e0c", "#221813", "#2e2019", "#3a2a1f");
  for (let y = 0; y < b.hoehe; y++) for (let x = 0; x < b.breite; x++) {
    const licht = 4.6 - Math.hypot((x - 90) / 2.2, y - 20) / 38;
    punkt(b, x, y, y < SCHIENE_Y + 4 ? stufe(wand, licht, x, y) : stufe(tisch, 3.4 - (y - SCHIENE_Y) / 14 - Math.abs(x - 140) / 200, x, y));
  }
}

function schiene(b: Blatt, linse: number) {
  block(b, 2, SCHIENE_Y, BANK.breite - 4, 9, MESSING);
  for (const x of [10, BANK.breite - 26]) block(b, x, SCHIENE_Y + 9, 16, 4, STAHL);
  // Teilung: von der Linse aus nach beiden Seiten gemessen
  for (let cm = -Math.floor(linse); cm <= SCHIENE_CM - linse; cm++) {
    const x = Math.round(xVon(cm, linse)), lang = cm % 5 === 0;
    feld(b, x, SCHIENE_Y + 1, 1, lang ? 4 : 2, MESSING[0]);
    if (cm % 10 === 0) schrift(b, String(Math.abs(cm)), x, SCHIENE_Y + 16, PAPIER[2]);
  }
  schrift(b, "cm", BANK.breite - 8, SCHIENE_Y + 24, PAPIER[1]);
}

/** Säule mit Reiter auf der Schiene. */
function staender(b: Blatt, x: number, oben: number) {
  block(b, x - 2, oben, 5, SCHIENE_Y - oben - 3, STAHL);
  block(b, x - 7, SCHIENE_Y - 5, 15, 7, STAHL);
  feld(b, x - 1, SCHIENE_Y - 3, 3, 3, MESSING[3]);
  punkt(b, x - 1, SCHIENE_Y - 3, MESSING[5]);
}

/** Linse im Schnitt: Sammellinse in der Mitte dick, Zerstreuungslinse am Rand dick. */
function linse(b: Blatt, x: number, f: number) {
  const halb = LINSE_HALB * BANK.pxProCm, k = Math.min(9, 48 / Math.abs(f));
  const w = (dy: number) => Math.round(f > 0 ? 1 + k * (1 - (dy / halb) ** 2) : 1.4 + k * (dy / halb) ** 2);
  staender(b, x, BANK.achse + halb + 3);
  for (let dy = -halb; dy <= halb; dy++) {
    const y = BANK.achse + dy, hier = w(dy), ende = Math.abs(dy) === halb;
    const nachbar = ende ? 0 : Math.min(w(dy - 1), w(dy + 1));
    for (let i = -hier; i <= hier; i++) {
      const kontur = Math.abs(i) === hier || Math.abs(i) > nachbar;
      const glanz = dy < -halb / 5 && i === -hier + 2 && hier > 3;
      const tief = 2.8 - 1.6 * (i / (hier + 1)) - dy / halb;
      punkt(b, x + i, y, kontur ? GLAS[i < 0 ? 4 : 1] : glanz ? GLAS[5] : stufe(GLAS, tief, x + i, y), kontur || glanz ? 1 : 0.6);
      if (Math.abs(i) === hier) punkt(b, x + i + Math.sign(i), y, GLAS[0], 0.75);
    }
  }
  const breit = Math.max(w(0), w(halb)) * 2 + 3;
  for (const y of [BANK.achse - halb - 4, BANK.achse + halb]) block(b, x - Math.floor(breit / 2), y, breit, 5, MESSING);
}

function schirm(b: Blatt, x: number) {
  staender(b, x + 2, 134);
  const oben = 22, unten = 146;
  for (let y = oben; y <= unten; y++) for (let i = 0; i <= 5; i++) {
    const rand = y === oben || y === unten || i === 0 || i === 5;
    // die dem Licht zugewandte Kante ist hell
    punkt(b, x + i, y, rand ? PAPIER[0] : stufe(PAPIER, 5.2 - i * 0.8 - (y - oben) / 90, x + i, y));
  }
}

function kerzenStand(b: Blatt, x: number) {
  staender(b, x, BANK.achse + 4);
  block(b, x - 8, BANK.achse, 17, 5, HOLZ);
}

/** Ein Strahl mit zartem Schein; `anteil` zeichnet nur den Anfang des Weges. */
function strahl(b: Blatt, s: BankStrahl, linseCm: number) {
  const p = s.punkte.map(([x, y]) => [xVon(x, linseCm), yVon(y)] as const), farbe = STRAHL[s.farbe];
  const laengen = p.slice(1).map((q, i) => Math.max(Math.abs(q[0] - p[i][0]), Math.abs(q[1] - p[i][1])) + 1);
  let rest = (s.anteil ?? 1) * laengen.reduce((a, c) => a + c, 0);
  for (let i = 1; i < p.length && rest > 0; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], steil = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    const strich = s.gestrichelt ? 3 : 0;
    if (!strich) linie(b, x0 + (steil ? 1 : 0), y0 + (steil ? 0 : 1), x1 + (steil ? 1 : 0), y1 + (steil ? 0 : 1), farbe, 0.28, 0, rest);
    linie(b, x0, y0, x1, y1, farbe, s.gestrichelt ? 0.85 : 1, strich, rest);
    rest -= laengen[i - 1];
  }
}

export function zeichneBank(o: BankOpt): PixelBild {
  const b = blatt(BANK.breite, BANK.hoehe), l = o.linse ?? LINSE_CM, x = Math.round(xVon(0, l));
  hintergrund(b);
  linie(b, 2, BANK.achse, BANK.breite - 3, BANK.achse, PAPIER[1], 0.7, 4);       // optische Achse
  schiene(b, l);
  if (o.ebene) linie(b, x, 4, x, SCHIENE_Y - 8, GLAS[3], 0.7, 3);
  const kx = o.g === undefined ? null : Math.round(xVon(-o.g, l));
  if (kx !== null) kerzenStand(b, kx);
  if (o.schirm !== undefined) schirm(b, Math.round(xVon(o.schirm, l)));
  linse(b, x, o.form ?? o.f);
  if (kx !== null) kerze(b, kx, BANK.achse, 1);
  if (o.brennpunkte) for (const [cm, name] of [[-Math.abs(o.f), "F"], [Math.abs(o.f), "F'"]] as const) {
    const fx = Math.round(xVon(cm, l));
    feld(b, fx - 1, BANK.achse - 1, 3, 3, PAPIER[5]);
    feld(b, fx, BANK.achse - 3, 1, 7, PAPIER[5]);
    schrift(b, name, fx + (name.length > 1 ? 1 : 0), BANK.achse + 6, PAPIER[5]);
  }
  if (o.bild && o.g !== undefined && isFinite(o.bild.b)) {
    const bx = xVon(o.bild.b, l), mass = -o.bild.b / o.g;          // b > 0: kopfüber, b < 0: aufrecht
    kerze(b, bx, BANK.achse, mass, o.bild.virtuell ? 0.55 : 0.92);
  }
  for (const s of o.strahlen ?? []) strahl(b, s, l);
  if (o.kreuz) {
    const cx = Math.round(xVon(o.kreuz[0], l)), cy = Math.round(yVon(o.kreuz[1]));
    for (let i = 2; i <= 5; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) punkt(b, cx + dx * i, cy + dy * i, PAPIER[5]);
    punkt(b, cx, cy, STRAHL.parallel);
  }
  return fertig(b);
}

// ---------- Schirm von vorn, Blick durch die Lupe ----------

export const VORN = 96;            // 96 Punkte = 24 cm Schirm

/** Weichzeichnen mit einer Scheibe (Zerstreuungskreis), Farben mit Deckkraft gewichtet; Zeilensummen halten es schnell. */
function weich(b: Blatt, radius: number): Blatt {
  if (radius < 0.75) return b;
  const { breite: w, hoehe: h } = b, r = Math.min(radius, w), s = new Float64Array((w + 1) * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, a = b.farben[i + 3], v = (y * (w + 1) + x) * 4;
    for (let c = 0; c < 4; c++) s[v + 4 + c] = s[v + c] + (c < 3 ? b.farben[i + c] * a : a);
  }
  const halb: number[] = [];
  for (let dy = -Math.floor(r); dy <= r; dy++) halb.push(Math.round(Math.sqrt(r * r - dy * dy)));
  const flaeche = halb.reduce((n, k) => n + 2 * k + 1, 0), aus = blatt(w, h), sum = [0, 0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    sum.fill(0);
    halb.forEach((k, n) => {
      const v = y + n - Math.floor(r);
      if (v < 0 || v >= h) return;
      const links = (v * (w + 1) + Math.max(0, x - k)) * 4, rechts = (v * (w + 1) + Math.min(w, x + k + 1)) * 4;
      for (let c = 0; c < 4; c++) sum[c] += s[rechts + c] - s[links + c];
    });
    const [rot, gruen, blau, a] = sum;
    if (a > 0) aus.farben.set([rot / a, gruen / a, blau / a, a / flaeche], (y * w + x) * 4);
  }
  return aus;
}

function legeAuf(grund: Blatt, oben: Blatt, hell = 1) {
  for (let i = 0; i < grund.breite * grund.hoehe; i++) {
    const a = oben.farben[i * 4 + 3];
    if (a) punkt(grund, i % grund.breite, Math.floor(i / grund.breite), [oben.farben[i * 4], oben.farben[i * 4 + 1], oben.farben[i * 4 + 2]], a / 255 * hell);
  }
}

/** Der Schirm von der Linse aus gesehen: Bild der Kerze (um 180° gedreht), so unscharf wie der Lichtfleck groß ist. */
export function schirmBild({ g, f, schirm }: { g: number; f: number; schirm: number }): PixelBild {
  const b = blatt(VORN, VORN), papier = reihe("#252a3b", "#2e3447", "#383e52", "#43495e", "#4f556a");
  for (let y = 0; y < VORN; y++) for (let x = 0; x < VORN; x++) {
    const rand = x < 2 || y < 2 || x >= VORN - 2 || y >= VORN - 2;
    punkt(b, x, y, rand ? PAPIER[1] : stufe(papier, 4.4 - Math.hypot(x - 36, y - 32) / 22, x, y));
  }
  const mass = schirm / g, bild = blatt(VORN, VORN);
  kerze(bild, VORN / 2, VORN / 2, -mass);
  const radius = lichtfleck(OEFFNUNG, bildweite(g, f), schirm) * BANK.pxProCm / 2;
  // Verteiltes Licht ist dunkler, aber nur sanft: Die Helligkeit ist nicht maßstäblich. Solange der Lichtfleck
  // auf den Schirm passt, bleibt die hellste Stelle bei mindestens gut der Hälfte des scharfen Bildes.
  const k = weich(bild, radius);
  const hellste = k.farben.reduce((m, a, i) => (i % 4 === 3 && a > m ? a : m), 0);
  const ziel = 255 * (2 * radius <= VORN ? Math.max(0.78, 1 - radius / 90) : 0.45);
  // Die Mischung aus Wachs, Flamme und Docht wäre braun: aufhellen, damit der Fleck rotgelb bleibt.
  if (radius >= 0.75 && hellste) for (let i = 0; i < k.farben.length; i += 4) {
    k.farben[i] *= 1.9; k.farben[i + 1] *= 1.6; k.farben[i + 3] *= ziel / hellste;
  }
  legeAuf(b, k, Math.min(1, Math.max(0.75, 1.6 / (0.6 + mass))));
  return fertig(b);
}

/** Der helle Fleck paralleler Strahlen auf dem weißen Schirm von vorn; je kleiner, desto heller. */
export function fleckBild(durchmesser: number): PixelBild {
  const b = blatt(VORN, VORN), mitte = VORN / 2, r = Math.max(2.5, durchmesser * BANK.pxProCm / 2);
  const papier = reihe("#5a6178", "#666d84", "#737a90", "#80879c", "#8d94a8");
  const glut = reihe("#c8861c", "#eaac2c", "#ffd454", "#ffe98a", "#fffbe0");
  const kraft = Math.max(0.45, Math.min(1, 6 / (durchmesser + 5)));
  for (let y = 0; y < VORN; y++) for (let x = 0; x < VORN; x++) {
    const rand = x < 2 || y < 2 || x >= VORN - 2 || y >= VORN - 2, d = Math.hypot(x - mitte + 0.5, y - mitte + 0.5);
    punkt(b, x, y, rand ? PAPIER[1] : stufe(papier, 4.4 - Math.hypot(x - 36, y - 32) / 22, x, y));
    if (rand) continue;
    if (d <= r) punkt(b, x, y, stufe(glut, 4.2 * kraft + 0.8 - 1.6 * (d / r) ** 2, x, y), 0.55 + 0.45 * kraft);
    else if (d < r + 7) punkt(b, x, y, glut[2], 0.45 * kraft * (1 - (d - r) / 7));
  }
  return fertig(b);
}

/** Blick durch die Lupe (g < f): aufrechtes, vergrößertes Bild im Glas mit Messingfassung. */
export function lupenBild({ g, f }: { g: number; f: number }): PixelBild {
  const b = blatt(VORN, VORN), mitte = VORN / 2, r = 44, raum = reihe("#1d2439", "#29334e", "#35415f", "#46557a");
  const innen = blatt(VORN, VORN), mass = f / (f - g);
  for (let y = 0; y < VORN; y++) for (let x = 0; x < VORN; x++) punkt(innen, x, y, stufe(raum, 3.6 - Math.hypot(x - 36, y - 30) / 22, x, y));
  kerze(innen, mitte, mitte + 12 * Math.min(mass, 3.5), mass);
  for (let y = 0; y < VORN; y++) for (let x = 0; x < VORN; x++) {
    const d = Math.hypot(x - mitte + 0.5, y - mitte + 0.5), dunkel = x + y < VORN;
    const i = (y * VORN + x) * 4;
    if (d <= r) punkt(b, x, y, [innen.farben[i], innen.farben[i + 1], innen.farben[i + 2]]);
    else punkt(b, x, y, d <= r + 3 ? stufe(MESSING, dunkel ? 4 : 2, x, y) : d <= r + 4 ? MESSING[0] : STAHL[0]);
    if (d > r - 5 && d < r - 2 && x + y < VORN - d) punkt(b, x, y, PAPIER[5], 0.6);
  }
  return fertig(b);
}
