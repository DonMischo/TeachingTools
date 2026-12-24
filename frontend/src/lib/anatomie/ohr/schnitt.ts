/**
 * Übersichtsbild »Ohr«: Frontalschnitt durch das rechte Ohr, von vorn gesehen (links außen, rechts Kopfmitte).
 * Mittel- und Innenohr sind größer als maßstäblich. Alle Formen in Bildpunkten; die erste Form, die trifft, gewinnt.
 */
import type { PixelBild } from "../typen";
import { band, flaeche, glatt, klemme, licht, Maler, P, setze, straehnen, T, zufall } from "../auge/formen";
import { gefaess, haut, hoehlenLuft, kante, knochen, knorpel, lappen, luft, muskel, nerv, PX, rundung, schleimhaut } from "./formenOhr";

type Form = (X: number, Y: number) => boolean;

/** Abstand zu einer runden Linie (in Bildpunkten); je Punkt nur einmal gerechnet, weil das Relief oft fragt. */
function linie(punkte: number[][]) {
  const p = glatt(punkte, 8);
  const gemerkt = new Map<number, number>();
  return (X: number, Y: number) => {
    const k = Y * 1000 + X, alt = gemerkt.get(k);
    if (alt !== undefined) return alt;
    let best = Infinity;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = klemme(((X - a[0]) * dx + (Y - a[1]) * dy) / (dx * dx + dy * dy || 1e-9));
      best = Math.min(best, Math.hypot(X - a[0] - dx * t, Y - a[1] - dy * t));
    }
    gemerkt.set(k, best);
    return best;
  };
}

const kugel = (teil: string, stoff: "labyrinth" | "knochen", X: number, Y: number, cx: number, cy: number, rx: number, ry: number, z: number) => {
  const nx = (X - cx) / rx, ny = (Y - cy) / ry, q = nx * nx + ny * ny;
  if (q > 1) return false;
  return setze(teil, stoff, 0.1 + 0.85 * licht(nx * 0.85, ny * 0.85, Math.sqrt(1 - q * 0.72)), z);
};

// ---------- Ohrmuschel: ein Höhenrelief, schräg von vorn gesehen ----------
const MUSCHEL = [[66, 62], [52, 56], [36, 61], [24, 75], [17, 96], [17, 120], [21, 142], [29, 162], [33, 180], [37, 196], [46, 206], [58, 206], [66, 196], [70, 180], [75, 166], [80, 150], [81, 120], [80, 92], [75, 72]];
const KREMPE = [[77, 112], [73, 88], [65, 71], [51, 63], [37, 67], [28, 80], [23, 99], [23, 121], [28, 141], [34, 157], [40, 171]];
const LEISTE = [[55, 171], [44, 159], [39, 142], [36, 120], [38, 101], [46, 88], [58, 80], [66, 81]];
const LEISTE2 = [[37, 108], [47, 103], [57, 101], [68, 104]];
const TRAGUS = [[83, 134], [74, 134], [64, 139], [59, 148], [62, 158], [70, 163], [78, 158], [83, 148]];

