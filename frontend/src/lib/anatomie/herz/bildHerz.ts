/**
 * Das aufgeschnittene Herz von vorn (die rechte Körperseite liegt links im Bild). Bildpunkte 280 × 300.
 * Vorne liegt, was zuerst geprüft wird: Klappen, Bluträume, Lungenstamm, Aorta, Wände.
 */
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import type { Rampenname } from "../stil";
import type { PixelBild } from "../typen";

export const BREITE = 280, HOEHE = 300;

/** Stellung des Herzens: Zusammenziehen 0 … 1, Öffnung der Klappen 0 … 1. */
export type Stellung = { vorhof: number; kammer: number; segel: number; taschen: number };

/** Pixelbild und dazu, wo Blut zu sehen ist (dort treiben die Tröpfchen). */
export type Herzbild = PixelBild & { blut: Uint8Array };

type Pt = number[];
/** Punkte zur Mittellinie x = `achse` und nach oben zum Ansatz ziehen; oberhalb von `ventil` bleibt alles stehen. */
const enger = (punkte: Pt[], achse: number, ventil: number, quer: number, hoch: number) =>
  punkte.map(([x, y]) => {
    const w = klemme((y - ventil) / 35);
    return [x + (achse - x) * quer * w, y + (ventil - y) * hoch * w];
  });
/** Vorhof: zur Mitte ziehen; die Unterkante an der Klappe bleibt. */
const kleiner = (punkte: Pt[], cx: number, cy: number, klappe: number, k: number) =>
  punkte.map(([x, y]) => {
    const w = klemme((klappe - y) / 25);
    return [x + (cx - x) * k * w, y + (cy - y) * k * w];
  });
const misch = (a: number, b: number, t: number) => a + (b - a) * t;
const mischP = (a: Pt, b: Pt, t: number) => a.map((v, i) => misch(v, b[i], t));

const KAMMERN = [[64, 158], [59, 190], [64, 220], [82, 248], [110, 268], [148, 284], [178, 294], [205, 284], [228, 252], [240, 212], [238, 178], [228, 156], [200, 148], [160, 148], [120, 146], [88, 150]];
const RK = [[72, 172], [84, 168], [112, 166], [113, 146], [117, 138], [134, 140], [135, 156], [132, 176], [134, 200], [143, 228], [156, 254], [160, 265], [138, 262], [110, 250], [88, 232], [73, 208], [69, 190]];
const LK = [[152, 160], [158, 154], [170, 158], [190, 162], [209, 164], [214, 186], [212, 214], [200, 244], [184, 266], [177, 270], [167, 246], [156, 222], [150, 196], [148, 172]];
const RA_WAND = [[50, 116], [60, 93], [84, 87], [110, 94], [124, 112], [126, 140], [124, 162], [114, 176], [80, 180], [56, 173], [43, 150], [43, 130]];
const RA = [[60, 120], [68, 106], [84, 100], [102, 105], [112, 118], [115, 140], [112, 164], [96, 170], [74, 171], [60, 164], [53, 146], [54, 132]];
const LA_WAND = [[154, 118], [166, 99], [193, 93], [222, 101], [238, 122], [238, 150], [224, 170], [190, 174], [160, 173], [150, 150]];
const LA = [[166, 122], [174, 111], [193, 107], [213, 113], [224, 127], [224, 148], [212, 160], [190, 163], [163, 162], [161, 143]];
/** Scheidewand zwischen den Kammern (Mittellinie, halbe Breite). */
const SCHEIDE = [[138, 154, 9], [142, 180, 12], [147, 208, 13], [157, 236, 13], [169, 265, 12], [178, 288, 8]];

