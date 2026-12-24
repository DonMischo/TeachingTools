/** Die gezeichneten Bilder zum Blatt »Niere«: Niere im Schnitt, ein Nephron, die bewegten Teilchen und das Uringlas. */
import { band, flaeche, glatt, klemme, Maler, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { GRENZEN, type Stoff, type Zustand } from "./filter";

// ---------------------------------------------------------------- Niere im Schnitt

const SB = 260, SH = 300;

/** Linke Niere von vorn: Die Einbuchtung (Hilum) liegt links, zur Körpermitte. */
const MX = 134, MY = 146;
const aussen = (grad: number, f = 1): [number, number] => {
  const w = (grad * Math.PI) / 180, c = Math.cos(w), s = Math.sin(w);
  let dw = Math.abs(w) - Math.PI;
  dw = Math.exp(-((dw / 0.62) ** 2));
  const x = MX + (c < 0 ? 72 : 94) * c * (1 - 0.06 * Math.abs(s)) + 34 * dw - 6 * s * s;
  return [MX + (x - MX) * f, MY + 134 * s * f];
};
const UMRISS = Array.from({ length: 36 }, (_, i) => aussen(i * 10 - 180));

/** Markpyramiden: [von, bis] in Grad; die Spitze zeigt zur Nierenbucht. */
const PYRAMIDEN = [[-147, -119], [-110, -79], [-70, -38], [-29, 4], [13, 45], [54, 85], [93, 118], [124, 143]];
const spitze = ([a, b]: number[]) => aussen((a + b) / 2, 0.47);
const pyramide = ([a, b]: number[]) => {
  const [sx, sy] = spitze([a, b]), m = (a + b) / 2;
  /** Flanke: halb zwischen Spitze und Ecke der Grundfläche */
  const flanke = (grad: number): [number, number] => {
    const [x, y] = aussen(grad, 0.58);
    return [(x + sx) / 2, (y + sy) / 2];
  };
  return [flanke(a), aussen(a + 1, 0.72), aussen(a + 7, 0.775), aussen(m, 0.8), aussen(b - 7, 0.775), aussen(b - 1, 0.72), flanke(b), aussen(m, 0.44)];
};

/** Die Pyramide, in der das Nephron der dritten Stufe liegt, und sein Rahmen (Rinde oben, Mark unten). */
export const RAHMEN = (() => {
  const [x, y] = aussen(-94.5, 0.93), [, unten] = aussen(-94.5, 0.6);
  return { x0: Math.round(x) - 11, x1: Math.round(x) + 11, y0: Math.round(y) - 1, y1: Math.round(unten) };
})();

export function zeichneSchnitt(): PixelBild {
  const niere = flaeche(UMRISS);
  const bucht = flaeche([[84, 124], [106, 98], [120, 78], [146, 76], [168, 98], [178, 138], [176, 172], [160, 206], [136, 224], [116, 210], [102, 188], [82, 176], [74, 150]]);
  const pyr = PYRAMIDEN.map(p => ({ f: flaeche(pyramide(p)), s: spitze(p) }));
  const becken = flaeche([[122, 122], [132, 140], [134, 158], [126, 176], [108, 188], [95, 200], [87, 215], [78, 212], [83, 194], [90, 176], [96, 140]]);
  // große Kelche: je zwei bis drei kleine münden hinein
  const grosse = [
    band([[108, 142, 9], [120, 116, 7], [130, 100, 6]]),
    band([[112, 156, 10], [134, 150, 8], [150, 142, 7]]),
    band([[104, 170, 9], [120, 190, 7], [130, 200, 6]]),
  ];
  const ziel = [0, 0, 0, 1, 1, 2, 2, 2].map(g => [[130, 100], [150, 144], [130, 200]][g]);
  const kleine = PYRAMIDEN.map((p, i) => {
    const [sx, sy] = spitze(p), [zx, zy] = ziel[i], dx = zx - sx, dy = zy - sy, l = Math.hypot(dx, dy) || 1;
    return {
      stiel: band([[sx + (dx / l) * 5, sy + (dy / l) * 5, 4.5], [sx + dx * 0.6, sy + dy * 0.6, 3.6], [zx, zy, 4.2]]),
      // der Becher umfasst die Spitze der Pyramide
      becher: band([[sx - (dy / l) * 9 - (dx / l) * 3, sy + (dx / l) * 9 - (dy / l) * 3, 1.6], [sx + (dx / l) * 5, sy + (dy / l) * 5, 5], [sx + (dy / l) * 9 - (dx / l) * 3, sy - (dx / l) * 9 - (dy / l) * 3, 1.6]]),
    };
  });
  const leiter = band([[88, 204, 7.5], [74, 222, 5.5], [62, 244, 4.5], [58, 274, 4.5], [60, 302, 4.5]]);

  // Gefäße: am Hilum hinein, in den Säulen zwischen den Pyramiden nach außen, als Bogen über die Grundflächen
  const gefaesse = (art: boolean) => {
    const d = art ? 0 : 6, start: [number, number] = art ? [84, 130] : [86, 140];
    const rohre = [band(art
      ? [[-4, 122, 6.5], [34, 126, 6], [62, 128, 5.5], [start[0], start[1], 4.5]]
      : [[-4, 152, 9], [34, 148, 8], [62, 146, 7.5], [start[0], start[1] + 3, 5.5]])];
    const saeulen = [-114.5, -74.5, -33.5, 8.5, 49.5, 90];
    saeulen.forEach(g => {
      const [ex, ey] = aussen(g + (art ? -1.6 : 1.6), 0.77), [hx, hy] = aussen(g + (art ? -1.6 : 1.6), 0.45);
      const oben = g < 8;
      rohre.push(band([[start[0], start[1] + (art ? 0 : 3), 3.6], [oben ? 100 + d : 98 + d, oben ? 110 + d : 184 - d, 3], [hx, hy, 2.6], [ex, ey, 2]]));
    });
    PYRAMIDEN.forEach(([a, b]) => {
      const f = art ? 0.822 : 0.8;
      rohre.push(band([aussen(a - 3, f - 0.04), aussen(a + 5, f), aussen((a + b) / 2, f + 0.012), aussen(b - 5, f), aussen(b + 3, f - 0.04)].map(p => [...p, 1.3])));
      for (let g = a + 3 + (art ? 0 : 4); g < b; g += 8) rohre.push(band([[...aussen(g, f + 0.01), 0.9], [...aussen(g + 2 * zufall(g, art ? 1 : 2), 0.89 + 0.05 * zufall(g, 3)), 0.55]], false));
    });
    return rohre;
  };
  const arterien = gefaesse(true), venen = gefaesse(false);

  const m = new Maler(SB, SH, 1, 0, 0);
  const rohr = (id: string, stoff: Rampenname, z: number, k = 0.55) =>
    setze(id, stoff, k - 0.3 * T.v * (T.nx + T.ny > 0 ? 1 : -1) - 0.22 * T.v * T.v, z);
  const hohl = (id: string, z: number) => {
    // aufgeschnittener Hohlraum: helle Wand, innen tiefer und schattiger
    const wand = Math.abs(T.v) > 0.6 || T.rand < 1.6;
    return setze(id, "harnleiter", wand ? 0.72 - 0.2 * T.v * (T.nx + T.ny > 0 ? 1 : -1) : 0.36 + 0.18 * T.v * (T.nx + T.ny > 0 ? 1 : -1), z);
  };
  m.male((x, y) => {
    // Vene liegt vorn, dann die Arterie, dahinter Becken und Harnleiter
    if (x < 100) {
      if (venen[0](x, y)) return rohr("vena-renalis", "vene", 5);
      if (arterien[0](x, y)) return rohr("arteria-renalis", "arterie", 4);
    }
    const inNiere = niere(x, y), randab = inNiere ? T.rand : 0;
    for (const k of kleine) if (k.becher(x, y)) return hohl("calix-renalis", 4);
    for (let i = venen.length - 1; i >= 0; i--) if (venen[i](x, y)) return rohr("vena-renalis", "vene", 3);
    for (let i = arterien.length - 1; i >= 0; i--) if (arterien[i](x, y)) return rohr("arteria-renalis", "arterie", 3);
    if (becken(x, y)) return setze("pelvis-renalis", "harnleiter", 0.62 - 0.3 * (T.nx + T.ny) * klemme(1 - T.rand / 12) + 0.1 * straehnen(x + y, x - y, 3, 14, 4), 3);
    for (const g of grosse) if (g(x, y)) return hohl("calix-renalis", 3);
    for (const k of kleine) if (k.stiel(x, y)) return hohl("calix-renalis", 3);
    if (leiter(x, y)) return rohr("ureter", "harnleiter", 3, 0.62);
    if (!inNiere && !(x > 92 && bucht(x, y))) return false;
    for (const p of inNiere ? pyr : []) {
      if (!p.f(x, y)) continue;
      const [sx, sy] = p.s, w = Math.atan2(y - sy, x - sx), r = Math.hypot(x - sx, y - sy);
      // Streifen laufen auf die Spitze (Papille) zu
      const streif = straehnen(r, w * 34, 1.7, 22, 9);
      const papille = klemme(1 - r / 16);
      return setze("pyramis-renalis", "niere", 0.2 + 0.42 * streif + 0.34 * papille + 0.06 * klemme(r / 50) - (T.rand < 1.2 ? 0.16 : 0), 2);
    }
    if (bucht(x, y)) {
      zellen(x, y, 8);
      const rund = (-0.5 * Z.dx - 0.6 * Z.dy) / 4;
      return setze("sinus-renalis", "fett", Z.d2 - Z.d1 < 0.9 ? 0.25 : 0.56 + 0.3 * rund + 0.12 * (Z.h - 0.5), 1);
    }
    const licht = -(x - MX) / 420 - (y - MY) / 520;
    if (randab < 3.6) {
      return setze("capsula-fibrosa-renis", "sehne", 0.52 + licht * 1.6 + 0.12 * straehnen(x + y, randab, 1.2, 9, 2) + (randab < 1.4 ? 0.14 : -0.12), 3);
    }
    // Rinde: körnig, mit den Nierenkörperchen als dunkle Pünktchen
    zellen(x, y, 6);
    const koerper = Z.h > 0.68 && Z.d1 < 1.7;
    return setze("cortex-renalis", "niere", koerper ? (Z.dx + Z.dy < -0.8 ? 0.95 : 0.14) : 0.64 + licht + 0.26 * (zufall(Math.floor(x / 2), Math.floor(y / 2)) - 0.5), 2);
  });
  const { x0, x1, y0, y1 } = RAHMEN;
  for (const d of [0, 1]) m.linie([[x0 + d, y0 + d], [x1 - d, y0 + d]], "tubulus-renalis", d ? "pupille" : "zahn", d ? 0 : 0.95);
  for (const d of [0, 1]) {
    m.linie([[x0 + d, y1 - d], [x1 - d, y1 - d]], "tubulus-renalis", d ? "pupille" : "zahn", d ? 0 : 0.95);
    m.linie([[x0 + d, y0 + d], [x0 + d, y1 - d]], "tubulus-renalis", d ? "pupille" : "zahn", d ? 0 : 0.95);
    m.linie([[x1 - d, y0 + d], [x1 - d, y1 - d]], "tubulus-renalis", d ? "pupille" : "zahn", d ? 0 : 0.95);
  }
  return m.fertig();
}

// ---------------------------------------------------------------- Ein Nephron

const NB = 320, NH = 240;
/** Grenze zwischen Rinde oben und Mark unten */
export const MARK_AB = 104;
const KNAEUEL = { x: 50, y: 56, r: 30 };

/** Der Weg durch das Kanälchen, je Abschnitt ein Linienzug [x, y, halbe Breite] (Grenzen wie in filter.ts). */
const ABSCHNITTE: [string, number[][]][] = [
  ["tubulus-renalis", [[74, 68, 6], [92, 74, 8], [106, 62, 8], [105, 44, 8], [120, 32, 8], [137, 40, 8], [137, 58, 8], [125, 72, 8], [129, 89, 8], [147, 94, 8], [163, 83, 8], [160, 64, 8], [172, 52, 8], [186, 62, 8], [183, 82, 8], [168, 100, 7], [163, 116, 5]]],
  ["ansa-nephroni", [[163, 116, 5], [160, 134, 4], [160, 175, 4], [160, 206, 4], [165, 218, 4.5], [177, 221, 4.5], [188, 213, 5], [191, 196, 6], [191, 150, 6], [192, 112, 6], [196, 92, 6]]],
  ["tubulus-renalis", [[196, 92, 6], [204, 74, 7], [200, 52, 7], [206, 32, 7], [224, 27, 7], [236, 40, 7], [230, 58, 7], [236, 76, 7], [254, 77, 7], [260, 60, 7], [256, 40, 7], [268, 30, 7], [284, 40, 7]]],
  ["tubulus-renalis-colligens", [[284, 40, 7.5], [289, 66, 8], [289, 130, 8.5], [289, 200, 9.5], [289, 246, 10]]],
];
/** Weitere Kanälchen münden in dasselbe Sammelrohr. */
const NEBEN = [[[324, 46, 5], [306, 50, 5], [292, 70, 5]], [[324, 122, 5], [307, 126, 5], [291, 148, 5]]];

const laengen = (p: number[][]) => p.reduce<number[]>((l, q, i) => [...l, i ? l[i - 1] + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0], []);
function linienzug(punkte: number[][]) {
  const p = glatt(punkte), l = laengen(p);
  /** Punkt bei Anteil a (0 … 1) der Länge, mit Richtung quer und Breite */
  return {
    p, lang: l[l.length - 1],
    bei(a: number) {
      const s = klemme(a) * l[l.length - 1];
      let i = 1;
      while (i < p.length - 1 && l[i] < s) i++;
      const t = klemme((s - l[i - 1]) / (l[i] - l[i - 1] || 1)), [ax, ay, aw] = p[i - 1], [bx, by, bw] = p[i], d = Math.hypot(bx - ax, by - ay) || 1;
      return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, nx: -(by - ay) / d, ny: (bx - ax) / d, w: aw === undefined ? 0 : aw + (bw - aw) * t };
    },
  };
}
const WEGE = ABSCHNITTE.map(a => linienzug(a[1]));