function ohrmuschel() {
  const rand = flaeche(MUSCHEL), krempe = linie(KREMPE), leiste = linie(LEISTE), leiste2 = linie(LEISTE2), trag = flaeche(TRAGUS);
  const glocke = (d: number, w: number) => Math.exp(-((d / w) ** 2));
  const mulde = (X: number, Y: number) => glocke(Math.hypot((X - 61) / 14, (Y - 132) / 24), 1);
  const hoehe = (X: number, Y: number) =>
    6.5 * glocke(krempe(X, Y), 4.6) + 5 * glocke(Math.min(leiste(X, Y), leiste2(X, Y) + 1.2), 4.4) - 10 * mulde(X, Y);
  const licht3 = (h: (X: number, Y: number) => number, X: number, Y: number) => {
    const dx = (h(X + 1, Y) - h(X - 1, Y)) / 2, dy = (h(X, Y + 1) - h(X, Y - 1)) / 2;
    const l = Math.hypot(dx, dy, 1.1);
    return licht(-dx / l, -dy / l, 1.1 / l);
  };
  return {
    tragus(X: number, Y: number) {
      if (!trag(X, Y)) return false;
      const nx = (X - 73) / 12, ny = (Y - 148) / 14;
      const h = 0.16 + 0.82 * licht(nx * 0.75, ny * 0.75, Math.sqrt(klemme(1 - 0.5 * (nx * nx + ny * ny))));
      return haut("tragus", X / PX, Y / PX, h, 5);
    },
    haut(X: number, Y: number) {
      if (!rand(X, Y)) return false;
      const aussen = T.rand, nx = T.nx, ny = T.ny;
      // Rand der ganzen Muschel: zum Licht hin hell, gegenüber im Schatten
      const saum = klemme(1 - aussen / 5) * (nx * -0.5 + ny * -0.6);
      const schatten = 0.42 * mulde(X, Y) + 0.2 * glocke(Math.hypot((X - 36) / 9, (Y - 92) / 30), 1) * klemme((krempe(X, Y) - 4) / 3);
      // weicher Schatten rechts unterhalb der Falten
      const unter = 0.2 * glocke(krempe(X - 4, Y - 4), 3.5) * klemme((krempe(X, Y) - 4) / 3) + 0.17 * glocke(leiste(X - 4, Y - 4), 3.5) * klemme((leiste(X, Y) - 3.5) / 3);
      const h = 0.02 + 0.98 * licht3(hoehe, X, Y) + 0.28 * saum - schatten - unter;
      let teil = "auricula";
      if (krempe(X, Y) < 5) teil = "helix";
      else if (Math.min(leiste(X, Y), leiste2(X, Y) + 1) < 4.3) teil = "anthelix";
      else if (Y > 180 - (X - 50) * 0.12) teil = "lobulus-auriculae";
      return haut(teil, X / PX, Y / PX, h, 4);
    },
  };
}

// ---------- Gehörgang, Trommelfell, Paukenhöhle ----------
const GANG = [[73, 118], [82, 115], [96, 112], [116, 115], [135, 124], [154, 128], [168, 123], [175, 116], [181, 128], [185, 139], [188, 155], [172, 152], [153, 150], [134, 148], [114, 139], [96, 135], [82, 140], [73, 141], [66, 136], [64, 128], [67, 121]];
const HOEHLE = [[175, 114], [177, 100], [188, 93], [204, 93], [217, 100], [222, 112], [222, 148], [218, 162], [206, 169], [195, 167], [189, 157], [185, 139], [180, 126]];
const TROMMELFELL = [[175.5, 116, 2], [180, 126, 2.3], [183.5, 136, 2.8], [184.8, 145, 2.3], [188, 156, 2.1]];
const KNORPEL_O = [[76, 108, 2.6], [88, 105.5, 3.2], [101, 105, 3], [113, 109, 1.6]];
const KNORPEL_U = [[76, 149, 3], [90, 145, 3.4], [103, 147, 3.2], [116, 153, 1.6]];
const SCHNITTRAND = [[66, 68, 2.5], [73, 76, 5], [77, 88, 6], [78, 100, 5.6], [79, 109, 5]];

// ---------- Gehörknöchelchen ----------
const HAMMERKOPF = [[182, 104], [186, 99.5], [192, 99], [196.5, 103], [196, 109], [192, 114], [186, 113.5], [182.5, 110]];
const HAMMERGRIFF = [[189, 110, 4.4], [187.5, 118, 2.8], [187.5, 126, 2.5], [187, 133, 2.3], [186.5, 140, 2.5]];
const HAMMERSPORN = [[188, 119, 2.4], [181, 121, 1.4]];
const AMBOSSKORPER = [[195, 103], [200, 98.5], [208, 99.5], [212, 105], [209, 113], [204, 116], [200, 112], [196, 110]];
const AMBOSS_KURZ = [[208, 104, 3.6], [218, 101, 1.6]];
const AMBOSS_LANG = [[204, 111, 3.8], [207, 119, 2.6], [206.5, 126, 2.3], [208, 131, 2.4]];