/** Gefäße: [x, y, halbe Breite der Lichtung] */
const HOHL_O = [[70, -8, 12], [69, 40, 12], [71, 80, 12], [80, 112, 14]];
const HOHL_U = [[47, 310, 13], [44, 250, 12], [45, 205, 12], [56, 170, 13], [74, 154, 14]];
const LUNGENVENEN = [
  [[288, 112, 7], [246, 117, 7], [214, 124, 9]], [[288, 148, 7], [250, 146, 7], [214, 141, 9]],
  [[-8, 112, 6], [28, 118, 6], [66, 122, 7], [120, 126, 8], [170, 128, 8]], [[-8, 136, 6], [26, 138, 6], [66, 139, 7], [120, 140, 8], [170, 140, 8]],
];
const STAMM = [[123, 156, 11.5], [123, 132, 12.5], [132, 108, 13], [147, 94, 13], [160, 87, 12]];
const AST_L = [[152, 92, 10], [178, 84, 8.5], [215, 80, 8], [250, 74, 7.5], [288, 70, 7]];
const AST_R = [[155, 90, 10], [128, 82, 8], [95, 82, 7.5], [55, 80, 7], [-8, 74, 7]];
const AORTA = [[157, 172, 11], [155, 150, 12.5], [146, 124, 12.5], [131, 98, 13], [126, 72, 13]];
const BOGEN = [[126, 78, 13], [130, 55, 14], [145, 42, 14], [166, 39, 13.5], [188, 48, 13], [201, 66, 12], [206, 92, 11.5]];
const ABSTEIGEND = [[206, 88, 11.5], [210, 130, 11], [212, 185, 11], [213, 240, 10.5], [214, 310, 10.5]];
const KOPFAESTE = [[[137, 46, 5], [130, 26, 5], [126, -8, 5]], [[156, 40, 4.5], [156, 18, 4.5], [158, -8, 4.5]], [[173, 40, 4.5], [180, 20, 4.5], [186, -8, 4.5]]];

type Form = (x: number, y: number) => boolean;

/**
 * Jede Form wird je Bildpunkt nur einmal gerechnet. Die meisten ändern sich zwischen den Stellungen nicht,
 * die übrigen kommen in wenigen Stufen vor.
 */
const formen = new Map<string, Form>();
/** Gibt den Speicher der gemerkten Formen frei, wenn alle Stellungen gezeichnet sind. */
export const vergissFormen = () => formen.clear();
function merke(schluessel: string, punkte: number[][], baue: () => Form): Form {
  let f = formen.get(schluessel);
  if (f) return f;
  const form = baue(), stand = new Uint8Array(BREITE * HOEHE), werte = new Map<number, number[]>();
  // Rahmen mit Spielraum für die Rundung der Kurve: spart die meisten Anfragen.
  const xs = punkte.map(p => p[0]), ys = punkte.map(p => p[1]), rand = Math.max(...punkte.map(p => p[2] ?? 0)) + 8;
  const x0 = Math.min(...xs) - rand, x1 = Math.max(...xs) + rand, y0 = Math.min(...ys) - rand, y1 = Math.max(...ys) + rand;
  formen.set(schluessel, f = (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    const k = Math.floor(y) * BREITE + Math.floor(x);
    if (!stand[k]) {
      stand[k] = form(x, y) ? 2 : 1;
      if (stand[k] === 2) werte.set(k, [T.v, T.nx, T.ny, T.quer, T.s, T.rand]);
    }
    if (stand[k] === 1) return false;
    const w = werte.get(k)!;
    T.v = w[0]; T.nx = w[1]; T.ny = w[2]; T.quer = w[3]; T.s = w[4]; T.rand = w[5];
    return true;
  });
  return f;
}
const bandM = (punkte: number[][], rund = true) => merke(JSON.stringify([punkte, rund]), punkte, () => band(punkte, rund));
const flaecheM = (punkte: number[][]) => merke("f" + JSON.stringify(punkte), punkte, () => flaeche(punkte));

const rohr = (punkte: number[][], wand: number) => {
  const innen = bandM(punkte), aussen = bandM(punkte.map(([x, y, w]) => [x, y, w + wand]));
  return { innen, aussen };
};