/** Stelle u (0 … 1) des Wegs im Bild */
export function ort(u: number) {
  const k = u < GRENZEN[1] ? 0 : u < GRENZEN[2] ? 1 : u < GRENZEN[3] ? 2 : 3;
  return WEGE[k].bei((u - GRENZEN[k]) / (GRENZEN[k + 1] - GRENZEN[k]));
}

/** Haargefäße um das Kanälchen; `von`/`bis` = wie weit das Blut am Anfang und Ende schon gekommen ist (rot → blau). */
const NETZ: [number[][], number, number][] = [
  // aus der abführenden Arteriole, am ersten Kanälchen entlang
  [[[84, 16], [112, 18], [146, 20], [178, 30], [196, 44]], 0, 0.45],
  [[[84, 16], [88, 40], [86, 60], [92, 92], [112, 100], [142, 108], [176, 112]], 0.1, 0.6],
  [[[112, 18], [96, 36], [118, 52], [122, 56], [112, 80], [112, 100]], 0.2, 0.6],
  [[[146, 20], [152, 42], [148, 74], [146, 78], [142, 108]], 0.2, 0.55],
  // um die Henle-Schleife bis tief ins Mark und zurück
  [[[142, 108], [147, 140], [149, 180], [148, 214], [160, 232], [186, 233], [204, 216], [206, 180], [178, 170], [175, 140], [178, 112]], 0.35, 0.9],
  [[[149, 180], [172, 190], [178, 170]], 0.5, 0.7],
  // am zweiten Kanälchen und am Sammelrohr
  [[[196, 44], [190, 20], [216, 10], [248, 18], [246, 46], [244, 62], [262, 92], [274, 110]], 0.45, 0.9],
  [[[196, 44], [184, 90], [176, 112]], 0.45, 0.8],
  [[[176, 112], [216, 100], [216, 72], [218, 48], [216, 10]], 0.6, 0.9],
  [[[216, 100], [262, 92], [273, 130], [272, 190], [276, 230]], 0.6, 1],
  // Vene: sammelt und führt hinaus
  [[[206, 180], [214, 130], [216, 100]], 0.85, 1],
  [[[248, 18], [276, 14], [300, 16], [324, 8]], 0.85, 1],
];
const netzZuege = NETZ.map(([p]) => linienzug(p.map(q => [...q, 2.6])));