/** Steigbügel: Köpfchen, zwei gebogene Schenkel, Fußplatte. */
function steigbuegel(): Form {
  const teile = [
    band([[207.5, 131.5, 3], [212, 131.5, 2.2]]),
    band([[210.5, 130.5, 1.8], [213.5, 125, 1.5], [218.5, 123.5, 1.7]]),
    band([[210.5, 132.5, 1.8], [213.5, 138, 1.5], [218.5, 139.5, 1.7]]),
    band([[219.2, 122, 2], [219.2, 141, 2]], false),
  ];
  return (X, Y) => teile.some(f => f(X, Y));
}

// ---------- Innenohr ----------
const BOGEN_V = [[225, 118], [220, 103], [219, 84], [225, 70], [234, 69], [240, 82], [239, 100], [233, 117]];
const BOGEN_H = [[234, 112], [240, 95], [249, 80], [260, 73], [269, 78], [269, 92], [259, 104], [244, 114], [235, 121]];
const BOGEN_S = [[231, 121], [241, 109], [254, 105], [267, 108], [271, 115], [263, 122], [248, 124], [233, 129]];
const AMPULLEN: [number, number, number, number][] = [[225, 114, 4.4, 5.4], [236.5, 115, 4.4, 4.6], [234.5, 122.5, 5.4, 4.2]];
const VORHOF = [[222, 119], [228, 114], [236, 118], [240, 128], [239, 138], [234, 147], [226, 148], [221, 142], [221, 126]];
const SCHNECKE = { x: 257, y: 151 };

/** Das Schneckengehäuse: ein Rohr, das sich zweieinhalbmal um die Spitze windet; innere Windungen liegen oben. */
function schnecke(): Form {
  const n = 200, bahn: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = (205 + 900 * t) * Math.PI / 180;
    const r = 20.5 * (1 - 0.86 * t), dick = 7.8 * (1 - 0.62 * t);
    bahn.push([SCHNECKE.x + r * Math.cos(w) * 1.04, SCHNECKE.y + r * Math.sin(w), dick]);
  }
  // Basis: Verbindung zum Vorhof
  const fuss = band([[234, 139, 5], [240, 143, 6.5], bahn[4]]);
  const windungen = [0, 1, 2, 3, 4].map(k => band(bahn.slice(k * 40, k * 40 + 42), false));
  return (X, Y) => {
    for (let k = windungen.length - 1; k >= 0; k--) {
      if (!windungen[k](X, Y)) continue;
      const rinne = Math.abs(T.v) > 0.74 ? -0.32 : 0;
      const ring = straehnen((k * 40 + T.s) / PX, 0, 1, 0.24, 61) * 0.14;
      return setze("cochlea", "labyrinth", 0.14 + 0.82 * rundung(0.9) + rinne + ring, 4);
    }
    if (fuss(X, Y)) return setze("cochlea", "labyrinth", 0.1 + 0.75 * rundung(), 4);
    return false;
  };
}

// ---------- Ohrtrompete, Nerven, Gefäße ----------
const TUBE = [[198, 160, 4], [209, 174, 4.8], [217, 192, 6], [223, 214, 7.4], [228, 236, 8.6], [231, 256, 9.4]];
const GESICHTSNERV = [[322, 100, 2.3], [296, 97, 2.3], [272, 99, 2.2], [252, 104, 2.2], [232, 100, 2.1], [224, 99, 1.6]];
const GLEICHGEWICHT = [[236, 122, 2.6], [256, 117, 3], [276, 109, 3.6], [296, 110, 3.8], [322, 111, 4]];
const HOERNERV = [[258, 152, 5.5], [272, 143, 5], [284, 129, 4.6], [298, 121, 4.4], [322, 121, 4.4]];
const DROSSEL = [[280, 244, 8.5], [279, 214, 8.5], [276, 199, 9.5], [266, 189, 11.5], [252, 186, 7]];
const HALSADER = [[306, 244, 7.5], [303, 218, 7.5], [305, 203, 7.5], [313, 193, 7.5], [324, 188, 7.5]];