/** Glatte Gefäßwand mit Licht von oben links. */
function wand(teil: string, stoff: "arterie" | "vene", z: number): true {
  const l = licht(T.nx * T.v * 0.95, T.ny * T.v * 0.95, Math.sqrt(klemme(1 - 0.85 * T.v * T.v)));
  return setze(teil, stoff, 0.3 + 0.55 * l + 0.14 * straehnen(T.quer, T.s, 3, 12, 71), z);
}
const namen = new Map<string, string>();
const blutName = (teil: string) => namen.get(teil) ?? (namen.set(teil, teil + "|b"), teil + "|b");

/** Blut in einer Lichtung: eine Mulde mit Schatten oben links und Licht unten rechts, darin ziehende Schlieren. */
function blut(teil: string, rechts: boolean, x: number, y: number, rand: number, z: number, raum = false): true {
  const weg = raum ? klemme(1 - rand / 13) : T.v;                 // wie nah am Rand; bei Gefäßen mit Vorzeichen
  const mulde = (T.nx * 0.5 + T.ny * 0.6) * weg * (raum ? 0.32 : 0.3);
  const welle = Math.sin((x * 0.8 + y * 0.45) / 6 + 1.6 * Math.sin((y - x * 0.4) / 11));
  const schliere = 0.07 * welle + straehnen(x * 0.55 + y, x - y * 0.45, 3, 14, 9) * 0.12;
  return setze(blutName(teil), rechts ? "vene" : "arterie", 0.22 + 0.14 * klemme(rand / 10) + mulde + schliere, z);
}

/** Herzmuskel: Faserzüge in Ringen, Licht am linken oberen Rand, Körnung. */
function muskel(teil: string, x: number, y: number, z: number, rand: number, hell = 0): true {
  const dx = x - 150, dy = y - 170, r = Math.hypot(dx * 1.15, dy), w = Math.atan2(dy, dx);
  const faser = straehnen(w * 70 + r * 0.6, r + 2.5 * Math.sin(w * 7), 2.6, 16, 5);
  zellen(x, y, 6.5);
  const saum = klemme(1 - rand / 7) * (T.nx * -0.5 + T.ny * -0.6);
  return setze(teil, "herz", 0.66 + 0.34 * faser + 0.34 * saum + (Z.d2 - Z.d1 < 0.7 ? -0.12 : 0) - (x - 150) / 900 - (y - 170) / 800 + hell, z);
}

const klappe = (teil: string, hell = 0.78): true => setze(teil, "klappe", hell - 0.3 * T.v * (T.nx + T.ny), 5);

/** Segel zwischen Ansatz und Spitze; offen hängt es in die Kammer. */
function segel(a: Pt, zuSpitze: Pt, offenSpitze: Pt, zuMitte: Pt, offenMitte: Pt, o: number) {
  const spitze = mischP(zuSpitze, offenSpitze, o), mitte = mischP(zuMitte, offenMitte, o);
  return { form: bandM([[a[0], a[1], 3.4], [mitte[0], mitte[1], 2.6], [spitze[0], spitze[1], 1.7]]), spitze, mitte };
}

/** Zwei Taschen am Gefäßausgang: zu hängen sie als Schalen in die Mitte, offen liegen sie an der Wand. */
function taschen(cx: number, cy: number, halb: number, neige: number, o: number) {
  // neige: Richtung des Ausflusses (nach oben) in x je y
  const quer = [1, neige], l = Math.hypot(...quer);
  const e = [quer[0] / l, quer[1] / l], hoch = [e[1], -e[0]];
  const p = (u: number, h: number, w: number): number[] => [cx + e[0] * u + hoch[0] * h, cy + e[1] * u + hoch[1] * h, w];
  return ([-1, 1] as const).map(s => bandM([
    p(s * halb, 6, 2.8),
    p(s * misch(halb * 0.6, halb * 0.86, o), misch(-4, 8, o), 3.4),
    p(s * misch(1, halb * 0.66, o), misch(3, 18, o), 2),
  ]));
}