/** Zuführende Arteriole, eine Runde durch das Knäuel, abführende Arteriole */
const ZU = [[-4, 12, 6], [16, 20, 6], [32, 32, 6], [42, 44, 5]], AB = [[52, 40, 3.6], [50, 24, 3.6], [62, 14, 3.6], [84, 16, 3.2]];
const SCHLINGEN = [
  [[42, 44], [32, 50], [33, 66], [46, 70], [48, 58], [42, 52], [52, 40]],
  [[42, 44], [52, 52], [64, 48], [68, 62], [58, 74], [46, 72], [52, 62], [62, 58], [52, 40]],
  [[42, 44], [34, 38], [28, 52], [38, 60], [52, 68], [66, 70], [70, 54], [60, 42], [52, 40]],
];
const BLUTWEG = linienzug([...ZU.map(p => p.slice(0, 2)), ...SCHLINGEN[1].slice(1, -1), ...AB.map(p => p.slice(0, 2)), ...NETZ[0][0].slice(1), [184, 90], [176, 112], [216, 100], [216, 72], [218, 48], [216, 10], [248, 18], [276, 14], [300, 16], [330, 6]]);

export function zeichneNephron(): PixelBild {
  const zu = band(ZU), ab = band(AB);
  const schlingen = SCHLINGEN.map(s => band(s.map(p => [...p, 3.3])));
  const rohre = ABSCHNITTE.map(([id, p]) => ({ id, f: band(p) }));
  const neben = NEBEN.map(p => band(p));
  const netz = NETZ.map(([p, von, bis]) => ({ f: band(p.map(q => [...q, 2.7])), von, bis }));
  const hals = band([[64, 64, 9], [78, 70, 6.5]], false);
  const m = new Maler(NB, NH, 1, 0, 0);
  /** Zellwand mit Kernen, innen der dunkle Hohlraum */
  const kanal = (id: string, z: number) => {
    const licht = -0.3 * T.v * (T.nx + T.ny > 0 ? 1 : -1);
    const halb = Math.abs(T.quer) + T.rand, dick = halb > 5.5 ? 3 : 2;
    if (T.rand >= dick) return setze(id, "pupille", 0.66 + (T.rand < dick + 1.2 && halb > 7 ? 0.22 : 0), z);
    const fuge = (T.s % 6) < 1.1, kern = !fuge && Math.abs((T.s % 6) - 3.5) < 1 && T.rand > 0.8 && T.rand < dick - 0.4;
    return setze(id, "blase", kern ? 0.08 : 0.56 + licht - (fuge ? 0.25 : 0), z);
  };
  m.male((x, y) => {
    const { x: kx, y: ky, r } = KNAEUEL, d = Math.hypot(x - kx, y - ky);
    if (zu(x, y)) return setze("arteriola-afferens", "arterie", 0.62 - 0.3 * T.v * (T.nx + T.ny > 0 ? 1 : -1) - 0.2 * T.v * T.v, 5);
    if (ab(x, y)) return setze("arteriola-efferens", "arterie", 0.6 - 0.3 * T.v * (T.nx + T.ny > 0 ? 1 : -1) - 0.2 * T.v * T.v, 5);
    for (let i = schlingen.length - 1; i >= 0; i--) {
      if (schlingen[i](x, y)) return setze("glomerulus", "arterie", 0.66 - 0.28 * T.v * (T.nx + T.ny > 0 ? 1 : -1) - 0.3 * T.v * T.v, 3 + (i % 2));
    }
    if (d < r - 4) return setze("capsula-glomerularis", "pupille", 0.72, 1);
    const offen = hals(x, y);
    if (offen && T.rand > 2) return setze("capsula-glomerularis", "pupille", 0.66, 2);
    for (const { id, f } of rohre) if (f(x, y)) return kanal(id, 4);
    for (const f of neben) if (f(x, y)) return kanal("tubulus-renalis-colligens", 3);
    if (offen) return setze("capsula-glomerularis", "knorpel", 0.6, 3);
    if (d < r) return setze("capsula-glomerularis", "knorpel", 0.62 - 0.35 * ((x - kx) + (y - ky)) / r / 1.4 + (((Math.atan2(y - ky, x - kx) * r) % 9 + 9) % 9 < 2 ? -0.3 : 0), 3);
    for (const { f, von, bis } of netz) {
      if (!f(x, y)) continue;
      const weit = von + (bis - von) * (T.s / T.l);
      // der Übergang von rot zu blau als Raster
      const blau = weit > 0.45 + (((Math.floor(x) % 2) * 2 + (Math.floor(y) % 2) * 3) % 4) / 4 * 0.25;
      return setze("vas-capillare", blau ? "vene" : "arterie", 0.55 - 0.28 * T.v * (T.nx + T.ny > 0 ? 1 : -1) - 0.2 * T.v * T.v, 2);
    }
    const grenze = MARK_AB + 4 * Math.sin(x / 19) + 2 * Math.sin(x / 7);
    if (y < grenze) {
      zellen(x, y, 11);
      return setze("cortex-renalis", "haar", Z.d2 - Z.d1 < 0.8 ? 0.24 : 0.34 + 0.07 * (Z.h - 0.5), 0);
    }
    const streif = straehnen(y, x, 4, 34, 6);
    return setze("pyramis-renalis", "aderhaut", 0.04 + 0.2 * streif, 0);
  });
  return m.fertig([], ["cortex-renalis", "pyramis-renalis"]);
}

