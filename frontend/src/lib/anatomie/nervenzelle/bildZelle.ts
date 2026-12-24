/** Bilder der Nervenzelle: die ganze Zelle mit Muskelfaser und zwei Axone im Längsschnitt. Maße in Bildpunkten. */
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { RINGE } from "./impuls";

/** Rundung eines Bandes an der getroffenen Stelle, Licht von oben links. */
const rund = () => licht(T.nx * T.v * 0.95, T.ny * T.v * 0.95, Math.sqrt(klemme(1 - 0.9 * T.v * T.v)));
const ellipse = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
/** Gewölbte Scheibe: Helligkeit an der Stelle (x, y). */
const kuppel = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => {
  const nx = (x - cx) / rx, ny = (y - cy) / ry;
  return licht(nx * 0.85, ny * 0.85, Math.sqrt(klemme(1 - 0.72 * (nx * nx + ny * ny))));
};

/** Ein Ast: dicker Anfang, dünnes Ende, Punkte [x, y, halbe Breite]. */
const AESTE: number[][][] = [
  [[66, 66, 10], [52, 46, 6], [36, 36, 4], [22, 18, 2.6], [10, 12, 1.8]], [[40, 39, 3], [20, 44, 2.2], [7, 40, 1.7]], [[27, 25, 2.6], [32, 10, 1.7]],
  [[82, 62, 9], [88, 40, 5], [82, 24, 3.4], [88, 7, 1.8]], [[87, 37, 3], [104, 24, 2.3], [118, 8, 1.7]], [[103, 25, 2], [122, 27, 1.7]],
  [[94, 78, 8], [112, 66, 4.6], [128, 50, 3], [146, 46, 1.8]], [[118, 60, 2.6], [138, 66, 1.7]],
  [[60, 82, 9], [38, 80, 5], [22, 92, 3.2], [7, 90, 1.8]], [[28, 88, 2.6], [18, 72, 1.7]],
  [[68, 96, 9], [54, 112, 5], [46, 132, 3], [30, 144, 1.8]], [[49, 124, 2.6], [58, 146, 1.7]], [[52, 114, 2.4], [30, 116, 1.7]],
];
const AXON = [[104, 102], [124, 119], [146, 129], [172, 128], [204, 118], [236, 112], [264, 120], [282, 140], [286, 164], [276, 178]];
const KNOEPFE: [number, number][] = [[189, 200], [217, 197], [246, 191], [275, 207], [303, 193]];
const ZWEIGE = [
  [[278, 175, 4], [240, 166, 2.2], [204, 178, 2], [189, 199, 2]], [[266, 174, 2.4], [232, 182, 1.8], [217, 196, 1.8]],
  [[280, 172, 3], [258, 178, 2], [246, 190, 2]], [[276, 176, 3], [272, 192, 2], [275, 206, 2]], [[279, 172, 3], [298, 178, 2], [303, 192, 2]],
];
const SOMA = [[52, 60], [69, 53], [84, 57], [99, 62], [106, 80], [116, 98], [108, 111], [93, 108], [76, 112], [58, 111], [52, 96], [43, 80]];

