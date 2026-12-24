/** »Fühlen und Bewegen«: Frontalschnitt durch die linke Hirnhälfte mit den Feldern je Körperteil, dazu Zeichen und Kreuzung. */
import { umriss } from "../bild";
import { band, flaeche, klemme, Maler, setze, straehnen, T, zellen, Z, type Punkt } from "../auge/formen";
import type { Rampenname } from "../stil";
import type { PixelBild, TeilImBild } from "../typen";
import { STUECKE, type Aufgabe } from "./arbeit";

export type Stueck = TeilImBild & { abschnitt?: number };

/**
 * Die Oberfläche der Hälfte, von hinten gesehen (Mittelspalte rechts). Eine Furche: wo sie sich öffnet, wie sie
 * sich biegt und wo sie endet. Die Rinde ist alles nahe an dieser Linie, darum folgt sie jeder Furche.
 */
type Furche = [Punkt, Punkt, Punkt];
const OBEN: Furche[] = [
  [[244, 49], [245, 57], [241, 63]], [[222, 44], [218, 52], [220, 60]], [[199, 43], [200, 51], [204, 57]], [[176, 48], [182, 55], [183, 64]],
  [[154, 57], [159, 66], [167, 71]], [[134, 72], [144, 76], [148, 86]], [[117, 91], [126, 94], [133, 101]], [[104, 113], [114, 114], [120, 121]],
];
const SCHLAEFE: Furche[] = [
  [[90, 185], [99, 187], [104, 183]], [[100, 208], [108, 203], [110, 196]], [[125, 222], [126, 214], [131, 207]],
  [[155, 225], [152, 217], [153, 211]], [[183, 217], [177, 210], [176, 203]],
];
/** Seitenfurche: außen hinein, leicht gebogen, am inneren Ende nach oben und unten um die Insel. */
const SEITENFURCHE: Punkt[] = [[99, 152], [114, 154.5], [134, 156.5], [154, 154.5], [170.5, 152.5], [172.5, 148], [174, 147], [175, 149],
  [175, 160], [174, 162], [172.5, 160], [170.5, 154.8], [154, 156.6], [134, 158.6], [114, 156.6], [99, 154.2]];

/** Halbe Breite der Kerbe; sichtbar wird die Furche durch die Linie der weichen Hirnhaut darin. */
const BREIT = 0.15;

/** Zwischen den Öffnungen wölbt sich je eine runde Windung; die Furchen dazwischen sind schmal. */
function windungen(von: Punkt, furchen: Furche[], bis: Punkt): Punkt[] {
  const aus: Punkt[] = [];
  let a = von;
  for (const f of [...furchen, null]) {
    const b = f ? f[0] : bis, l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, d = 1.3 + t * (l - 2.6), h = 4 * Math.sqrt(1 - (2 * t - 1) ** 4);
      aus.push([a[0] + ux * d - uy * h, a[1] + uy * d + ux * h]);
    }
    if (!f) break;
    const [m, k, e] = f;
    const kurve = [0.3, 0.55, 0.8, 1].map((t): Punkt => [0, 1].map(i => (1 - t) ** 2 * m[i] + 2 * t * (1 - t) * k[i] + t * t * e[i]) as Punkt);
    aus.push(...kurve.map(([x, y]): Punkt => [x - ux * BREIT, y - uy * BREIT]));
    aus.push(...kurve.reverse().map(([x, y]): Punkt => [x + ux * BREIT, y + uy * BREIT]));
    a = m;
  }
  return aus;
}

const UMRISS: Punkt[] = [
  ...windungen([263, 60], OBEN, [94, 144]),
  ...SEITENFURCHE,
  ...windungen([98, 162], SCHLAEFE, [210, 194]),
  [222, 194], [240, 193], [252, 186], [263, 172],
  // Innenseite an der Mittelspalte, mit einer Furche über dem Balken
  [263, 97], [255, 95], [247, 90.5], [247, 88.5], [256, 91], [263, 93],
].map(p => p as Punkt);
/** Entlang dieser Linie liegen die Felder, von tief in der Spalte bis zur Seitenfurche. */
const WEG = [[258, 108], [258, 68], [246, 53], [222, 47], [196, 47], [173, 54], [150, 66], [130, 81], [114, 99], [102, 120], [97, 144]];
/** Wo das Zeichen zu jedem Stück steht. */
const ZEICHEN: [number, number][] = [[291, 92], [291, 52], [253, 19], [221, 16], [189, 18], [156, 25], [125, 39], [95, 61], [72, 88], [61, 118], [58, 148]];

