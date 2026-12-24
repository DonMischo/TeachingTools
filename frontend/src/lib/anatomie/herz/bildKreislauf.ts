/**
 * Die Karte des Blutkreislaufs (240 × 320 Bildpunkte) vor einer grauen Silhouette: Lunge oben, Herz in der
 * Mitte, unten die Organe mit ihren Haargefäßen. Blau links, rot rechts, wie beim Herzen von vorn.
 */
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z } from "../auge/formen";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { ADER_X, BETT, VENE_X, type Pt } from "./kreislauf";

export const KARTE_B = 240, KARTE_H = 320;

const ellipse = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) => {
  const nx = (x - cx) / rx, ny = (y - cy) / ry, q = nx * nx + ny * ny;
  if (q > 1) return false;
  T.nx = nx; T.ny = ny; T.rand = (1 - Math.sqrt(q)) * Math.min(rx, ry);
  return true;
};

function organ(teil: string, stoff: Rampenname, hell: number, x: number, y: number, z = 2): true {
  const rund = klemme(1 - T.rand / 8) * (T.nx * -0.5 + T.ny * -0.6);
  zellen(x, y, 5);
  return setze(teil, stoff, hell + 0.35 * rund + (Z.d2 - Z.d1 < 0.8 ? -0.14 : 0) + 0.06 * (Z.h - 0.5), z);
}
function rohr(teil: string, stoff: Rampenname, z = 4): true {
  const l = licht(T.nx * T.v * 0.95, T.ny * T.v * 0.95, Math.sqrt(klemme(1 - 0.85 * T.v * T.v)));
  return setze(teil, stoff, 0.12 + 0.62 * l + 0.1 * straehnen(T.quer, T.s, 3, 9, 71), z);
}

const SILHOUETTE = [[106, 46], [110, 52], [74, 60], [28, 66], [10, 92], [6, 160], [8, 210], [22, 212], [24, 140], [32, 118], [34, 200], [30, 262], [36, 330], [110, 330], [116, 296], [124, 296], [130, 330], [204, 330], [210, 262], [206, 200], [208, 118], [216, 140], [218, 212], [232, 210], [234, 160], [230, 92], [212, 66], [166, 60], [130, 52], [134, 46]];

/** Leitungen: Teil, Rampe, Punkte und halbe Breite. */
const LEITUNGEN: [string, Rampenname, Pt[], number][] = [
  // Lungenkreislauf
  ["truncus-pulmonalis", "vene", [[115, 144], [115, 97]], 4],
  ["arteria-pulmonalis", "vene", [[115, 98], [96, 84], [82, 75]], 3.5],
  ["arteria-pulmonalis", "vene", [[115, 98], [144, 84], [158, 75]], 3.5],
  ["venae-pulmonales", "arterie", [[184, 90], [178, 106], [146, 118], [138, 122]], 3.5],
  // Körperschlagader mit Kopf und Organen
  ["aorta-ascendens", "arterie", [[126, 144], [126, 112]], 4],
  ["arcus-aortae", "arterie", [[126, 113], [136, 101], [164, 99], [190, 104], [ADER_X, 118]], 4.5],
  // Die Vene aus dem rechten Lungenflügel zieht hinter Lungenstamm und Aorta zum linken Vorhof, nicht in den rechten.
  ["venae-pulmonales", "arterie", [[56, 90], [62, 107], [100, 107], [134, 108], [139, 116]], 3.5],
  ["arteria-carotis-communis", "arterie", [[136, 101], [148, 56], [138, 27]], 3],
  ["aorta-abdominalis", "arterie", [[ADER_X, 116], [ADER_X, 200], [ADER_X, BETT.rest]], 5],
  ...[BETT.darm, BETT.niere, BETT.muskeln, BETT.rest].map((y): [string, Rampenname, Pt[], number] => ["aorta-abdominalis", "arterie", [[ADER_X, y], [170, y]], 3]),
  ["aorta-abdominalis", "arterie", [[ADER_X, BETT.leber], [170, BETT.leber]], 2.2],
  // Venen
  ["vena-cava-superior", "vene", [[102, 26], [66, 40], [VENE_X, 70], [VENE_X, 110], [52, 118], [98, 119]], 4],
  ["vena-cava-inferior", "vene", [[VENE_X, BETT.rest], [VENE_X, 200], [VENE_X, 146], [52, 130], [98, 126]], 5],
  ...[BETT.niere, BETT.muskeln, BETT.rest].map((y): [string, Rampenname, Pt[], number] => ["vena-cava-inferior", "vene", [[72, y], [VENE_X, y]], 3]),
  ["vena-cava-inferior", "vene", [[82, 171], [60, 164], [VENE_X, 162]], 3],
  ["vena-portae-hepatis", "pfortader", [[72, BETT.darm], [56, 199], [70, BETT.leber + 4]], 4],
];