/** Zwei Nachbarzellen, schwach hinter der großen: Ihre Endknöpfchen berühren Dendriten. */
function hinten(bild: PixelBild) {
  const m = new Maler(320, 240, 1, 0, 0);
  const zelle = (cx: number, cy: number, wege: number[][][], koepfe: [number, number][]) => {
    for (const w of wege) { const b = band(w); m.male((x, y) => b(x, y) && setze("axon", "hirnstamm", 0.2 + 0.7 * rund(), 2)); }
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + cx, b = band([[cx, cy, 7], [cx + Math.cos(a) * 30, cy + Math.sin(a) * 26, 1.5]]);
      m.male((x, y) => b(x, y) && setze("axon", "hirnstamm", 0.2 + 0.7 * rund(), 2));
    }
    const s = ellipse(cx, cy, 17, 15);
    m.male((x, y) => s(x, y) && setze("axon", "hirnstamm", kuppel(x, y, cx, cy, 17, 15), 3));
    const n = ellipse(cx + 2, cy + 1, 6, 6);
    m.male((x, y) => n(x, y) && setze("axon", "kern", kuppel(x, y, cx + 2, cy + 1, 6, 6), 3));
    for (const [x0, y0] of koepfe) {
      const e = ellipse(x0, y0, 5, 4.5);
      m.male((x, y) => e(x, y) && setze("axon", "nerv", kuppel(x, y, x0, y0, 5, 4.5), 4));
    }
  };
  zelle(232, 36, [[[222, 38, 5], [190, 54, 2.5], [160, 40, 2], [147, 45, 2]], [[190, 54, 2], [160, 20, 2], [126, 12, 1.8]]], [[149, 45], [124, 12]]);
  zelle(22, 204, [[[24, 196, 5], [14, 170, 2.5], [22, 150, 2], [29, 147, 2]], [[34, 200, 4], [66, 182, 2.5], [66, 160, 2], [60, 150, 2]]], [[29, 146], [60, 148]]);
  const f = m.fertig().farben;
  for (let i = 0; i < bild.ids.length; i++) {
    if (bild.ids[i] || !f[i * 4 + 3]) continue;
    bild.farben.set(f.subarray(i * 4, i * 4 + 3), i * 4);
    bild.farben[i * 4 + 3] = 105;
  }
}

/** Körnchen und Mitochondrien im Zellplasma */
const plasma = (x: number, y: number) => {
  zellen(x, y, 4.2);
  return Z.d1 < 1.1 && Z.h < 0.55 ? -0.24 : Z.d1 < 1 && Z.h > 0.86 ? 0.2 : 0;
};

export function zeichneZelle(): PixelBild {
  const m = new Maler(320, 240, 1, 0, 0);

  // Muskelfaser unten rechts mit Querstreifen und Kernen am Rand
  const faser = band([[150, 232, 17], [200, 218, 19], [260, 214, 20], [330, 208, 21]]);
  m.male((x, y) => faser(x, y) && setze("myofibra", "muskel",
    0.14 + 0.66 * rund() + (Math.floor(T.s / 3.5) % 2 ? -0.2 : 0.08) + 0.16 * straehnen(T.s, T.quer, 3, 26, 5), 1));
  for (const [cx, cy] of [[172, 236], [232, 228], [293, 225]]) {
    const e = ellipse(cx, cy, 9, 3.6);
    m.male((x, y) => e(x, y) && m.bei(Math.floor(x), Math.floor(y)) === "myofibra" && setze("myofibra", "kern", kuppel(x, y, cx, cy, 9, 3.6), 1));
  }

  for (const ast of AESTE) {
    const b = band(ast);
    m.male((x, y) => b(x, y) && setze("dendritum", "hirnstamm", 0.16 + 0.68 * rund() + 0.14 * straehnen(T.s, T.quer, 2, 8, 9) + 0.5 * plasma(x, y), 3));
  }

  // Axon mit Endästen und Endknöpfchen
  const stamm = band(AXON.map(([x, y]) => [x, y, 4]));
  for (const z of ZWEIGE) {
    const b = band(z);
    m.male((x, y) => b(x, y) && setze("axon", "nerv", 0.14 + 0.72 * rund(), 3));
  }
  m.male((x, y) => stamm(x, y) && setze("axon", "nerv", 0.14 + 0.72 * rund() + 0.18 * straehnen(T.s, T.quer, 1.5, 9, 3), 3));
  for (const [cx, cy] of KNOEPFE) {
    const e = ellipse(cx, cy, 8.5, 7);
    m.male((x, y) => {
      if (!e(x, y)) return false;
      const punkt = [[-3, 1], [2, 2], [0, -2], [4, -1]].some(([dx, dy]) => (x - cx - dx) ** 2 + (y - cy - dy) ** 2 < 2);
      return setze("bulbus-terminalis", "nerv", kuppel(x, y, cx, cy, 8.5, 7) - (punkt ? 0.4 : 0), 5);
    });
  }

  // Zellkörper mit Körnchen, darin Kern und Kernkörperchen
  const soma = flaeche(SOMA);
  m.male((x, y) => {
    if (!soma(x, y)) return false;
    const rand = klemme(1 - T.rand / 13), hell = rand * (T.nx * -0.55 + T.ny * -0.65);
    return setze("soma-neuri", "hirnstamm", 0.6 + 0.42 * hell - 0.12 * rand * rand + plasma(x, y), 4);
  });
  for (const [cx, cy, w] of [[55, 76, 1.2], [66, 100, -0.3], [95, 79, 0.9], [87, 64, -0.6], [87, 100, 0.4]]) {
    const b = band([[cx - 4 * Math.cos(w), cy - 4 * Math.sin(w), 2.3], [cx + 4 * Math.cos(w), cy + 4 * Math.sin(w), 2.3]]);
    m.male((x, y) => b(x, y) && setze("soma-neuri", "leber", 0.35 + 0.6 * rund() + (Math.floor(T.s / 1.7) % 2 ? 0.2 : -0.1), 4));
  }
  const hof = ellipse(73, 78, 13, 12);
  m.male((x, y) => {
    if (!hof(x, y)) return false;
    zellen(x, y, 3.4);
    return setze("nucleus-neuri", "kern", kuppel(x, y, 73, 78, 13, 12) + (Z.d1 < 0.9 && Z.h < 0.5 ? -0.2 : 0.05), 5);
  });
  const korn = ellipse(76, 80, 4.6, 4.2);
  m.male((x, y) => korn(x, y) && setze("nucleus-neuri", "milz", kuppel(x, y, 76, 80, 4.6, 4.2) - 0.12, 5));

  // Axonhügel: Kegel vom Zellkörper zum Axon, ohne Körnchen
  const huegel = band([[104, 101, 11], [112, 109, 7.5], [119, 115, 5], [126, 120, 4]], false);
  m.male((x, y) => huegel(x, y) && setze("colliculus-axonis", T.s > 7 + 3 * zufall(x | 0, y | 0) ? "nerv" : "hirnstamm",
    0.2 + 0.66 * rund() + 0.14 * straehnen(T.s, T.quer, 1.6, 12, 7), 4));

  huelle(m);
  const bild = m.fertig(["soma-neuri", "dendritum", "colliculus-axonis", "axon"]);
  hinten(bild);
  return bild;
}