// ---------------------------------------------------------------- Bewegliches

/** Kleine Bildchen als Zeichen: o Rand, a Fläche, b Glanz */
const BILDCHEN = {
  wasser: { rampe: "iris-blau", muster: ["..o..", ".oao.", "obaao", "oaaao", ".ooo."] },
  salz: { rampe: "lederhaut", muster: ["ooooo", "obbao", "obaao", "oaaao", "ooooo"] },
  glukose: { rampe: "gelberfleck", muster: ["..ooo..", ".obaao.", "obaaaao", ".oaaao.", "..ooo.."] },
  harnstoff: { rampe: "mark", muster: ["...o...", "..obo..", ".obaao.", "oaaaaao", ".oaaao.", "..oao..", "...o..."] },
  blut: { rampe: "arterie", muster: [".oooo.", "obbbao", "obooao", "oaaaao", ".oooo."] },
  eiweiss: { rampe: "pfortader", muster: [".oo...", "obaoo.", "oaabao", ".oaaao", "obaoo.", ".oo..."] },
} as const satisfies Record<string, { rampe: Rampenname; muster: readonly string[] }>;
export type Bildchen = keyof typeof BILDCHEN;

const STUFE = { o: 0, a: 3, b: 5 } as const;
function stempel(f: Uint8ClampedArray, breite: number, x: number, y: number, art: Bildchen) {
  const { rampe, muster } = BILDCHEN[art], hoehe = f.length / 4 / breite;
  const x0 = Math.round(x - muster[0].length / 2), y0 = Math.round(y - muster.length / 2);
  muster.forEach((zeile, j) => [...zeile].forEach((z, i) => {
    const px = x0 + i, py = y0 + j;
    if (z !== "." && px >= 0 && py >= 0 && px < breite && py < hoehe) tupfe(f, py * breite + px, rampe, STUFE[z as keyof typeof STUFE]);
  }));
}