/** Anfang jedes Stücks auf WEG, 0…1, plus das Ende. */
export const grenzen = (a: Aufgabe) => STUECKE.reduce((g, s) => [...g, g[g.length - 1] + s[a] / 100], [0]);

type Form = (x: number, y: number) => boolean;
const rund = (h: number) => klemme(h + (-T.nx * -0.5 - T.ny * -0.6) * klemme(1 - T.rand / 6) * 0.45);

/** Kleines Zeichen eines Körperteils um (cx, cy), etwa 24 Punkte groß. */
function zeichen(m: Maler, k: number, cx: number, cy: number) {
  const teile: [Form, Rampenname, number?][] = [];
  const f = (p: number[][], stoff: Rampenname = "haut", h?: number, glatt = true) => teile.push([flaeche(p, glatt), stoff, h]);
  const b = (p: number[][], stoff: Rampenname = "haut", h?: number) => teile.push([band(p), stoff, h]);
  if (k === 0) { // Fuß mit Zehen
    f([[-5, -12], [2, -12], [3, -2], [9, 3], [11, 8], [2, 10], [-7, 9], [-8, 3], [-5, -3]]);
    for (let i = 0; i < 3; i++) b([[5 + i * 2.6, 4 + i * 1.6, 1], [9 + i * 1.4, 3 + i * 2.2, 1.8]]);
  } else if (k === 1) { // Bein
    b([[-3, -12, 5.5], [1, -1, 3.8], [-1, 4, 4], [-1, 9, 2.4]]);
    b([[-1, 10, 2.6], [8, 11, 2]]);
  } else if (k === 2) { // Hemd für den Rumpf
    f([[-5, -10], [0, -7], [5, -10], [12, -5], [9, 0], [6, -2], [7, 11], [-7, 11], [-6, -2], [-9, 0], [-12, -5]], "iris-blau", 0.55, false);
  } else if (k === 3) { // Arm mit Ärmel
    b([[-10, -6, 5], [-3, -1, 4.4]], "iris-blau", 0.55);
    b([[-3, -1, 3.4], [2, 5, 3], [11, -4, 2]]);
    b([[11, -4, 2.6], [11, -8, 2]]);
  } else if (k === 4) { // Hand
    for (let i = 0; i < 4; i++) b([[-5 + i * 3.6, 1, 1.7], [-7 + i * 4.6, -9 - (i === 1 || i === 2 ? 2 : 0), 1.5]]);
    b([[-5, 5, 2.4], [-11, 0, 1.7]]);
    f([[-7, 0], [7, 0], [6, 8], [3, 12], [-4, 12], [-6, 7]]);
  } else if (k === 5) { // Zeigefinger
    b([[0, -10, 2.6], [0, 4, 3.2]]);
    f([[-4, 2], [8, 3], [8, 11], [-6, 11], [-7, 6]]);
    b([[0, -10, 1.2], [0, -8, 1.2]], "knorpel", 0.85);
  } else if (k === 6) { // Daumen hoch
    b([[-4, 2, 3.6], [-2, -9, 2.8]]);
    f([[-8, -1], [6, -1], [9, 3], [8, 10], [-8, 10]]);
    for (const y of [2, 5.5]) b([[0, y, 0.6], [8, y, 0.6]], "haut", 0.15);
  } else if (k === 7) { // Auge
    f([[-12, 0], [-5, -6], [4, -7], [12, 0], [5, 6], [-4, 6]], "lederhaut", 0.8);
    b([[0, -0.5, 5], [0.1, -0.5, 5]], "iris-gruen", 0.55);
    b([[0, -0.5, 2.2], [0.1, -0.5, 2.2]], "pupille", 0.1);
    b([[-11, -5, 1], [-3, -10, 1.4], [8, -9, 1], [12, -6, 0.7]], "haut", 0.2);
  } else if (k === 8) { // Lippen
    f([[-12, 0], [-6, -5], [-2, -6], [0, -4], [2, -6], [6, -5], [12, 0], [6, 6], [0, 8], [-6, 6]], "muskel", 0.65);
    b([[-12, 0, 0.6], [-4, 0.5, 0.9], [4, 0.5, 0.9], [12, 0, 0.6]], "muskel", 0.05);
  } else if (k === 9) { // Mund mit Zähnen und Zunge
    f([[-11, -5], [0, -8], [11, -5], [7, 8], [0, 11], [-7, 8]], "muskel", 0.12);
    f([[-8, -5], [8, -5], [7, -2], [-7, -2]], "zahn", 0.8, false);
    f([[-6, 2], [0, 0], [6, 2], [5, 10], [0, 13], [-5, 10]], "zunge", 0.6);
    b([[0, 2, 0.5], [0, 9, 0.5]], "zunge", 0.2);
  } else { // Rachen: offener Mund, hinten das Zäpfchen
    f([[-10, -6], [0, -10], [10, -6], [9, 7], [0, 11], [-9, 7]], "muskel", 0.5);
    f([[-6, -4], [0, -6], [6, -4], [5, 5], [0, 7], [-5, 5]], "pupille", 0.1);
    b([[0, -6, 1.2], [0, -1, 2.2]], "zunge", 0.75);
  }
  m.male((X, Y) => {
    const x = X - cx, y = Y - cy;
    if (Math.abs(x) > 16 || Math.abs(y) > 16) return false;
    for (let i = teile.length - 1; i >= 0; i--) {
      const [form, stoff, h] = teile[i];
      if (!form(x, y)) continue;
      const nah = klemme(1 - T.rand / 4);
      return setze("zeichen", stoff, h ?? klemme(0.68 - 0.0 * nah - (x + 1.4 * y) * 0.016), 3 + i * 0.1);
    }
    return false;
  });
}

