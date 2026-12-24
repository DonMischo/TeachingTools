/** Standbilder »aufgeschnitten«: obere Hälfte des rechten Oberschenkelknochens (von vorn) und ein Stück Schädeldach. */
import { band, flaeche, glatt, klemme, Maler, setze, straehnen, T, zellen, zufall, Z } from "../auge/formen";
import { lappen, rundung } from "../ohr/formenOhr";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";

const UMRISS = [[57, 285], [57, 259], [57, 200], [55, 162], [46, 132], [39, 105], [39, 76], [47, 57], [62, 49], [76, 55], [88, 69], [104, 73], [119, 68], [130, 55], [135, 39], [147, 27], [167, 22], [189, 28], [204, 43], [210, 65], [204, 87], [190, 101], [171, 107], [157, 104], [145, 114], [135, 128], [131, 141], [139, 151], [137, 158], [126, 168], [120, 188], [117, 222], [117, 259], [117, 285]];
const MARKHOEHLE = [[70, 265], [70, 215], [75, 190], [83, 174], [90, 165], [97, 176], [103, 196], [104, 222], [104, 265]];
const KNORPEL = [[132, 49, 1], [135, 39, 2.6], [147, 27, 3.4], [167, 22, 3.6], [189, 28, 3.6], [204, 43, 3.6], [210, 65, 3.4], [204, 87, 3], [190, 101, 2.4], [178, 106, 1]];
const FUGE = [[137, 36, 1.3], [146, 51, 1.4], [150, 66, 1.4], [159, 80, 1.4], [173, 92, 1.3], [185, 103, 1.2]];

/** Druckbündel: vom oberen Kopf zur Innenseite des Schafts. */
const DRUCK = [
  [[146, 32], [137, 70], [128, 104], [121, 148], [116, 196]], [[156, 26], [146, 66], [136, 100], [128, 136], [120, 176]],
  [[167, 24], [156, 62], [144, 96], [133, 126], [125, 160]], [[178, 27], [166, 60], [154, 92], [142, 120], [131, 142]],
  [[189, 33], [176, 62], [163, 90], [148, 112], [137, 126]], [[199, 43], [184, 68], [170, 92], [152, 108]],
];
/** Zugbündel: von der Außenseite im Bogen über den Hals in den Kopf. */
const ZUG = [
  [[60, 188], [70, 138], [96, 102], [132, 81], [168, 81], [196, 92]], [[57, 170], [65, 122], [92, 87], [128, 67], [166, 63], [203, 74]],
  [[54, 153], [60, 110], [84, 80], [118, 63], [148, 46], [170, 32]], [[50, 138], [58, 106], [78, 88], [112, 74], [140, 54]],
];
/** Kleinere Bälkchen im großen Rollhügel und vom Innenrand dorthin. */
const NEBEN = [
  [[46, 128], [60, 100], [70, 58]], [[43, 104], [56, 80], [80, 60]], [[118, 180], [98, 136], [74, 100], [50, 70]],
  [[125, 160], [108, 122], [92, 92], [84, 68]], [[44, 88], [62, 92], [92, 108], [118, 140]],
];

/** Fester dichter Knochen: längs gestreift, mit den winzigen Kanälen als dunklen Punkten. */
function dicht(teil: string, x: number, y: number, hell: number, z = 3): true {
  zellen(x, y * 0.45, 5);
  const loch = Z.d1 < 0.75 ? -0.34 : Z.d1 < 1.5 ? 0.09 : 0;
  return setze(teil, "knochen", hell + loch + 0.2 * straehnen(y + 3 * Math.sin(x * 0.06), x, 1.6, 17, 4), z);
}

/** Blutgefäß als kleines Rohr. */
const rohr = (teil: string, stoff: Rampenname, z = 5) => setze(teil, stoff, 0.2 + 0.75 * rundung(), z);