/** Ein einzelnes Teilchen für die Legende */
export function punktbild(art: Bildchen): PixelBild {
  const farben = new Uint8ClampedArray(49 * 4);
  stempel(farben, 7, 3.5, 3.5, art);
  return { breite: 7, hoehe: 7, ids: new Uint16Array(49), teile: [], farben };
}

/** Nächster Punkt eines Haargefäßes: dorthin geht, was zurückgeholt wird. */
function naechstes(x: number, y: number): [number, number] {
  let best = Infinity, aus: [number, number] = [x, y];
  for (const z of netzZuege) for (const [px, py] of z.p) {
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < best) { best = d; aus = [px, py]; }
  }
  return aus;
}

/** Blutkörperchen, Eiweiße und gefilterte Teilchen auf das stehende Bild setzen. */
export function mitTeilchen(bild: PixelBild, s: Zustand): PixelBild {
  const farben = bild.farben.slice();
  // Blutzellen und große Eiweiße bleiben im Blut: immer auf dem Weg durch die Gefäße
  const n = 44;
  for (let k = 0; k < n; k++) {
    const p = BLUTWEG.bei(((k * BLUTWEG.lang) / n + s.takt * 2.5) % BLUTWEG.lang / BLUTWEG.lang);
    stempel(farben, NB, p.x, p.y, k % 3 === 1 ? "eiweiss" : "blut");
  }
  for (const t of s.teilchen) {
    let x: number, y: number;
    if (t.u < 0) {
      // aus dem Knäuel durch die Kapsel zum Kanälchen
      const a = klemme(1 + t.u / 0.035), ende = ort(0);
      const sx = KNAEUEL.x + t.versatz * 17, sy = KNAEUEL.y + Math.sin(t.versatz * 9) * 17;
      x = sx + (ende.x - sx) * a; y = sy + (ende.y - sy) * a;
    } else {
      const p = ort(t.u), q = t.versatz * Math.max(0, p.w - 3.6);
      x = p.x + p.nx * q; y = p.y + p.ny * q;
      if (t.zurueck) {
        const [zx, zy] = naechstes(x, y);
        x += (zx - x) * t.zurueck; y += (zy - y) * t.zurueck;
      }
    }
    stempel(farben, NB, x, y, t.art as Stoff);
  }
  return { ...bild, farben };
}