/** Die Stücke der Hülle: entlang des Axons nach Bogenlänge, dazwischen die Schnürringe. */
function huelle(m: Maler) {
  const roh = band(AXON.map(([x, y]) => [x, y, 4]));
  // Punkte auf der Mittellinie in Schritten von 1 Bildpunkt
  const linie: [number, number][] = [];
  for (let y = 90; y < 190; y++) for (let x = 90; x < 300; x++) if (roh(x + 0.5, y + 0.5) && Math.abs(T.quer) < 0.6) linie[Math.round(T.s)] ??= [x + 0.5, y + 0.5];
  const punkte = linie.filter(Boolean);
  const ab = 26, lang = 27, luecke = 7;
  for (let k = 0; k < 6; k++) {
    const s0 = ab + k * (lang + luecke);
    const weg = Array.from({ length: 7 }, (_, i) => punkte[Math.min(punkte.length - 1, Math.round(s0 + (lang * i) / 6))]);
    // die Lücke davor gehört als Schnürring benannt
    const davor = band([s0 - luecke - 1, s0 - luecke / 2, s0 + 1].map(s => [...punkte[Math.round(s)], 4]));
    if (k) m.male((x, y) => davor(x, y) && setze("nodus-interruptionis", "nerv", 0.18 + 0.72 * rund(), 3));
    const offen = k === 2, breit = offen ? 13.5 : 9.5;
    const dick = [0.55, 0.9, 1, 1, 1, 0.9, 0.55];
    const b = band(weg.map((p, i) => [...p, breit * (offen ? Math.min(1, dick[i] + 0.1) : dick[i])]), false);
    m.male((x, y) => {
      if (!b(x, y)) return false;
      if (offen && T.s > 3 && T.s < T.l - 3) {
        // aufgeschnitten: in der Mitte das Axon, darum die gewickelten Schichten, außen das Zellplasma
        const q = Math.abs(T.quer);
        if (q < 3.5) return setze("axon", "nerv", 0.85 - q * 0.12 + 0.3 * straehnen(T.s, T.quer, 1.4, 5, 3), 4);
        if (q > breit - 2.6) return setze("schwannocytus", "druese", 0.55 - 0.3 * T.v * T.ny, 4);
        return Math.floor((q - 3.5) / 1.9) % 2 ? setze("stratum-myelini", "mark", 0.9, 4) : setze("stratum-myelini", "kern", 0.45, 4);
      }
      return setze("stratum-myelini", "mark", 0.04 + 0.82 * rund() + 0.1 * straehnen(T.quer, T.s, 1.5, 6, 21), 4);
    });
    // Kern der Hüllzelle: kleine Beule am Rand
    const mitte = weg[3], vor = weg[4], l = Math.hypot(vor[0] - mitte[0], vor[1] - mitte[1]);
    const tx = (vor[0] - mitte[0]) / l, ty = (vor[1] - mitte[1]) / l;
    const seite = k === 3 || k === 4 ? -1 : 1;
    const cx = mitte[0] + ty * seite * (breit - 0.5), cy = mitte[1] - tx * seite * (breit - 0.5);
    const kern = band([[cx - tx * 4, cy - ty * 4, 2.6], [cx, cy, 3.4], [cx + tx * 4, cy + ty * 4, 2.6]], false);
    m.male((x, y) => kern(x, y) && setze("schwannocytus", "kern", 0.2 + 0.7 * rund(), 5));
  }
}