export function zeichneFemur(): PixelBild {
  const m = new Maler(240, 320, 1, 0, 0);
  const umriss = flaeche(UMRISS), hoehle = flaeche(MARKHOEHLE), knorpel = band(KNORPEL), fuge = band(FUGE);
  const balken = [[DRUCK, 1.95], [ZUG, 1.8], [NEBEN, 1]].flatMap(([wege, w]) =>
    (wege as number[][][]).map(p => band(p.map((q, i) => [q[0], q[1], (w as number) * (i === 0 || i === p.length - 1 ? 1.5 : 1)]))));
  // Knochenhaut außen um den Knochen, nicht über dem Knorpel
  const saum = (p: number[][]) => band(p.map(q => [q[0], q[1], 2.1]));
  const haut = [
    saum([[55, 196], [54, 162], [44, 133], [37, 105], [37, 75], [45, 55], [62, 47], [77, 53], [89, 67], [104, 71], [118, 66], [128, 54], [132, 47]]),
    saum([[175, 108], [158, 106], [147, 115], [137, 129], [133, 141], [141, 151], [139, 159], [128, 169], [122, 189], [119, 222], [119, 259]]),
  ];
  const lappenHaut = band([[55, 192, 2.5], [46, 201, 3.5], [33, 214, 6], [26, 232, 8], [27, 249, 8.5], [36, 259, 7]]);
  const adern: [ReturnType<typeof band>, Rampenname][] = [
    [band([[123, 262, 2.1], [122.5, 242, 2.1], [117, 231, 2], [103, 212, 1.8], [91, 197, 1.5], [88, 180, 1]]), "arterie"],
    [band([[128, 262, 2], [127, 240, 2], [120, 226, 1.9], [106, 207, 1.7], [96, 195, 1.4], [97, 180, 0.9]]), "vene"],
    [band([[101, 209, 1.3], [91, 219, 1.1], [83, 238, 1], [86, 258, 0.8]]), "arterie"],
    [band([[108, 210, 1.2], [96, 228, 1.1], [95, 259, 0.9]]), "vene"],
  ];
  // Der untere Rand ist quer abgeschnitten: ein Stück Rohr mit Blick auf die Schnittfläche
  const ring = (x: number, y: number, rx: number, ry: number, cy = 286) => ((x - 87) / rx) ** 2 + ((y - cy) / ry) ** 2;

  m.male((x, y) => {
    const geschnitten = y < 258.5 + 1.5 * Math.sin(x / 7);
    for (const [ader, stoff] of adern) if (geschnitten && ader(x, y)) return rohr("arteria-nutricia", stoff);
    if (lappenHaut(x, y)) {
      // umgeschlagene Knochenhaut mit ihren Gefäßen
      const aderig = Math.abs(T.v - 0.35 * Math.sin(T.s / 7)) < 0.14 || Math.abs(T.v + 0.5 + 0.2 * Math.sin(T.s / 4)) < 0.1;
      return aderig && T.s > 8 ? setze("periosteum", "arterie", 0.6, 5) : setze("periosteum", "sehne", 0.15 + 0.6 * rundung() + 0.25 * straehnen(T.s, T.quer, 1.4, 11, 9), 4);
    }
    if (geschnitten) {
      if (knorpel(x, y)) return setze("cartilago-articularis", "knorpel", 0.3 + 0.62 * rundung() + 0.12 * straehnen(T.quer, T.s, 2, 6, 8), 4);
      if (umriss(x, y)) {
        const rand = T.rand;
        const schaft = klemme((y - 108) / 90), calcar = x > 108 && y > 100 && y < 190 ? 8 : 0;
        const wand = y < 108 && x > 134 ? 2.2 : Math.max(2.6 + 10.4 * schaft, calcar);
        if (rand < wand) return dicht("substantia-compacta", x, y, 0.5 + 0.3 * klemme(1 - rand / 2) + (rand > wand - 1.4 ? -0.16 : 0));
        if (hoehle(x, y)) {
          if (T.rand < 1.2) return setze("cavitas-medullaris", "fett", 0.12, 2);
          return lappen("medulla-ossium-flava", "fett", x, y, 6.5, 0.02, 2);
        }
        if (fuge(x + 1.6 * Math.sin(y * 0.45), y + 1.2 * Math.sin(x * 0.5))) return setze("linea-epiphysialis", "knochen", (Math.abs(T.v) < 0.55 ? 0.08 : 0.9) + 0.2 * straehnen(T.s, 0, 1, 3, 2), 3);
        const wx = x + 1.3 * Math.sin(y * 0.31), wy = y + 1.3 * Math.sin(x * 0.27);
        for (const b of balken) if (b(wx, wy)) return setze("substantia-spongiosa", "knochen", 0.62 + 0.35 * rundung() + 0.12 * straehnen(T.s, T.quer, 1, 4, 6), 3);
        zellen(wx, wy, 5.6);
        if (Z.d2 - Z.d1 < 0.95) return setze("substantia-spongiosa", "knochen", 0.2 + 0.2 * zufall(x | 0, y | 0), 2);
        // rotes Mark in den Lücken, unter jedem Bälkchen dunkler
        const h = 0.4 + 0.07 * (-Z.dx - Z.dy) + 0.16 * (Z.h - 0.5) + (zufall(x | 0, (y | 0) + 7) < 0.09 ? 0.3 : 0);
        return setze("medulla-ossium-rubra", "herz", h, 1);
      }
      for (const s of haut) if (s(x, y)) return setze("periosteum", "sehne", 0.2 + 0.6 * rundung() + 0.3 * straehnen(T.s, T.quer, 1.2, 9, 12), 4);
      return false;
    }
    // Scheibe des Schafts: oben die Schnittfläche, darunter die Außenwand
    if (y < 265) return false;
    const oben = ring(x, y, 32, 13);
    if (oben <= 1) {
      if (ring(x, y, 30, 11.8) > 1) return setze("periosteum", "sehne", 0.62, 5);
      if (ring(x, y, 18, 7) > 1) return dicht("substantia-compacta", x, y * 2.1, 0.66 - (ring(x, y, 20.5, 8) < 1 ? 0.14 : 0), 5);
      if (ring(x, y, 18, 7, 290.5) > 1) return setze("cavitas-medullaris", "knochen", 0.14 + 0.2 * klemme((x - 75) / 25), 3);
      return lappen("medulla-ossium-flava", "fett", x, y * 1.6, 5.5, 0.14, 2);
    }
    if (ring(x, y, 32, 13, 300) <= 1 || (Math.abs(x - 87) <= 32 && y >= 286 && y <= 300)) {
      const quer = (x - 87) / 32;
      return setze("periosteum", "sehne", 0.5 - 0.34 * quer + 0.25 * straehnen(y, x, 2.4, 12, 3) - (y > 303 ? 0.15 : 0), 4);
    }
    return false;
  });
  return m.fertig([], ["substantia-spongiosa", "medulla-ossium-rubra"]);
}

