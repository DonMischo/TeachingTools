/**
 * Pixelbilder zum Experiment »Nah und fern«: die Bühne »Kerze – Lichtweg – Auge«, das Bild auf der
 * Netzhaut und das, was man sieht. Der Lichtweg ist eine Zeichnung: Abstände sind nicht maßstäblich,
 * wo das Bild scharf wird, rechnet aber optik.ts.
 */
import rampen from "../rampen.json";
import type { PixelBild } from "../typen";
import { AKK_MAX, D0, bildhoehe, bildweite, lage, netzhautWeite } from "./optik";
import { masse, zeichneAugapfel, type AugeForm, type Kasten } from "./schnitt";

export const KASTEN: Kasten = { breite: 320, hoehe: 160, pxProMm: 4.6, mitteX: 236, mitteY: 80 };
const BILD_MAX = 2.6;            // mm: größte halbe Bildhöhe; ab etwa 3,2 mm unter der Achse läge der blinde Fleck
const AUGE_RADIUS = 50;          // Krümmung der Netzhaut in Bildpunkten
const NAH = 0.08, FERN = 10;     // Abstände an den Enden der Kerzenbahn

// ---------- Die Kerze: 26 × 46 Punkte, mit Ringgriff rechts, oben/unten und links/rechts verschieden ----------

const SPRITE = [
  ".........a",
  ".........aa",
  "........aba",
  "........abba",
  ".......abcba",
  "......abccba",
  "......abcdcba",
  ".....abcddcba",
  ".....abcdedcba",
  ".....abcdeedca",
  ".....abcdeedcb",
  "......abceecba",
  "......abbcccba",
  ".......abkkba",
  ".........k",
  ".....11111k11111",
  "....1566554443321",
  "....1556544443321",
  "....1565544433321",
  "....1564544433321",
  "....1564464433321",
  "....1554456433321",
  "....1554456433321",
  "....1564444433321",
  "....1554444433221",
  "....1554444433221",
  "....1554444433221",
  "....1554444433221",
  "....1554444333221",
  "....1554444333221",
  "....1554444333221",
  "....1454444333221",
  "....1454443333221",
  "....1454443332221",
  "....1444433332221",
  "....1443333322221",
  "....1333222222211",
  "..AAAAAAAAAAAAAAAAA",
  ".AEEEEEDDDDDDCCCCCBA.EEE",
  "...ABCCCCCCCBBBBA...EDDDC",
  "........ACDCBA.....ED...DC",
  ".......ACDCCBA.....ED...DC",
  "......AEDDCCCBA....DD...CC",
  ".....AEEDDDCCCBA....DCCCC",
  ".....AAAAAAAAAAA.....CCC",
];
export const KERZE_BREITE = 26, KERZE_HOEHE = SPRITE.length;
const ACHSE = 9;                 // Spalte der Flammenspitze

type RGB = readonly [number, number, number];
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const liste = (zeichen: string, farben: string[]) => Object.fromEntries([...zeichen].map((z, i) => [z, rgb(farben[i])]));
const PALETTE: Record<string, RGB> = {
  ...liste("abcde", ["#b8401c", "#f07a22", "#ffd23f", "#ffe98a", "#fffbe0"]),
  ...liste("k", ["#2a1a14"]),
  ...liste("123456", ["#4a0d14", "#8a1c24", "#b8302f", "#d9503f", "#ef7a5c", "#ffab8a"]),
  ...liste("ABCDE", ["#3a2408", "#7a5314", "#b0801f", "#d8ac38", "#f8dc78"]),
};

// ---------- Zeichenhelfer ----------

export type Blatt = { breite: number; hoehe: number; farben: Uint8ClampedArray };
export const blatt = (breite: number, hoehe: number): Blatt => ({ breite, hoehe, farben: new Uint8ClampedArray(breite * hoehe * 4) });

export function punkt(b: Blatt, x: number, y: number, [r, g, bl]: RGB, a = 1) {
  if (x < 0 || y < 0 || x >= b.breite || y >= b.hoehe) return;
  const i = (y * b.breite + x) * 4, f = b.farben, unten = f[i + 3] / 255, aus = a + unten * (1 - a);
  if (aus <= 0) return;
  [r, g, bl].forEach((c, k) => { f[i + k] = (c * a + f[i + k] * unten * (1 - a)) / aus; });
  f[i + 3] = aus * 255;
}