export function zeichneRinde(a: Aufgabe): PixelBild {
  // Ausschnitt ohne leeren Rand: gezeichnet wird ab x = 42
  const m = new Maler(268, 232, 1, -42, 0);
  const hirn = flaeche(UMRISS, false), weg = band(WEG.map(([x, y]) => [x, y, 32]), false);
  const balken = band([[264, 117, 6], [244, 112, 6], [222, 114, 5], [204, 121, 3], [193, 129, 1.5]]);
  const kammer = flaeche([[263, 126], [238, 120], [217, 122], [206, 130], [226, 130], [246, 133], [255, 142], [263, 146]]);
  const thalamus = flaeche([[263, 145], [248, 138], [232, 141], [224, 155], [230, 170], [247, 174], [263, 166]]);
  const kern = flaeche([[200, 136], [212, 142], [216, 156], [208, 170], [195, 172], [189, 163], [190, 148]]);
  const g = grenzen(a);
  const rinde = a === "fuehlen" ? "gyrus-postcentralis" : "gyrus-praecentralis";

  m.male((x, y) => {
    if (!hirn(x, y)) return false;
    const rand = T.rand, nx = T.nx, ny = T.ny;
    zellen(x, y, 3.4);
    const korn = Z.d1 < 1 ? -0.09 : Z.d2 - Z.d1 < 0.6 ? 0.06 : 0;
    // Wölbung: zum Rand hin schattiert, Licht von oben links
    const form = (h: number) => klemme(h + korn + (-0.5 * nx - 0.6 * ny) * klemme(1 - rand / 8) * 0.45 - (rand > 6.3 ? 0.14 : 0));
    if (balken(x, y)) return setze("corpus-callosum", "sehne", 0.62 + 0.3 * straehnen(x, y, 2, 9, 3), 3);
    if (kammer(x, y)) return setze("ventriculus-lateralis", "kammerwasser", rund(0.4), 1);
    if (thalamus(x, y)) return setze("thalamus", "bindehaut", rund(0.55) + korn, 4);
    if (kern(x, y)) return setze("putamen", "druese", rund(0.5) + korn, 3);
    // Unter Balken und Kernen ist der Schnittrand keine Rinde.
    const schnitt = (x > 250 && y > 112) || (x > 222 && y > 170);
    if (rand < 8 && !schnitt) {
      if (x > 162 && x < 189 && y > 134 && y < 176) return setze("insula", "gehirn", form(0.55), 3);
      if (y < 152 && weg(x, y)) {
        const u = T.s / T.l;
        let k = 0;
        while (k < STUECKE.length - 1 && u >= g[k + 1]) k++;
        return setze(`stueck-${k}`, k % 2 ? "druese" : "gehirn", form(0.64), 3);
      }
      return setze(y > 156 ? "lobus-temporalis" : "cortex-cerebri", "gehirn", form(0.58), 3);
    }
    const faser = straehnen(Math.hypot(x - 228, y - 150), Math.atan2(y - 150, x - 228) * 70, 2.2, 12, 11);
    return setze("substantia-alba", "sehne", klemme(0.76 + 0.28 * faser - 0.0012 * (x + y - 220)), 2);
  });

  for (const f of [...OBEN, ...SCHLAEFE, [[263, 95], [247, 89.5]] as Punkt[]]) m.linie(f, "furche", "gehirn", 0);

  STUECKE.forEach((_, k) => {
    // Zeiger vom Zeichen zur Mitte seines Stücks
    const ziel = aufWeg((g[k] + g[k + 1]) / 2), [x, y] = ZEICHEN[k];
    const l = Math.hypot(ziel[0] - x, ziel[1] - y);
    const an = (d: number) => [x + ((ziel[0] - x) * d) / l, y + ((ziel[1] - y) * d) / l];
    if (l > 18) m.linie([an(15), an(l - 1)], "zeiger", "knorpel", 0.45);
    zeichen(m, k, x, y);
  });
  const bild = m.fertig();
  return { ...bild, teile: bild.teile.map((t): Stueck => {
    const k = /^stueck-(\d+)$/.exec(t.teil);
    if (k) return { teil: rinde, seite: "links", abschnitt: +k[1] };
    if (t.teil === "zeichen" || t.teil === "zeiger" || t.teil === "furche") return { teil: "cortex-cerebri" };
    return t;
  }) };
}