/** Höhe der Axone im Bild »Erregung« und halbe Dicke. */
const BAHNEN = { ohne: 52, mit: 148 }, RADIUS = 17;

/** Zwei Axone, der Länge nach aufgeschnitten: oben ohne Hülle, unten mit Hülle und Schnürringen. */
export function zeichneBahnen(): PixelBild {
  const m = new Maler(320, 200, 1, 0, 0);
  for (const mit of [false, true]) {
    const cy = mit ? BAHNEN.mit : BAHNEN.ohne;
    m.male((x, y) => {
      const q = y - cy;
      if (Math.abs(q) > RADIUS) return false;
      const ring = mit && RINGE.some(r => Math.abs(x - r) < 7);
      const teil = ring && Math.abs(q) > RADIUS - 3 ? "nodus-interruptionis" : "axon";
      // Membran: zwei dunkle Schichten; Inneres: längs laufende Fäden
      if (Math.abs(q) > RADIUS - 3) return setze(teil, "nerv", Math.abs(q) > RADIUS - 1.5 ? 0.12 : 0.5, 2);
      return setze(teil, "hirnstamm", 0.56 - 0.2 * (q / RADIUS) + 0.32 * straehnen(x, q, 2.4, 22, mit ? 4 : 8), 2);
    });
  }
  // Mitochondrien
  for (const [cx, dy] of [[54, -4], [180, 5], [262, -5]]) for (const cy of [BAHNEN.ohne, BAHNEN.mit]) {
    const b = band([[cx - 8, cy + dy, 3.4], [cx + 8, cy + dy + 1, 3.4]]);
    m.male((x, y) => b(x, y) && setze("axon", "leber", 0.4 + 0.5 * rund() + (Math.floor(T.s / 2.5) % 2 ? 0.2 : -0.08), 2));
  }
  // Hülle: Stücke zwischen den Ringen, über und unter dem Axon
  const grenzen = [-40, ...RINGE, 350];
  for (let k = 0; k + 1 < grenzen.length; k++) {
    const a = grenzen[k] + 7, b = grenzen[k + 1] - 7;
    if (b - a < 6) continue;
    for (const oben of [true, false]) {
      const cy = BAHNEN.mit + (oben ? -1 : 1) * (RADIUS + 9);
      const wurst = band([[a, cy, 3], [a + 5, cy, 9], [(a + b) / 2, cy, 10], [b - 5, cy, 9], [b, cy, 3]], false);
      m.male((x, y) => wurst(x, y) && setze("stratum-myelini", "mark",
        0.12 + 0.5 * rund() + (Math.floor((y - cy + 0.7 * Math.sin(x / 9)) / 2.6) % 2 ? 0.34 : -0.04), 4));
      const kx = (a + b) / 2 + 6, ky = cy + (oben ? -6 : 6);
      if (b - a > 30) {
        const e = ellipse(kx, ky, 7, 3.2);
        m.male((x, y) => e(x, y) && setze("stratum-myelini", "kern", kuppel(x, y, kx, ky, 7, 3.2), 5));
      }
    }
  }
  const bild = m.fertig(["nodus-interruptionis", "axon"]);
  // Flüssigkeit um die Zellen: nur Hintergrund, nicht antippbar
  for (let i = 0; i < bild.ids.length; i++) {
    if (bild.ids[i]) continue;
    const x = i % 320, y = Math.floor(i / 320);
    zellen(x, y, 9);
    tupfe(bild.farben, i, "liquor", Z.d1 < 1.2 || zufall(x, y) < 0.04 ? 1 : 0);
  }
  return bild;
}