export type Punkt = [number, number];

/** Bresenham; `strich` = Länge von Strich und Lücke (0 = durchgezogen). */
export function linie(b: Blatt, von: Punkt, bis: Punkt, farbe: RGB, a = 1, strich = 0) {
  let x = Math.round(von[0]), y = Math.round(von[1]);
  const x1 = Math.round(bis[0]), y1 = Math.round(bis[1]);
  const dx = Math.abs(x1 - x), dy = -Math.abs(y1 - y), sx = x < x1 ? 1 : -1, sy = y < y1 ? 1 : -1;
  for (let fehler = dx + dy, n = 0; ; n++) {
    if (!strich || Math.floor(n / strich) % 2 === 0) punkt(b, x, y, farbe, a);
    if (x === x1 && y === y1) return;
    const e = 2 * fehler;
    if (e >= dy) { fehler += dy; x += sx; }
    if (e <= dx) { fehler += dx; y += sy; }
  }
}

/** Kerze mit der Flammenspitze bei (x, oben), `hoehe` Punkte groß; `gedreht` = um 180° (Netzhaut). */
function kerze(b: Blatt, x: number, oben: number, hoehe: number, gedreht = false) {
  const s = hoehe / KERZE_HOEHE, breite = Math.round(KERZE_BREITE * s), achse = Math.round(ACHSE * s);
  for (let j = 0; j < hoehe; j++) for (let i = 0; i < breite; i++) {
    const farbe = PALETTE[SPRITE[Math.min(KERZE_HOEHE - 1, Math.floor((j + 0.5) / s))][Math.floor((i + 0.5) / s)]];
    if (!farbe) continue;
    punkt(b, gedreht ? x + achse - i : x - achse + i, gedreht ? oben + hoehe - 1 - j : oben + j, farbe);
  }
}

// ---------- Lage der Kerze und Lichtweg ----------

const anteil = (abstandM: number) => Math.min(1, Math.max(0, Math.log(abstandM / NAH) / Math.log(FERN / NAH)));

/** Wo die Kerze steht; je weiter weg, desto etwas kleiner. */
export function kerzenPlatz(abstandM: number) {
  const fern = !isFinite(abstandM), t = fern ? 1 : anteil(abstandM);
  const hoehe = fern ? 32 : Math.round(KERZE_HOEHE * (1 - 0.25 * t));
  return { x: fern ? 14 : Math.round(106 - 76 * t), oben: KASTEN.mitteY - Math.round(hoehe / 2), hoehe };
}

/** Umkehrung zum Ziehen: Punkt im Bild → Abstand in m (Infinity = sehr weit weg). */
export const abstandBeiX = (x: number) => (x < 22 ? Infinity : NAH * (FERN / NAH) ** Math.min(1, Math.max(0, (106 - x) / 76)));

export type SzeneOpt = { abstandM: number; brechkraft: number; brille: number; form: AugeForm };
export type Strahl = { von: "spitze" | "fuss"; punkte: Punkt[]; gestrichelt: Punkt[] };