// ---------- Umgebung ----------
const HIRN = [[79, -8], [328, -8], [328, 90], [300, 74], [272, 56], [244, 51], [218, 60], [199, 87], [176, 91], [150, 82], [124, 70], [103, 53], [90, 32]];
const SCHAEDEL = [[62, -8], [328, -8], [328, 250], [208, 250], [196, 220], [180, 196], [156, 180], [130, 168], [108, 156], [92, 134], [90, 108], [82, 88], [68, 50]];
const FELSEN = [[196, 68], [228, 55], [276, 62], [328, 92], [328, 160], [292, 188], [250, 196], [220, 178], [215, 150], [200, 98]];
const KAUMUSKEL = [[40, -8], [68, -8], [74, 30], [90, 66], [101, 88], [101, 102], [90, 92], [76, 80], [60, 52], [46, 22]];
const KOPFHAUT = [[33, -8], [46, -8], [52, 22], [66, 50], [84, 78], [96, 108], [86, 118], [78, 96], [68, 76], [50, 52], [39, 24]];
const UNTERHAUT = [[70, 146], [96, 142], [118, 158], [140, 170], [168, 182], [192, 204], [208, 232], [214, 250], [56, 250], [62, 226], [70, 206], [68, 180]];
const WANGE = [[70, 196], [78, 196], [74, 212], [68, 228], [66, 248], [55, 248], [60, 222], [66, 208]];
const PAROTIS = [[84, 172], [96, 162], [112, 165], [122, 174], [138, 176], [146, 188], [162, 196], [166, 210], [154, 218], [150, 232], [132, 234], [118, 224], [100, 222], [96, 208], [82, 200], [86, 186]];