/** 3 × 5 Punkte je Buchstabe. */
const SCHRIFT: Record<string, string> = {
  A: "010101111101101", B: "110101110101110", D: "110101101101110", E: "111100110100111", G: "011100101101011", H: "101101111101101",
  I: "111010010010111", K: "101101110101101", L: "100100100100111", M: "111111101101101", N: "110101101101101", R: "110101110101101",
  S: "011100010001110", T: "111010010010010", U: "101101101101111", Z: "111001010100111", " ": "000000000000000",
};

export type Karte = PixelBild;

export function zeichneKarte(): Karte {
  const m = new Maler(KARTE_B, KARTE_H, 1, 0, 0);
  const koerper = flaeche(SILHOUETTE, false), kopf = ellipse(120, 26, 30, 27);
  const leitungen = LEITUNGEN.map(([teil, stoff, p, w]) => ({ teil, stoff, form: band(p.map(q => [q[0], q[1], w]), false) }));
  const gehirn = ellipse(120, 23, 21, 16);
  const lungen = [ellipse(64, 80, 30, 25), ellipse(176, 80, 30, 25)];
  const leber = flaeche([[70, 170], [100, 168], [140, 172], [172, 180], [170, 188], [130, 194], [90, 196], [68, 190]]);
  const darm = ellipse(121, BETT.darm, 52, 14);
  const nieren = ellipse(121, BETT.niere, 52, 12);
  const muskel = ellipse(121, BETT.muskeln, 52, 13), rest = ellipse(121, BETT.rest, 52, 12);
  // Herz: vier Räume in einem Muskelmantel
  const mantel = flaeche([[88, 114], [104, 108], [138, 108], [153, 117], [152, 145], [141, 162], [123, 171], [101, 163], [88, 145]]);
  const raum = (p: number[][]) => flaeche(p);
  const raeume: [string, Rampenname, ReturnType<typeof flaeche>][] = [
    ["atrium-dextrum", "vene", raum([[92, 115], [105, 111], [112, 118], [112, 131], [101, 134], [91, 127]])],
    ["ventriculus-dexter", "vene", raum([[92, 139], [106, 136], [118, 140], [118, 156], [121, 164], [103, 159], [92, 149]])],
    ["atrium-sinistrum", "arterie", raum([[129, 116], [139, 111], [150, 118], [150, 129], [139, 133], [129, 130]])],
    ["ventriculus-sinister", "arterie", raum([[124, 139], [137, 136], [149, 141], [146, 153], [129, 164], [124, 155]])],
  ];

  // Lungenstamm und Aorta kommen aus den Kammern und liegen vor den Vorhöfen.
  const vorn = leitungen.filter(l => l.teil === "truncus-pulmonalis" || l.teil === "aorta-ascendens");

  m.male((_a, _b, i, j) => {
    const x = i + 0.5, y = j + 0.5;
    for (const l of vorn) if (l.form(x, y)) return rohr(l.teil, l.stoff, 6);
    for (const [teil, stoff, f] of raeume) if (f(x, y)) return setze(teil, stoff, 0.28 + 0.2 * klemme(T.rand / 6), 5);
    for (const l of leitungen) if ((y < (l.teil === "venae-pulmonales" ? 113 : 110) || y > 164 || x < 90 || x > 152) && l.form(x, y)) return rohr(l.teil, l.stoff);
    if (mantel(x, y)) return organ(x < 121 ? "ventriculus-dexter" : "ventriculus-sinister", "herz", 0.62, x, y, 3);
    for (const l of leitungen) if (l.form(x, y)) return rohr(l.teil, l.stoff);
    if (gehirn(x, y)) {
      const windung = Math.abs(Math.sin(x * 0.55 + 2 * Math.sin(y * 0.4)) + Math.sin(y * 0.7 + 1.7 * Math.sin(x * 0.3)));
      return setze("encephalon", "gehirn", 0.62 + 0.3 * klemme(1 - T.rand / 8) * (-T.nx - T.ny) - (windung < 0.3 ? 0.35 : 0), 2);
    }
    for (const f of lungen) if (f(x, y)) return organ("pulmo", "lunge", 0.6, x, y);
    if (leber(x, y)) return organ("hepar", "leber", 0.56, x, y);
    if (darm(x, y)) {
      const schlinge = Math.abs(Math.sin(x * 0.33 + 1.6 * Math.sin(y * 0.55)));
      return setze("intestinum-tenue", "duenndarm", 0.25 + 0.65 * schlinge - 0.1 * T.ny, 2);
    }
    if (nieren(x, y)) return organ("ren", "niere", 0.6, x, y);
    if (muskel(x, y)) return setze("musculi-skeleti", "muskel", 0.55 + 0.45 * straehnen(x, y + 3 * Math.sin(x / 20), 2.6, 24, 3) - 0.2 * T.ny, 2);
    if (rest(x, y)) return organ("cutis", "haut", 0.6, x, y);
    if (koerper(x, y) || kopf(x, y)) return setze("", "pupille", 0.8 + 0.2 * klemme(1 - T.rand / 4) * (-T.nx - T.ny), 0);
    return false;
  });

  // Haargefäße: feine Äste in jedem Bett, vom roten zum blauen Ende
  const netz = (teil: string, cx: number, cy: number, rx: number, ry: number, rotRechts: boolean) => {
    for (let k = -2; k <= 2; k++) {
      const h = (k / 2.6) * ry;
      for (const [von, bis, stoff] of [[-1, 0, rotRechts ? "vene" : "arterie"], [0, 1, rotRechts ? "arterie" : "vene"]] as const) {
        const punkte = [0, 1, 2, 3].map(n => {
          const u = von + ((bis - von) * n) / 3;
          return [cx + u * rx * 0.96, cy + h * Math.sqrt(1 - u * u) + (n % 2 ? 2 : -1) * (1 - Math.abs(u))];
        });
        m.faerbeLinie(punkte, stoff, 0.62, teil);
      }
    }
  };
  // In der Lunge kommt das blaue Blut von innen, in den Organen das rote von rechts.
  netz("pulmo", 64, 80, 28, 22, false);
  netz("pulmo", 176, 80, 28, 22, true);
  netz("encephalon", 120, 23, 20, 14, true);
  netz("hepar", 120, 182, 46, 10, true);
  netz("intestinum-tenue", 121, BETT.darm, 50, 12, true);
  netz("ren", 121, BETT.niere, 50, 10, true);
  netz("musculi-skeleti", 121, BETT.muskeln, 50, 11, true);
  netz("cutis", 121, BETT.rest, 50, 10, true);

  const bild = m.fertig();

  // Beschriftung: heller Text auf dunklem Schild
  const schreibe = (text: string, cx: number, y: number) => {
    const links = Math.round(cx - (text.length * 4 - 1) / 2);
    for (let yy = -2; yy < 7; yy++) for (let xx = -2; xx < text.length * 4 + 1; xx++) tupfe(bild.farben, (y + yy) * KARTE_B + links + xx, "pupille", 3);
    [...text].forEach((c, n) => {
      for (let i = 0; i < 15; i++) if (SCHRIFT[c][i] === "1") tupfe(bild.farben, (y + Math.floor(i / 3)) * KARTE_B + links + n * 4 + (i % 3), "linse", 5);
    });
  };
  schreibe("LUNGE", 40, 50); schreibe("LUNGE", 200, 50); schreibe("GEHIRN", 176, 14); schreibe("HERZ", 172, 136);
  schreibe("LEBER", 180, 168); schreibe("DARM", 182, 199); schreibe("NIEREN", 184, 229); schreibe("MUSKELN", 184, 258); schreibe("REST", 184, 287);

  // Die Silhouette gehört zum Hintergrund: kein Teil zum Antippen.
  const leer = bild.teile.findIndex(t => t.teil === "") + 1;
  if (leer) bild.ids.forEach((id, i) => { if (id === leer) bild.ids[i] = 0; });
  return bild;
}