export function zeichneHerz(st: Stellung): Herzbild {
  const m = new Maler(BREITE, HOEHE, 1, 0, 0);
  const v = st.kammer, a = st.vorhof;
  const raW = flaecheM(kleiner(RA_WAND, 86, 130, 176, 0.16 * a)), laW = flaecheM(kleiner(LA_WAND, 192, 132, 170, 0.16 * a));
  const ra = flaecheM(kleiner(RA, 86, 132, 170, 0.34 * a)), la = flaecheM(kleiner(LA, 193, 134, 163, 0.34 * a));
  // Kammern: Wand zieht sich wenig zusammen, die Höhlen viel (die Wand wird dicker)
  const ringe = flaecheM(enger(KAMMERN, 165, 166, 0.09 * v, 0.05 * v));
  const rk = flaecheM(enger(RK, 134, 168, 0.36 * v, 0.12 * v)), lk = flaecheM(enger(LK, 182, 164, 0.4 * v, 0.12 * v));
  const scheide = bandM(SCHEIDE);
  const ho = rohr(HOHL_O, 3.5), hu = rohr(HOHL_U, 3.5), stamm = rohr(STAMM, 4), astL = rohr(AST_L, 3), astR = rohr(AST_R, 3);
  const aorta = rohr(AORTA, 4.5), bogen = rohr(BOGEN, 4.5), ab = rohr(ABSTEIGEND, 4);
  const aeste = KOPFAESTE.map(p => rohr(p, 2.5)), lunge = LUNGENVENEN.map(p => rohr(p, 2.5));

  // Papillarmuskeln: Fuß an der Wand, Kopf in der Kammer
  const wandX = (x: number, achse: number) => x + (achse - x) * 0.36 * v;
  const papillen = [
    { fuss: [wandX(75, 134), 222 - 6 * v], kopf: [wandX(92, 134), 201 - 6 * v] },
    { fuss: [wandX(128, 134) + 4, 252 - 9 * v], kopf: [wandX(117, 134), 222 - 10 * v] },
    { fuss: [wandX(160, 182), 232 - 8 * v], kopf: [wandX(170, 182), 205 - 8 * v] },
    { fuss: [wandX(208, 182), 226 - 7 * v], kopf: [wandX(196, 182), 204 - 7 * v] },
  ];
  const pap = papillen.map(p => bandM([[p.fuss[0], p.fuss[1], 8], [(p.fuss[0] + p.kopf[0]) / 2, (p.fuss[1] + p.kopf[1]) / 2, 6], [p.kopf[0], p.kopf[1], 3]]));

  const o = st.segel;
  const segelRechts = [
    segel([72, 171], [94, 177], [85, 204], [82, 169], [72, 189], o),
    segel([114, 167], [95, 177], [110, 201], [105, 167], [117, 184], o),
  ];
  const segelLinks = [
    segel([154, 163], [182, 172], [167, 198], [167, 162], [155, 180], o),
    segel([210, 165], [183, 172], [201, 199], [199, 164], [210, 183], o),
  ];
  const pulm = taschen(123, 141, 13, 0.05, st.taschen), aok = taschen(156, 157, 12.5, 0.14, st.taschen);
  const annulus = [bandM([[66, 171, 3], [74, 171, 3]], false), bandM([[111, 167, 3], [118, 166, 3]], false), bandM([[149, 164, 3], [156, 163, 3]], false), bandM([[209, 165, 3], [215, 166, 3]], false)];

  m.male((_x, _y, i, j) => {
    const X = i + 0.5, Y = j + 0.5;
    for (const k of pulm) if (k(X, Y)) return klappe("valva-trunci-pulmonalis");
    for (const k of aok) if (k(X, Y)) return klappe("valva-aortae");
    for (const s of segelRechts) if (s.form(X, Y)) return klappe("valva-tricuspidalis");
    for (const s of segelLinks) if (s.form(X, Y)) return klappe("valva-mitralis");
    for (const p of pap) if (p(X, Y)) return muskel("musculi-papillares", X, Y, 4, T.rand, 0.14 + 0.2 * -T.v * (T.nx + T.ny));

    // Lungenstamm liegt ganz vorn und kreuzt die Aorta
    if (stamm.innen(X, Y)) return blut("truncus-pulmonalis", true, X, Y, T.rand, 4);
    if (stamm.aussen(X, Y) && Y < 146) return wand("truncus-pulmonalis", "vene", 4);
    if (aorta.innen(X, Y)) return blut("aorta-ascendens", false, X, Y, T.rand, 3);
    if (aorta.aussen(X, Y) && Y < 162) return wand("aorta-ascendens", "arterie", 3);
    for (const k of aeste) if (k.innen(X, Y) && Y < 36) return blut("arcus-aortae", false, X, Y, T.rand, 3);
    if (bogen.innen(X, Y)) return blut("arcus-aortae", false, X, Y, T.rand, 3);
    if (bogen.aussen(X, Y)) return wand("arcus-aortae", "arterie", 3);
    for (const k of aeste) {
      if (k.innen(X, Y)) return blut("arcus-aortae", false, X, Y, T.rand, 2);
      if (k.aussen(X, Y)) return wand("arcus-aortae", "arterie", 2);
    }
    if (ho.innen(X, Y)) return blut("vena-cava-superior", true, X, Y, T.rand, 2);
    if (ho.aussen(X, Y) && Y < 105) return wand("vena-cava-superior", "vene", 2);
    for (const [g, teil] of [[astL, "arteria-pulmonalis"], [astR, "arteria-pulmonalis"]] as const) {
      if (g.innen(X, Y)) return blut(teil, true, X, Y, T.rand, 2);
      if (g.aussen(X, Y)) return wand(teil, "vene", 2);
    }

    // Herzhöhlen und ihre Wände
    if (ra(X, Y)) return blut("atrium-dextrum", true, X, Y, T.rand, 1, true);
    if (la(X, Y)) return blut("atrium-sinistrum", false, X, Y, T.rand, 1, true);
    if (rk(X, Y)) return blut("ventriculus-dexter", true, X, Y, T.rand, 1, true);
    if (lk(X, Y)) return blut("ventriculus-sinister", false, X, Y, T.rand, 1, true);
    // Durchtritt an den Segelklappen
    if (X > 73 && X < 111 && Y >= 163 && Y < 178) return blut("ventriculus-dexter", true, X, Y, 20, 1, true);
    if (X > 156 && X < 208 && Y >= 158 && Y < 170) return blut("ventriculus-sinister", false, X, Y, 20, 1, true);
    for (const k of annulus) if (k(X, Y)) return klappe("septum-cordis", 0.55);
    // Lungenvenen münden hinter der Vorhofwand
    for (let n = 0; n < lunge.length; n++) {
      if (lunge[n].innen(X, Y)) return blut("venae-pulmonales", false, X, Y, T.rand, 2);
      if (lunge[n].aussen(X, Y)) return wand("venae-pulmonales", "arterie", 2);
    }
    if (ringe(X, Y)) {
      const rand = T.rand, nx = T.nx, ny = T.ny;
      // Fettstreifen mit Kranzgefäßen in der Furche zwischen Vorhöfen und Kammern
      const furche = Y < 163 + 3 * Math.sin(X / 9) && (X < 68 || X > 216);
      if (furche) {
        zellen(X, Y, 6);
        return setze("cor", "fett", 0.62 - 0.05 * (Z.dx + Z.dy) + (Z.d2 - Z.d1 < 0.8 ? -0.3 : 0), 2);
      }
      T.rand = rand; T.nx = nx; T.ny = ny;
      if (scheide(X, Y)) return muskel("septum-cordis", X, Y, 2, rand, -0.05);
      // Wandteil nach der Seite der Scheidewand
      const mitte = 134 + Math.max(0, Y - 180) * 0.42;
      return muskel(X < mitte ? "ventriculus-dexter" : "ventriculus-sinister", X, Y, 2, rand);
    }
    for (const [g, teil] of [[ho, "vena-cava-superior"], [hu, "vena-cava-inferior"]] as const) {
      if (g.innen(X, Y)) return blut(teil, true, X, Y, T.rand, 1);
    }
    if (raW(X, Y)) return muskel(X > 116 ? "septum-cordis" : "atrium-dextrum", X, Y, 1, T.rand, 0.1);
    if (laW(X, Y)) return muskel("atrium-sinistrum", X, Y, 1, T.rand, 0.1);
    if (ho.aussen(X, Y)) return wand("vena-cava-superior", "vene", 1);
    if (hu.aussen(X, Y)) return wand("vena-cava-inferior", "vene", 1);
    // Aorta hinten
    if (ab.innen(X, Y)) return blut("aorta-thoracica", false, X, Y, T.rand, 0);
    if (ab.aussen(X, Y)) return wand("aorta-thoracica", "arterie", 0);
    return false;
  });

  // Sehnenfäden von den Segeln zu den Papillarmuskeln
  const faden = (p: Pt, k: number) => {
    for (const s of [-2.5, 2.5]) {
      m.linie([p, [papillen[k].kopf[0] + s * 0.6, papillen[k].kopf[1] + 1]], "chordae-tendineae", "klappe", 0.6, {
        auf: ["ventriculus-dexter|b", "ventriculus-sinister|b", "atrium-dextrum|b", "atrium-sinistrum|b", "chordae-tendineae"],
      });
    }
  };
  const [r1, r2] = segelRechts, [l1, l2] = segelLinks;
  faden(r1.spitze, 0); faden(r1.mitte, 0); faden(r1.spitze, 1);
  faden(r2.spitze, 1); faden(r2.mitte, 1);
  faden(l1.spitze, 2); faden(l1.mitte, 2); faden(l1.spitze, 3);
  faden(l2.spitze, 3); faden(l2.mitte, 3);

  // Kranzgefäße auf dem Fett der Furche und auf der Oberfläche
  const kranz: [number[][], Rampenname][] = [
    [[[66, 156], [61, 164], [62, 180], [67, 196]], "arterie"], [[[229, 154], [234, 166], [236, 190], [232, 214]], "arterie"],
    [[[233, 160], [227, 172], [231, 186]], "vene"],
  ];
  for (const [p, stoff] of kranz) {
    for (const d of [0, 1]) m.faerbeLinie(p.map(([x, y]) => [x + d, y]), stoff, 0.75 - 0.3 * d, "ventriculus-dexter");
    for (const d of [0, 1]) m.faerbeLinie(p.map(([x, y]) => [x + d, y]), stoff, 0.75 - 0.3 * d, "ventriculus-sinister");
    for (const d of [0, 1]) m.faerbeLinie(p.map(([x, y]) => [x + d, y]), stoff, 0.75 - 0.3 * d, "cor");
  }
  for (let k = 0; k < 70; k++) m.tupf(50 + zufall(k, 1) * 190, 90 + zufall(k, 2) * 200, "klappe", 0.45, "septum-cordis");

  const bild = m.fertig([], []);
  // Blut und Wand haben eigene Nummern (für den Umriss), zählen aber als ein Teil.
  const istBlut = bild.teile.map(t => t.teil.endsWith("|b"));
  const maske = Uint8Array.from(bild.ids, id => (id && istBlut[id - 1] ? 1 : 0));
  bild.teile = bild.teile.map(t => ({ teil: t.teil.replace("|b", "") }));
  return { ...bild, blut: maske };
}