/** Je drei Strahlen von Flammenspitze und Kerzenfuß (oberer Pupillenrand, Mitte, unterer). */
export function strahlengang({ abstandM, brechkraft, brille, form }: SzeneOpt) {
  const m = masse(form), px = (mm: number) => KASTEN.mitteX + mm * KASTEN.pxProMm, mitte = KASTEN.mitteY;
  const netzhaut = px(m.netzhautX);
  const hinten = (y: number) => netzhaut - (AUGE_RADIUS - Math.sqrt(AUGE_RADIUS ** 2 - Math.min(40, Math.abs(y - mitte)) ** 2));
  const dv = lage(abstandM, brechkraft, brille, form.laenge) === "scharf"
    ? 0 : (bildweite(abstandM, brechkraft, brille) - netzhautWeite(form.laenge)) * KASTEN.pxProMm;
  const linse = px(m.linseX), knoten = linse + 10, hornhaut = px(m.hornhautX) + 2, glas = px(m.hornhautX) - 14;
  const r = form.pupille / 2 * KASTEN.pxProMm;
  const platz = kerzenPlatz(abstandM);
  const strahlen: Strahl[] = [];
  const scharf = {} as Record<Strahl["von"], Punkt>;
  for (const von of ["spitze", "fuss"] as const) {
    const p: Punkt = [platz.x, von === "spitze" ? platz.oben : platz.oben + platz.hoehe - 1];
    // Der Mittelstrahl geht gerade durch den Knotenpunkt und legt den scharfen Punkt fest. Bei nahen
    // Dingen rückt der Punkt nach hinten, damit das gezeichnete Bild nicht auf den Sehnerv fällt.
    const hoch = Math.abs(mitte - p[1]), max = BILD_MAX * KASTEN.pxProMm - 0.1;
    const n = Math.max(knoten, (hoch * netzhaut + max * p[0]) / (hoch + max));
    const gerade = (x: number) => mitte + (mitte - p[1]) * (x - n) / (n - p[0]);
    let fx = netzhaut;
    for (let i = 0; i < 4; i++) fx = Math.min(318, Math.max(knoten + 12, hinten(gerade(fx)) + dv));
    const f: Punkt = [fx, gerade(fx)];
    scharf[von] = f;
    for (const o of [-1, 0, 1]) {
      const l: Punkt = [linse, o ? mitte + o * r * 0.8 : gerade(linse)];
      const h: Punkt = [hornhaut, o ? mitte + o * r * 1.05 : gerade(hornhaut)];
      const punkte: Punkt[] = [p];
      if (brille) {
        const y = p[1] + (h[1] - p[1]) * (glas - p[0]) / (h[0] - p[0]);
        punkte.push([glas, y + o * brille * 0.5]);   // Plus: weiter außen, dann steiler zusammen
      }
      punkte.push(h, l);
      const auf = (x: number) => l[1] + (f[1] - l[1]) * (x - l[0]) / (f[0] - l[0]);
      let ende = netzhaut;
      for (let i = 0; i < 4; i++) ende = Math.min(318, hinten(auf(ende)));
      const treffer: Punkt = [ende, auf(ende)];
      if (f[0] < ende - 0.5) punkte.push(f);
      punkte.push(treffer);
      strahlen.push({ von, punkte, gestrichelt: f[0] > ende + 0.5 ? [treffer, f] : [] });
    }
  }
  return { strahlen, scharf, kerze: platz, netzhaut: hinten, glas };
}

// ---------- Die Bühne ----------

const BODEN = 150;
const STRAHL_FARBE = { spitze: rgb("#ffd454"), fuss: rgb("#7fd4ff") };

/** Brillenglas im Schnitt: Sammellinse gewölbt (Mitte dick), Zerstreuungslinse hohl (Rand dick). Dicke übertrieben. */
export function brillenglas(b: Blatt, x: number, dpt: number) {
  const halb = 23, glas = rampen.hornhaut.map(rgb), d = Math.abs(dpt);
  const [innen, rand] = dpt > 0 ? [2 + d * 1.1, 0] : [1, 2.5 + d];
  const w = (dy: number) => Math.round(innen + (rand - innen) * (dy / halb) ** 2);
  for (let dy = -halb; dy <= halb; dy++) {
    const y = KASTEN.mitteY + dy, hier = w(dy), ende = Math.abs(dy) === halb;
    const nachbar = ende ? 0 : Math.min(w(dy - 1), w(dy + 1));
    for (let i = -hier; i <= hier; i++) {
      const kontur = ende || Math.abs(i) === hier || Math.abs(i) > nachbar;
      const glanz = dy < -4 && i === -hier + 2 && hier > 2;
      punkt(b, x + i, y, kontur ? glas[i < 0 ? 4 : 1] : glanz ? glas[5] : glas[i < 0 ? 3 : 2], kontur || glanz ? 1 : 0.75);
    }
  }
}

const LUPE = { x: 155, y: 126, r: 22, mal: 4 };