/** Das gewählte Stück leuchtet: heller und mit gelbem Rand, der Rest der Rinde wird matter. */
export function markiere(bild: PixelBild, k: number): PixelBild {
  const nrs = new Set(bild.teile.flatMap((t: Stueck, i) => (t.abschnitt === k ? [i + 1] : [])));
  const andere = new Set(bild.teile.flatMap((t: Stueck, i) => (t.abschnitt !== undefined && t.abschnitt !== k ? [i + 1] : [])));
  const farben = bild.farben.slice();
  bild.ids.forEach((id, i) => {
    const [ziel, anteil] = nrs.has(id) ? [[255, 226, 96], 0.55] as const : andere.has(id) ? [[36, 34, 56], 0.25] as const : [null, 0];
    if (ziel) for (let c = 0; c < 3; c++) farben[i * 4 + c] = farben[i * 4 + c] * (1 - anteil) + ziel[c] * anteil;
  });
  for (const p of umriss(bild, nrs)) farben.set([255, 214, 70, 255], (p.y * bild.breite + p.x) * 4);
  return { ...bild, farben };
}

function aufWeg(u: number): number[] {
  const l = WEG.slice(1).map((p, i) => Math.hypot(p[0] - WEG[i][0], p[1] - WEG[i][1]));
  let s = u * l.reduce((a, b) => a + b, 0), i = 0;
  while (i < l.length - 1 && s > l[i]) s -= l[i++];
  return [0, 1].map(d => WEG[i][d] + (WEG[i + 1][d] - WEG[i][d]) * (s / l[i]));
}

/** Kleine Skizze von hinten: Die Bahn vom linken Feld kreuzt im verlängerten Mark zur rechten Körperseite. */
export function zeichneKreuzung(k: number): PixelBild {
  const m = new Maler(120, 132, 1, 0, 0);
  const halb = [
    flaeche([[58, 10], [42, 6], [24, 9], [11, 20], [8, 34], [15, 44], [30, 47], [46, 45], [58, 40]]),
    flaeche([[62, 10], [78, 6], [96, 9], [109, 20], [112, 34], [105, 44], [90, 47], [74, 45], [62, 40]]),
  ];
  const stamm = band([[60, 36, 9], [60, 56, 8], [60, 68, 11], [60, 82, 7], [60, 130, 4]]);
  const klein = [flaeche([[55, 48], [40, 46], [32, 54], [40, 62], [55, 60]]), flaeche([[65, 48], [80, 46], [88, 54], [80, 62], [65, 60]])];
  m.male((x, y) => {
    const s = halb[0](x, y) ? 0 : halb[1](x, y) ? 1 : -1;
    if (s >= 0) {
      const falte = Math.abs(Math.sin(x * 0.24 + 2 * Math.sin(y * 0.19))) < 0.2;
      const lit = s === 0;
      return setze(lit ? "gyrus-praecentralis" : "cortex-cerebri", lit ? "gelberfleck" : "gehirn", falte ? 0.22 : rund(0.62), 2);
    }
    if (stamm(x, y)) return setze("medulla-oblongata", "haut", 0.55 + 0.3 * T.v + 0.2 * straehnen(y, x, 2, 9, 5), 3);
    if (klein.some(f => f(x, y))) return setze("cerebellum", "gehirn", Math.floor(y / 2.5) % 2 ? 0.3 : 0.55, 1);
    return false;
  });
  m.linie([[88, 28], [70, 50], [64, 66], [44, 90], [30, 108]], "bahn-andere", "knorpel", 0.25);
  for (const d of [0, 1]) m.linie([[30 + d, 28], [50 + d, 50], [56 + d, 66], [76 + d, 90], [90 + d, 104]], "bahn", "gelberfleck", 0.95);
  zeichen(m, k, 98, 114);
  const bild = m.fertig();
  return { ...bild, teile: bild.teile.map(t => (t.teil === "zeichen" || t.teil.startsWith("bahn") ? { teil: "medulla-oblongata" } : t)) };
}