/** Ein Glas mit dem Urin: wenig getrunken = wenig und dunkel, viel = viel und hell. */
export function zeichneGlas(trinken: number): PixelBild {
  const B = 36, H = 48, farben = new Uint8ClampedArray(B * H * 4);
  const spiegel = H - 5 - [6, 11, 18, 27, 36][trinken];
  const [rampe, stufe] = ([["gelberfleck", 1], ["gelberfleck", 2], ["gelberfleck", 3], ["gelberfleck", 4], ["gelberfleck", 5]] as const)[trinken];
  for (let y = 1; y < H - 1; y++) {
    const rand = 3 + Math.floor(y / 12);
    for (let x = rand; x < B - rand; x++) {
      const i = y * B + x;
      if (x < rand + 2 || x >= B - rand - 2 || y >= H - 4) tupfe(farben, i, "glaskoerper", x < B / 2 ? 4 : 2);
      else if (y >= spiegel) tupfe(farben, i, rampe, y < spiegel + 2 ? Math.min(5, stufe + 1) : x > B - rand - 7 ? Math.max(1, stufe - 1) : stufe);
      else if (x === rand + 3) tupfe(farben, i, "glaskoerper", 5);
    }
  }
  return { breite: B, hoehe: H, ids: new Uint16Array(B * H), teile: [], farben };
}