/** Lupe auf die Netzhaut: vergrößert die Stelle, an der das Licht der Flammenspitze ankommt. */
function lupe(b: Blatt, weg: ReturnType<typeof strahlengang>) {
  const f = weg.scharf.spitze, netz = weg.netzhaut(f[1]);
  // Ausschnitt ein Stück zum scharfen Punkt hin, die Netzhaut bleibt immer im Glas
  const qx = netz + Math.max(-4, Math.min(4, (f[0] - netz) / 2)), qy = f[1];
  const gross = blatt(2 * LUPE.r + 1, 2 * LUPE.r + 1);
  const hin = ([x, y]: Punkt): Punkt => [LUPE.r + (x - qx) * LUPE.mal, LUPE.r + (y - qy) * LUPE.mal];
  const glaskoerper = rampen.glaskoerper.map(rgb), haut = rampen.netzhaut.map(rgb), ader = rampen.aderhaut.map(rgb), leder = rampen.lederhaut.map(rgb);
  for (let y = 0; y < gross.hoehe; y++) for (let x = 0; x < gross.breite; x++) {
    const tief = (x - LUPE.r) / LUPE.mal + qx - weg.netzhaut(qy + (y - LUPE.r) / LUPE.mal);   // hinter der Netzhaut > 0
    punkt(gross, x, y, tief < 0 ? glaskoerper[4] : tief < 0.5 ? haut[0] : tief < 1.6 ? haut[3] : tief < 2.1 ? haut[1] : tief < 3.6 ? ader[2] : leder[3]);
  }
  for (const s of weg.strahlen.filter(s => s.von === "spitze")) {
    const farbe = rgb("#a8620a");       // dunkler als draußen, sonst verschwindet Gelb auf Hell
    for (let i = 1; i < s.punkte.length; i++) linie(gross, hin(s.punkte[i - 1]), hin(s.punkte[i]), farbe);
    if (s.gestrichelt.length) linie(gross, hin(s.gestrichelt[0]), hin(s.gestrichelt[1]), farbe, 1, 3);
  }
  const [sx, sy] = hin(f).map(Math.round);
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
    punkt(gross, sx + dx, sy + dy, Math.max(Math.abs(dx), Math.abs(dy)) < 2 ? [255, 255, 255] : [70, 30, 10]);

  // Liegt der scharfe Punkt weit außerhalb, zeigt ein Pfeil am Rand dorthin.
  if (Math.hypot(sx - LUPE.r, sy - LUPE.r) > LUPE.r - 3) {
    const seite = sx < LUPE.r ? -1 : 1;
    for (let i = 0; i < 6; i++) for (let dy = -i; dy <= i; dy++)
      punkt(gross, LUPE.r + seite * (LUPE.r - 3 - i), LUPE.r + dy, i === 5 || Math.abs(dy) === i ? [70, 30, 10] : [255, 255, 255]);
  }

  // Punktlinie zum Augenhintergrund
  const weit = Math.hypot(netz - LUPE.x, qy - LUPE.y);
  linie(b, [LUPE.x + (netz - LUPE.x) * (LUPE.r + 2) / weit, LUPE.y + (qy - LUPE.y) * (LUPE.r + 2) / weit], [netz, qy], rgb("#cfd6e6"), 0.9, 2);
  // Glas, Fassung mit Glanz oben links, Griff unten links
  const fassung = rampen.knochen.map(rgb);
  for (let i = 0; i < 9; i++) for (let k = -1; k <= 1; k++) punkt(b, LUPE.x - 15 - i + k, LUPE.y + 15 + i + k, fassung[k < 0 ? 3 : k ? 0 : 2]);
  for (let dy = -LUPE.r - 3; dy <= LUPE.r + 3; dy++) for (let dx = -LUPE.r - 3; dx <= LUPE.r + 3; dx++) {
    const d = Math.hypot(dx, dy), x = LUPE.x + dx, y = LUPE.y + dy;
    if (d <= LUPE.r) {
      const i = ((dy + LUPE.r) * gross.breite + dx + LUPE.r) * 4, g = gross.farben;
      punkt(b, x, y, [g[i], g[i + 1], g[i + 2]]);
      if (d > LUPE.r - 4 && d < LUPE.r - 2 && dx + dy < -d) punkt(b, x, y, [255, 255, 255], 0.8);
    } else if (d <= LUPE.r + 2.5) punkt(b, x, y, d > LUPE.r + 1.5 ? fassung[0] : fassung[dx + dy < 0 ? 4 : 2]);
  }
}