/** Kleines Plus oder Minus; außen auf dunklem Grund hell, innen dunkel. */
function zeichen(f: Uint8ClampedArray, x: number, y: number, plus: boolean, aussen: boolean) {
  const stoff: Rampenname = plus ? "arterie" : "vene", stufe = aussen ? 4 : 1;
  for (let d = -2; d <= 2; d++) {
    tupfe(f, y * 320 + x + d, stoff, stufe);
    if (plus) tupfe(f, (y + d) * 320 + x, stoff, stufe);
  }
}

export type Glut = { x: number | null; mitHuelle: boolean; staerke: number };

/** Ladungszeichen und Leuchten auf das stehende Bild; `staerke` unter 1 ist die kleine Delle unter der Schwelle. */
export function mitImpulsen(bild: PixelBild, glut: Glut[]): PixelBild {
  const farben = bild.farben.slice();
  for (const mit of [false, true]) {
    const cy = mit ? BAHNEN.mit : BAHNEN.ohne;
    const hier = glut.filter(g => g.mitHuelle === mit && g.x !== null) as (Glut & { x: number })[];
    const weit = (g: Glut) => (mit ? 8 : 16) * (g.staerke < 1 ? 0.8 : 1);
    for (let y = cy - RADIUS + 3; y <= cy + RADIUS - 3; y++) for (let x = 0; x < 320; x++) {
      let p = 0;
      for (const g of hier) p = Math.max(p, klemme(1.5 - Math.abs(x - g.x) / weit(g)) * g.staerke);
      if (p <= 0) continue;
      const i = (y * 320 + x) * 4;
      farben[i] += (255 - farben[i]) * p; farben[i + 1] += (236 - farben[i + 1]) * p; farben[i + 2] += (90 - farben[i + 2]) * p * 0.9;
    }
    const stellen = mit ? RINGE.flatMap(r => [r - 3, r + 3]) : Array.from({ length: 20 }, (_, i) => 10 + i * 16);
    for (const x of stellen) {
      // Beim Impuls tauschen innen und außen die Vorzeichen.
      const um = hier.some(g => g.staerke >= 1 && Math.abs(x - g.x) < weit(g));
      for (const seite of [-1, 1]) {
        zeichen(farben, x, cy + seite * (RADIUS + 4), !um, true);
        zeichen(farben, x, cy + seite * (RADIUS - 6), um, false);
      }
    }
    // Reizelektrode links und Messpunkt rechts
    for (let k = 0; k < 14; k++) for (let d = -Math.floor(k / 4); d <= Math.floor(k / 4); d++) {
      tupfe(farben, (cy - RADIUS - 2 - k) * 320 + RINGE[0] + d, "sehne", d < 0 ? 5 : 2);
      tupfe(farben, (cy - RADIUS - 2 - k) * 320 + RINGE[3] + d, "galle", d < 0 ? 5 : 3);
    }
  }
  return { ...bild, farben };
}