/** Ein Pfeil oder eine Linie über das fertige Bild, mit dunklem Rand; die Teile darunter bleiben. */
function linie(f: Uint8ClampedArray, weg: number[][], stoff: Rampenname, strich: boolean, spitzen: ("anfang" | "ende" | "gegen")[]) {
  const p = glatt(weg, 10), punkte: [number, number, number, number][] = [];
  let s = 0;
  for (let i = 1; i < p.length; i++) {
    const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], l = Math.hypot(dx, dy) || 1;
    for (let t = 0; t < l; t++, s++) punkte.push([p[i - 1][0] + (dx * t) / l, p[i - 1][1] + (dy * t) / l, dx / l, dy / l]);
  }
  const flecken: [number, number][] = [];
  punkte.forEach(([x, y], i) => { if (!strich || i % 9 < 5) flecken.push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]); });
  /** Spitze bei (x, y), sie zeigt in Richtung (rx, ry). */
  const spitze = (x: number, y: number, rx: number, ry: number) => {
    for (let a = 0; a <= 8; a++) for (let q = -a * 0.6; q <= a * 0.6; q += 0.7) flecken.push([x - rx * a - ry * q, y - ry * a + rx * q]);
  };
  const [x0, y0, ax, ay] = punkte[0], [x1, y1, bx, by] = punkte[punkte.length - 1];
  if (spitzen.includes("anfang")) spitze(x0, y0, -ax, -ay);
  if (spitzen.includes("ende")) spitze(x1, y1, bx, by);
  // zwei Spitzen, die aufeinander zeigen: hier wird gedrückt
  if (spitzen.includes("gegen")) { spitze(x0 + ax * 9, y0 + ay * 9, ax, ay); spitze(x1 - bx * 9, y1 - by * 9, -bx, -by); }
  const drin = (x: number, y: number) => x >= 0 && x < 240 && y >= 0 && y < 320;
  for (const [x, y] of flecken) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    if (drin(Math.round(x) + a, Math.round(y) + b)) tupfe(f, (Math.round(y) + b) * 240 + Math.round(x) + a, "pupille", 1);
  }
  for (const [x, y] of flecken) if (drin(Math.round(x), Math.round(y))) tupfe(f, Math.round(y) * 240 + Math.round(x), stoff, 4);
}

/** Kraftlinien: Druck gelb und durchgezogen, Zug blau und gestrichelt; oben die Last, links der Zug der Muskeln. */
export function mitKraftlinien(bild: PixelBild): PixelBild {
  const farben = bild.farben.slice();
  for (const i of [0, 2, 4]) linie(farben, DRUCK[i], "gelberfleck", false, ["gegen"]);
  for (const i of [0, 2]) linie(farben, ZUG[i], "vene", true, ["anfang", "ende"]);
  linie(farben, [[189, 2], [181, 20]], "gelberfleck", false, ["ende"]);
  linie(farben, [[55, 45], [68, 8]], "vene", true, ["ende"]);
  return { ...bild, farben };
}