export function zeichneOhr(): PixelBild {
  const m = new Maler(320, 240, PX, 0, 0);
  const muschel = ohrmuschel();
  const gang = flaeche(GANG), hoehle = flaeche(HOEHLE), fell = band(TROMMELFELL);
  const knorpelO = band(KNORPEL_O), knorpelU = band(KNORPEL_U), schnittrand = band(SCHNITTRAND);
  const gangHaut = band(glatt(GANG.slice(0, 7), 5).map(([x, y]) => [x, y, 3.6]), false);
  const gangHautU = band(glatt(GANG.slice(11), 5).map(([x, y]) => [x, y, 3.6]), false);
  const hammerKopf = flaeche(HAMMERKOPF), griff = band(HAMMERGRIFF), sporn = band(HAMMERSPORN);
  const amboss = flaeche(AMBOSSKORPER), kurz = band(AMBOSS_KURZ), lang = band(AMBOSS_LANG), buegel = steigbuegel();
  const spanner = band([[207, 169, 1.2], [200, 159, 2.6], [195, 148, 2], [194, 140, 1]]), spannerSehne = band([[194.3, 142, 0.9], [192, 130, 0.9], [188.5, 122, 0.9]], false);
  const stapedius = band([[220, 153, 2.4], [215.5, 147, 1.8], [210.5, 133, 0.8]]);
  const baender = [band([[189, 101, 1.1], [190, 92, 1.1]], false), band([[214, 102, 1.1], [222, 103, 1.1]], false)];
  const ovalRand = band([[222, 118.5, 1.6], [222, 144.5, 1.6]], false);
  const rundRahmen = (X: number, Y: number) => Math.hypot((X - 219) / 4.5, (Y - 158) / 6.5) <= 1;
  const rundGang = band([[221, 158, 3.6], [228, 155, 4.5], [240, 150, 5]]);
  const tube = band(TUBE), tubenKnorpel = band([[224, 190, 2.8], [232, 208, 3.8], [237, 228, 4.2], [240, 250, 4.2]]);
  const bogen = [
    ["canalis-semicircularis-lateralis", band(BOGEN_S.map(p => [...p, 3.1]))],
    ["canalis-semicircularis-anterior", band(BOGEN_V.map(p => [...p, 3.2]))],
    ["canalis-semicircularis-posterior", band(BOGEN_H.map(p => [...p, 3.1]))],
  ] as const;
  const vorhof = flaeche(VORHOF), cochlea = schnecke();
  const gesicht = band(GESICHTSNERV), gleich = band(GLEICHGEWICHT), hoer = band(HOERNERV);
  const aeste = [band([[236, 118, 2], [248, 114, 2.4], [262, 116, 2.6]]), band([[232, 136, 2], [242, 127, 2.4], [256, 117, 2.8]])];
  const drossel = band(DROSSEL), ader = band(HALSADER);
  const hirn = flaeche(HIRN), schaedel = flaeche(SCHAEDEL), felsen = flaeche(FELSEN);
  const kau = flaeche(KAUMUSKEL), kopfhaut = flaeche(KOPFHAUT), fett = flaeche(UNTERHAUT), wange = flaeche(WANGE), parotis = flaeche(PAROTIS);
  // Kapsel aus Kompaktknochen rund um das Innenohr
  const kapsel = [...[BOGEN_V, BOGEN_H, BOGEN_S].map(linie), (X: number, Y: number) => Math.hypot(X - SCHNECKE.x, Y - SCHNECKE.y) - 24];

  const knochenHell = (X: number, Y: number) => 0.2 + 0.7 * rundung() + 0.12 * straehnen((X + Y) / PX, (X - Y) / PX, 0.3, 0.7, 77);

  m.male((x, y) => {
    const X = P.i + 0.5, Y = P.j + 0.5;
    if (muschel.tragus(X, Y)) return true;

    // Gehörknöchelchen und ihre Muskeln
    if (hammerKopf(X, Y)) return kugel("malleus", "knochen", X, Y, 189, 106.5, 9, 9, 5) || setze("malleus", "knochen", 0.5, 5);
    if (griff(X, Y) || sporn(X, Y)) return setze("malleus", "knochen", knochenHell(X, Y), 5);
    if (amboss(X, Y)) return kugel("incus", "knochen", X, Y, 203, 107, 11, 11, 5) || setze("incus", "knochen", 0.4, 5);
    if (kurz(X, Y) || lang(X, Y)) return setze("incus", "knochen", knochenHell(X, Y) - 0.08, 5);
    if (buegel(X, Y)) return setze("stapes", "knochen", 0.62 + 0.25 * licht(T.nx * T.v, T.ny * T.v, 0.6) - 0.03 * (X - 212) / 3, 5);
    if (stapedius(X, Y)) return muskel("musculus-stapedius", "muskel", 5, 4);
    if (spanner(X, Y)) return muskel("musculus-tensor-tympani", "muskel", 9, 4);
    if (spannerSehne(X, Y)) return setze("musculus-tensor-tympani", "sehne", 0.65, 4);
    // Trommelfell: perlgrau, mit dem hellen Lichtreflex unten vorn
    if (fell(X, Y)) {
      const reflex = Math.abs(Y - 143) < 3 ? 0.35 : 0;
      return setze("membrana-tympanica", "lederhaut", 0.34 + 0.34 * licht(T.nx * T.v, T.ny * T.v, 0.6) + 0.2 * straehnen(Y / PX, X / PX, 0.3, 0.6, 79) + reflex, 4);
    }
    if (baender.some(b => b(X, Y))) return setze("ligamenta-ossiculorum", "sehne", 0.45 + 0.35 * straehnen(y, x, 0.2, 0.8, 81), 3);

    // Fenster zum Innenohr
    if (ovalRand(X, Y)) return setze("fenestra-vestibuli", "kammerwasser", Y < 121 || Y > 142 ? 0.3 : 0.8 - 0.2 * (X - 221), 4);
    if (rundRahmen(X, Y)) {
      const q = Math.hypot((X - 219) / 4.5, (Y - 158) / 6.5), nx = (X - 219) / 6, ny = (Y - 158) / 8;
      if (q > 0.6) return setze("fenestra-cochleae", "labyrinth", 0.5 - 0.6 * (nx + ny), 4);
      return setze("fenestra-cochleae", "hornhaut", 0.45 - 0.4 * (nx + ny), 4);
    }

    if (rundGang(X, Y)) return setze("cochlea", "labyrinth", 0.12 + 0.7 * rundung(), 3);

    // Gleichgewichtsorgan
    for (const [cx, cy, rx, ry] of AMPULLEN) {
      if (kugel("ampullae-membranaceae", "labyrinth", X, Y, cx, cy, rx, ry, 5)) return true;
    }
    for (const [teil, b] of bogen) {
      if (b(X, Y)) return setze(teil, "labyrinth", 0.14 + 0.82 * rundung(0.9) + 0.1 * straehnen(T.s / PX, 0, 1, 0.3, 63), 4);
    }
    if (vorhof(X, Y)) {
      const nx = (X - 229) / 10, ny = (Y - 131) / 18;
      return setze("vestibulum", "labyrinth", 0.14 + 0.8 * licht(nx * 0.8, ny * 0.8, Math.sqrt(klemme(1 - 0.6 * (nx * nx + ny * ny)))) + 0.1 * straehnen(y, x, 0.3, 0.9, 65), 4);
    }
    if (cochlea(X, Y)) return true;

    // Nerven hinter dem Innenohr
    if (hoer(X, Y)) return nerv("nervus-cochlearis", 4);
    if (aeste.some(a => a(X, Y)) || gleich(X, Y)) return nerv("nervus-vestibularis", 3);
    if (gesicht(X, Y)) return nerv("nervus-facialis", 3);

    // Ohrtrompete: Schleimhautrohr, unten im letzten Stück mit Knorpelhaken
    if (tube(X, Y) && Y > 160) {
      if (Math.abs(T.v) > 0.46) return setze("tuba-auditiva", "bindehaut", 0.3 + 0.55 * rundung(0.7) + 0.2 * straehnen(T.s / PX, T.quer / PX, 0.25, 1.2, 84), 3);
      return setze("tuba-auditiva", "pupille", 0.7 + 0.4 * T.v + 0.15 * straehnen(T.s / PX, T.quer / PX, 0.3, 0.9, 83), 3);
    }
    if (tubenKnorpel(X, Y)) return knorpel("tuba-auditiva", x, y, 0.3 + 0.55 * rundung(), 3);

    if (hoehle(X, Y)) {
      if (T.rand < 2.4) return schleimhaut("cavitas-tympani", 2);
      return hoehlenLuft(x, y, T.rand / PX, (X - 180 + Y - 100) / 100);
    }

    // Gehörgang: außen Haut mit Knorpel und Drüsen, innen nur dünne Haut auf Knochen
    if (schnittrand(X, Y)) {
      if (Math.abs(T.v) < 0.55) return knorpel("cartilago-auriculae", x, y, 0.35 + 0.5 * rundung(), 4);
      return haut("cutis", x, y, 0.45 + 0.3 * rundung(), 4);
    }
    if (gang(X, Y)) {
      const tiefe = klemme((X - 70) / 100);
      luft("meatus-acusticus-externus", x, y, T.rand / PX, 2);
      // Lichte Wand: im äußeren Teil fällt noch Licht hinein
      P.h += 0.18 + 0.45 * (1 - tiefe) * klemme(1 - T.rand / 6) + 0.2 * (1 - tiefe);
      return true;
    }
    if (gangHaut(X, Y) || gangHautU(X, Y)) {
      const aussen = X < 114;
      // Ohrschmalzdrüsen: kleine Knäuel in der Haut des äußeren Drittels
      if (aussen && X > 82 && Math.hypot((X % 9) - 4.5, T.quer - (T.v > 0 ? 0.8 : -0.8)) < 2.2) {
        return setze("glandulae-ceruminosae", "gelberfleck", (Math.floor(X) + Math.floor(Y)) % 3 ? 0.62 : 0.15, 3);
      }
      return haut(X < 82 ? "auricula" : "cutis", x, y, 0.4 + 0.4 * rundung(0.6) + (aussen ? 0 : 0.06), 4);
    }
    if (knorpelO(X, Y) || knorpelU(X, Y)) return knorpel("cartilago-auriculae", x, y, 0.3 + 0.6 * rundung(), 3);

    if (muschel.haut(X, Y)) return true;

    // Gefäße aus dem Hals
    if (ader(X, Y)) return gefaess("arteria-carotis-interna", "arterie", 4);
    if (drossel(X, Y)) return gefaess("vena-jugularis-interna", "vene", 4);

    // Gehirn mit harter Hirnhaut
    if (hirn(X, Y)) {
      if (T.ny > 0.25 && T.rand < 2.6) return setze("lobus-temporalis", "sehne", 0.72, 3);
      const welle = (a: number, b: number) => Math.sin(a * 0.95 + 2.1 * Math.sin(b * 0.55)) + Math.sin(b * 1.25 + 1.9 * Math.sin(a * 0.45 + 1));
      const f = welle(x + 3, y), fuge = Math.abs(f);
      const hang = Math.abs(welle(x + 2.55, y - 0.45)) - fuge;
      let h = 0.6 - 0.28 * hang + 0.1 * straehnen(x + y, x - y, 0.3, 0.6, 37);
      if (fuge < 0.17) h = 0.08; else if (fuge < 0.42) h -= 0.12; else if (fuge > 1.3) h += 0.1;
      return setze("lobus-temporalis", "gehirn", h, 3);
    }

    // Schläfenmuskel und Kopfhaut
    if (kopfhaut(X, Y)) {
      // Haarwurzeln in der Haut
      if (T.rand > 1.5 && zufall(P.i >> 1, (P.j + (P.i >> 1)) >> 2) < 0.1) return haut("cutis", x, y, 0.15, 4);
      return haut("cutis", x, y, 0.6 + 0.3 * kante(5), 4);
    }
    if (kau(X, Y)) {
      const faser = straehnen((X * 0.45 + Y * 0.9) / PX, (X * 0.9 - Y * 0.45) / PX, 0.34, 2.4, 85);
      return setze("musculus-temporalis", "muskel", 0.45 + 0.6 * faser + 0.3 * kante(6), 4);
    }
    if (parotis(X, Y)) return lappen("glandula-parotidea", "druese", x, y, 1.15, -0.2 * kante(8) + 0.04, 3);

    if (schaedel(X, Y)) {
      const rand = T.rand / PX;
      if (X > 205 && kapsel.some(k => k(X, Y) < 8)) return knochen(x, y, 1, 1.05, 3);
      return knochen(x, y, rand, felsen(X, Y) ? 0.8 : 0, 3);
    }
    if (wange(X, Y)) return haut("cutis", x, y, 0.55 + 0.35 * kante(4), 3);
    if (fett(X, Y)) return lappen("tela-subcutanea", "fett", x, y, 1.45, 0, 1);
    return false;
  });

  // Härchen im äußeren Drittel des Gehörgangs
  for (let k = 0; k < 9; k++) {
    const unten = k % 2, X = 78 + k * 4.2, Y = unten ? 137.5 - 2.5 * klemme((X - 84) / 14) : 117 - 3.5 * klemme((X - 80) / 16);
    const v = unten ? -1 : 1;
    m.faerbeLinie([[X / PX, Y / PX], [(X - 1.5) / PX, (Y + 3 * v) / PX], [(X - 4) / PX, (Y + (4.5 + 2 * zufall(k, 9)) * v) / PX]], "haar", 0.8, "meatus-acusticus-externus");
  }
  // Schneckengänge: feine Rillen an der Spitze
  m.tupf(SCHNECKE.x / PX, SCHNECKE.y / PX, "labyrinth", 1, "cochlea");
  // Gefäßchen auf dem Trommelfell und im Gehirn
  m.faerbeLinie([[176 / PX, 118 / PX], [182 / PX, 131 / PX], [184.5 / PX, 141 / PX]], "bindehaut", 0.5, "membrana-tympanica");

  // Kopfhaar
  for (let k = 0; k < 46; k++) {
    const t = k / 46;
    const Y = -4 + t * 62, X = t < 0.45 ? 34 + t * 20 : 43 + (t - 0.45) * 62;
    const l = 7 + 8 * zufall(k, 11);
    const p = [[X + 3, Y + 1], [X - l * 0.4, Y + l * 0.05], [X - l * 0.75, Y + l * 0.45], [X - l * 0.8, Y + l * (0.8 + 0.3 * zufall(k, 12))]];
    m.linie(p.map(([a, b]) => [a / PX, b / PX]), "capilli", "haar", 0.05 + 0.75 * zufall(k, 13), { auf: ["", "cutis", "capilli"] });
  }

  const weich = ["auricula", "helix", "anthelix", "tragus", "lobulus-auriculae"];
  return m.fertig(weich, ["glandulae-ceruminosae", "ligamenta-ossiculorum"]);
}