export function zeichneSzene(o: SzeneOpt): PixelBild {
  const { breite, hoehe, mitteY } = KASTEN;
  const b = blatt(breite, hoehe);
  const grund = rgb("#1b2233"), hell = rgb("#3a4766");
  for (let y = 0; y < hoehe; y++) for (let x = 0; x < breite; x++) punkt(b, x, y, grund);
  linie(b, [4, BODEN], [breite - 5, BODEN], hell, 1, 2);
  linie(b, [4, mitteY], [breite - 5, mitteY], hell, 0.7, 4);   // Blickachse
  const weg = strahlengang(o);
  // Ständer unter der Kerze
  const fuss = weg.kerze.oben + weg.kerze.hoehe;
  for (let y = fuss; y < BODEN; y++) for (let i = -1; i <= 1; i++) punkt(b, weg.kerze.x + i, y, rgb(["#2e2420", "#6b5040", "#8d6c52"][i + 1]));
  linie(b, [weg.kerze.x - 7, BODEN - 1], [weg.kerze.x + 7, BODEN - 1], rgb("#6b5040"));
  kerze(b, weg.kerze.x, weg.kerze.oben, weg.kerze.hoehe);

  const auge = zeichneAugapfel(o.form, KASTEN);
  for (let i = 0; i < breite * hoehe; i++)
    if (auge.farben[i * 4 + 3]) punkt(b, i % breite, Math.floor(i / breite), [auge.farben[i * 4], auge.farben[i * 4 + 1], auge.farben[i * 4 + 2]], auge.farben[i * 4 + 3] / 255);
  if (o.brille) brillenglas(b, Math.round(weg.glas), o.brille);

  for (const s of weg.strahlen) {
    const farbe = STRAHL_FARBE[s.von];
    for (let i = 1; i < s.punkte.length; i++) linie(b, s.punkte[i - 1], s.punkte[i], farbe, 0.85);
    if (s.gestrichelt.length) linie(b, s.gestrichelt[0], s.gestrichelt[1], farbe, 0.8, 2);
  }
  kerze(b, weg.kerze.x, weg.kerze.oben, weg.kerze.hoehe);   // noch einmal: die Strahlen beginnen hinter ihr
  lupe(b, weg);
  // Treffpunkte als kleine Sterne
  for (const von of ["spitze", "fuss"] as const) {
    const [x, y] = weg.scharf[von].map(Math.round);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) punkt(b, x + dx, y + dy, dx || dy ? STRAHL_FARBE[von] : [255, 255, 255]);
  }
  return { ...b, ids: auge.ids, teile: auge.teile };
}

/** Form des Auges zu einer Brechkraft: Mehr Brechkraft heißt rundere Linse. */
export const formZu = (form: AugeForm, brechkraft: number): AugeForm =>
  ({ ...form, akkommodation: Math.min(1, Math.max(0, (brechkraft - D0) / AKK_MAX)) });

// ---------- Netzhautbild und Gesehenes ----------

const SEITE = 64;
export type BildOpt = { abstandM: number; unschaerfeMm: number };

/** Höhe der Kerze im Netzhautbild: wächst mit dem echten Bild (bildhoehe), aber gestaucht. */
function bildPunkte(abstandM: number) {
  const q = bildhoehe(0.1, abstandM) / bildhoehe(0.1, 0.5);
  return Math.round(Math.min(56, Math.max(22, 22 * Math.sqrt(q))));
}

/** Weichzeichnen mit einer Scheibe (Zerstreuungskreis), Farben mit Deckkraft gewichtet. */
export function weich(b: Blatt, radius: number): Blatt {
  if (radius < 1) return b;
  const aus = blatt(b.breite, b.hoehe), kreis: Punkt[] = [];
  for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++)
    if (x * x + y * y <= radius * radius + radius * 0.5) kreis.push([x, y]);
  for (let y = 0; y < b.hoehe; y++) for (let x = 0; x < b.breite; x++) {
    let r = 0, g = 0, bl = 0, a = 0;
    for (const [dx, dy] of kreis) {
      const u = x + dx, v = y + dy;
      if (u < 0 || v < 0 || u >= b.breite || v >= b.hoehe) continue;
      const i = (v * b.breite + u) * 4, d = b.farben[i + 3];
      r += b.farben[i] * d; g += b.farben[i + 1] * d; bl += b.farben[i + 2] * d; a += d;
    }
    if (a) aus.farben.set([r / a, g / a, bl / a, a / kreis.length], (y * b.breite + x) * 4);
  }
  return aus;
}