export function zeichneSchaedel(): PixelBild {
  const m = new Maler(320, 180, 1, 0, 0);
  /** Oberkante der vorderen Schnittfläche: das Dach ist gewölbt. */
  const dach = (x: number) => 52 + 30 * ((x - 150) / 135) ** 2;
  const TIEF = 34, SCHRAEG = 0.75, L = 18, R = 278, DICK = 84;
  const haut = band([[58, dach(30) - 20, 2], [50, dach(30) - 30, 6], [62, dach(40) - 40, 8], [84, dach(60) - 40, 6]]);
  const venen = band([[36, dach(36) + 44, 1], [66, dach(66) + 33, 1.8], [96, dach(96) + 43, 1.2], [120, dach(120) + 36, 2], [152, dach(152) + 31, 1.4], [176, dach(176) + 45, 1], [214, dach(214) + 36, 1.9], [240, dach(240) + 44, 1]]);
  /** Schnittfläche: d = Tiefe unter der Oberkante. */
  const schnitt = (x: number, y: number, d: number, abdunkeln: number) => {
    const u = x + 1.6 * Math.sin(y * 0.4), w = d + 1.2 * Math.sin(x * 0.23);
    if (w < 17 + 2 * Math.sin(x / 13)) return dicht("lamina-externa", y * 2, x * 0.7, 0.68 - abdunkeln - (w < 2 ? -0.2 : 0));
    if (w > 67 + 2 * Math.sin(x / 9 + 1)) return dicht("lamina-interna", y * 2, x * 0.7 + 40, 0.56 - abdunkeln - (d > DICK - 2 ? 0.25 : 0));
    zellen(u, w * 1.35, 9.5);
    if (Z.d2 - Z.d1 < 2.4) return setze("diploe", "knochen", 0.58 + 0.07 * (Z.dx + Z.dy) / 3 - abdunkeln, 2);
    return setze("medulla-ossium-rubra", "herz", 0.42 - 0.05 * (Z.dx + Z.dy) + 0.2 * (Z.h - 0.5) - abdunkeln + (zufall(x | 0, y | 0) < 0.08 ? 0.3 : 0), 1);
  };
  m.male((x, y) => {
    if (haut(x, y)) {
      const ader = Math.abs(T.v - 0.3 * Math.sin(T.s / 5)) < 0.13;
      return setze("periosteum", ader ? "arterie" : "sehne", ader ? 0.6 : 0.2 + 0.6 * rundung() + 0.25 * straehnen(T.s, T.quer, 1.3, 9, 9), 5);
    }
    const vorn = y - dach(x);
    if (x >= L && x <= R && vorn >= 0 && vorn <= DICK) return venen(x, y) ? rohr("diploe", "vene", 3) : schnitt(x, y, vorn, 0);
    // rechte Stirnseite, schräg nach hinten
    const hinten = (x - R) / SCHRAEG;
    const d = y - (dach(R) - hinten);
    if (x > R && hinten <= TIEF && d >= 0) return d <= DICK && schnitt(x, y, d, 0.2);
    // Oberseite: die Tiefe t so suchen, dass der Punkt auf dem nach hinten geschobenen Bogen liegt
    let t = 0;
    for (let k = 0; k < 6; k++) t = klemme(dach(Math.min(R, x - SCHRAEG * t)) - y, -4, TIEF + 6);
    const u = x - SCHRAEG * t;
    if (t <= 0 || t > TIEF || u < L || u > R || Math.abs(dach(u) - t - y) > 1.5) return false;
    const licht = 0.72 - 0.0016 * (u - 60) + 0.1 * (t / TIEF) + (t < 1.6 ? 0.2 : 0);
    const zacke = 122 + 11 * Math.abs(((t / 7) % 2) - 1) + 2.5 * Math.sin(t * 1.7);
    if (Math.abs(u - zacke) < 1.9) return setze("os-parietale", "knochen", 0, 3);
    if (u > 172 + 9 * Math.sin(t / 5) + 4 * zufall(t / 3 | 0, 1)) {
      // rechts liegt die Knochenhaut noch auf, mit feinen Gefäßen
      const ader = Math.abs(t - 14 - 9 * Math.sin(u / 17)) < 0.9 || Math.abs(u - 222 - 1.4 * t - 4 * Math.sin(t / 3)) < 0.9;
      return setze("periosteum", ader ? "arterie" : "sehne", ader ? 0.55 : licht - 0.12 + 0.24 * straehnen(u + t, u - t, 2, 9, 5), 4);
    }
    zellen(u, t * 1.6, 3.4);
    return setze("os-parietale", "knochen", licht + (Z.d1 < 0.7 ? -0.25 : 0) + 0.08 * (Z.h - 0.5), 3);
  });
  return m.fertig([], ["diploe", "medulla-ossium-rubra"]);
}