/** Blutkörperchen als kleine Scheiben; das verfolgte bekommt einen hellen Ring. */
export function mitKoerperchen(bild: Karte, liste: { p: Pt; rot: boolean }[], folge: { p: Pt; rot: boolean } | null): Karte {
  const farben = bild.farben.slice();
  const punkt = (x: number, y: number, rampe: Rampenname, ton: number) => {
    if (x >= 0 && y >= 0 && x < KARTE_B && y < KARTE_H) tupfe(farben, y * KARTE_B + x, rampe, ton);
  };
  const scheibe = ([px, py]: Pt, rot: boolean, r: number) => {
    const cx = Math.round(px), cy = Math.round(py), rampe = rot ? "arterie" : "vene";
    for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.hypot(x, y);
      if (d <= r + 0.3) punkt(cx + x, cy + y, rampe, d < r * 0.45 ? 3 : x + y < 0 ? 5 : 4);
      else if (d <= r + 1.2) punkt(cx + x, cy + y, rampe, 0);
    }
  };
  for (const k of liste) scheibe(k.p, k.rot, 2);
  if (folge) {
    scheibe(folge.p, folge.rot, 4);
    const [cx, cy] = folge.p.map(Math.round);
    for (let w = 0; w < 360; w += 6) punkt(cx + Math.round(7.5 * Math.cos(w * Math.PI / 180)), cy + Math.round(7.5 * Math.sin(w * Math.PI / 180)), "klappe", w % 30 ? 5 : 3);
  }
  return { ...bild, farben };
}