/** Legt das (unscharfe) Kerzenbild auf den Hintergrund, danach wieder wenige Farbstufen. */
function auflegen(grund: Blatt, o: BildOpt, gedreht: boolean): PixelBild {
  const lage0 = blatt(SEITE, SEITE), h = bildPunkte(o.abstandM);
  kerze(lage0, SEITE / 2, Math.round((SEITE - h) / 2), h, gedreht);
  // höchstens ein Siebtel der Höhe, sonst verschwindet eine kleine Kerze ganz
  const k = weich(lage0, Math.min(8, Math.floor(h / 7), Math.round(o.unschaerfeMm * 12))).farben;
  for (let i = 0; i < SEITE * SEITE; i++) {
    if (!k[i * 4 + 3]) continue;
    punkt(grund, i % SEITE, Math.floor(i / SEITE), [k[i * 4], k[i * 4 + 1], k[i * 4 + 2]], k[i * 4 + 3] / 255);
    if (k[i * 4 + 3] < 255) for (let c = i * 4; c < i * 4 + 3; c++) grund.farben[c] = Math.round(grund.farben[c] / 8) * 8;
  }
  return { ...grund, ids: new Uint16Array(SEITE * SEITE), teile: [] };
}

const MUSTER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Farbstufe mit Raster-Übergang (4 × 4). */
export const stufe = (farben: RGB[], wert: number, x: number, y: number) =>
  farben[Math.max(0, Math.min(farben.length - 1, Math.floor(wert + MUSTER[(y % 4) * 4 + (x % 4)] / 16)))];

export function netzhautbild(o: BildOpt): PixelBild {
  const b = blatt(SEITE, SEITE), haut = rampen.netzhaut.map(rgb), ader = rampen.aderhaut.map(rgb);
  for (let y = 0; y < SEITE; y++) for (let x = 0; x < SEITE; x++) {
    const d = Math.hypot(x - 31.5, y - 31.5) / 45;
    punkt(b, x, y, stufe([haut[0], haut[1], haut[2], haut[3]], 3.4 - 3.2 * d * d * 1.6, x, y));
  }
  // Austritt des Sehnervs mit Blutgefäßen
  const scheibe: Punkt = [53, 33];
  const wege: Punkt[][] = [
    [[50, 20], [38, 11], [24, 9], [12, 14]], [[38, 11], [33, 2]], [[24, 9], [19, 1]],
    [[50, 46], [39, 54], [25, 56], [13, 50]], [[39, 54], [34, 63]], [[25, 56], [20, 63]],
    [[60, 22], [63, 13]], [[60, 45], [63, 52]], [[45, 30], [40, 24]], [[46, 37], [41, 44]],
  ];
  wege.forEach((w, n) => {
    const anfang = n === 0 || n === 3 || n > 5 ? [scheibe, ...w] : w;
    for (let i = 1; i < anfang.length; i++) linie(b, anfang[i - 1], anfang[i], i > 2 || n % 3 ? ader[3] : ader[2], 0.75);
  });
  for (let y = -6; y <= 6; y++) for (let x = -5; x <= 5; x++) {
    const d = (x / 5) ** 2 + (y / 6) ** 2;
    if (d <= 1) punkt(b, scheibe[0] + x, scheibe[1] + y, d > 0.65 ? haut[4] : haut[5]);
  }
  return auflegen(b, o, true);
}

export function gesehen(o: BildOpt): PixelBild {
  const b = blatt(SEITE, SEITE), raum = ["#1b2233", "#222b40", "#2b3550"].map(rgb), tisch = ["#3a2c22", "#4d3a2b"].map(rgb);
  for (let y = 0; y < SEITE; y++) for (let x = 0; x < SEITE; x++) {
    const licht = 2.6 - Math.hypot(x - 32, y - 26) / 14;
    punkt(b, x, y, y > 58 ? stufe(tisch, licht, x, y) : stufe(raum, licht, x, y));
  }
  return auflegen(b, o, false);
}