// ---------------------------------------------------------------- Harnwege: Urinportionen im Harnleiter

/** Mittellinie beider Harnleiter im gerenderten Bild, Zeile für Zeile von der Niere bis zur Blase. */
export function harnleiterWege(bild: PixelBild): [number, number][][] {
  return (["rechts", "links"] as const).map(seite => {
    const nr = bild.teile.findIndex(t => t.teil === "ureter" && t.seite === seite) + 1;
    const weg: [number, number][] = [];
    // erst unterhalb der Nieren, darüber verdecken Gefäße den Schlauch
    for (let y = Math.round(bild.hoehe * 0.42); y < bild.hoehe; y++) {
      let summe = 0, n = 0;
      for (let x = 0; x < bild.breite; x++) if (bild.ids[y * bild.breite + x] === nr) { summe += x; n++; }
      if (n) weg.push([summe / n, y]);
    }
    return weg;
  });
}

/** Kleine Portionen wandern in Muskelwellen abwärts, links und rechts versetzt. */
export function mitPortionen(bild: PixelBild, wege: [number, number][][], takt: number): PixelBild {
  const farben = bild.farben.slice();
  wege.forEach((weg, seite) => {
    for (let k = 0; k < 3; k++) {
      const p = weg[(takt * 2 + seite * 37 + k * Math.floor(weg.length / 3)) % weg.length];
      // eine kleine Ausbuchtung: der Schlauch weitet sich um die Portion
      for (let dy = -4; dy <= 4; dy++) for (let dx = -3; dx <= 3; dx++) {
        const q = (dx / 3.3) ** 2 + (dy / 4.4) ** 2;
        if (q > 1) continue;
        tupfe(farben, (p[1] + dy) * bild.breite + Math.round(p[0]) + dx, q > 0.62 ? "harnleiter" : "gelberfleck", q > 0.62 ? 1 : dx < 0 && dy < 0 ? 5 : 4);
      }
    }
  });
  return { ...bild, farben };
}
