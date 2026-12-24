/** »Gut verpackt«: Schnitt durch Kopfhaut, Schädel, Hirnhäute und Rinde, dazu der Kopf mit schwimmendem Gehirn. */
import { band, flaeche, klemme, Maler, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import rampen from "../rampen.json";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";

/** Wölbung des Kopfes: so viel tiefer liegt alles bei x. */
const bogen = (x: number) => 0.00085 * (x - 160) ** 2;

/** Oberfläche der weichen Hirnhaut mit drei tiefen Furchen (ohne Wölbung). */
const PIA = [[-10, 138], [20, 130], [52, 132], [70, 140], [76, 176], [80, 186], [84, 176], [88, 140], [110, 130], [140, 129], [164, 136], [172, 150], [175, 190], [180, 196], [184, 188], [182, 150], [192, 134],
  [222, 129], [248, 134], [262, 143], [266, 166], [270, 172], [274, 164], [277, 140], [296, 131], [330, 136]];
const ADERN: [number, number, number, "arteria" | "vene"][] = [[41, 125, 5, "arteria"], [126, 121, 4, "vene"], [178, 134, 4.5, "arteria"], [236, 122, 3.5, "arteria"], [271, 134, 4, "vene"]];

export function zeichneSchichten(): PixelBild {
  const m = new Maler(320, 220, 1, 0, 0);
  const hirn = flaeche([...PIA, [330, 260], [-10, 260]], false);
  const haare = Array.from({ length: 52 }, (_, i) => {
    const x = i * 6.4 + zufall(i, 3) * 4, y = 24 + bogen(x), lang = 12 + zufall(i, 4) * 9;
    return band([[x, y + 14, 1.6], [x - 3 - zufall(i, 5) * 3, y - lang / 2 + 8, 1.2], [x - 9 - zufall(i, 6) * 5, y - lang + 8, 0.6]]);
  });

  m.male((x, y0) => {
    const y = y0 - bogen(x), korn = (g: number) => { zellen(x, y, g); return Z.d1 < g * 0.28 ? -0.13 : Z.d2 - Z.d1 < 0.7 ? 0.09 : 0; };
    if (y < 26) {
      for (const h of haare) if (h(x, y0)) return setze("integumentum-capitis", "haar", 0.45 - 0.3 * T.v, 3);
      return false;
    }
    // Kopfhaut: Oberhaut, Lederhaut mit Haarwurzeln, Fett
    if (y < 30) return setze("integumentum-capitis", "haut", y < 27.5 ? 0.82 : 0.38 + korn(2.5), 6);
    if (y < 52) {
      const wurzel = ((x - 0.28 * (y - 30) + 300) % 19);
      if (wurzel < 2.4 && y < 45 + (zufall(Math.floor((x + 300) / 19)) * 5)) return setze("integumentum-capitis", "haar", y > 42 ? 0.7 : 0.25, 5);
      if (y < 40) return setze("integumentum-capitis", "haut", 0.62 + korn(3.5) + 0.12 * straehnen(x, y, 2, 7, 1), 5);
      zellen(x, y, 7);
      return setze("integumentum-capitis", "fett", Z.d2 - Z.d1 < 1 ? 0.2 : klemme(0.75 - 0.06 * (Z.dx + Z.dy)), 5);
    }
    // Schädeldach: außen und innen dichte Platten, dazwischen Bälkchen
    if (y < 93) {
      if (y < 54) return setze("calvaria", "knochen", 0.2, 5);
      const innen = 63 + 1.6 * Math.sin(x / 11), aussen = 82 + 1.4 * Math.sin(x / 8 + 2);
      if (y < innen || y > aussen) return setze("calvaria", "knochen", 0.68 + korn(4) + (y < 56 || (y > aussen && y < aussen + 2) ? 0.2 : 0) - (y > 90 ? 0.2 : 0), 5);
      zellen(x, y * 1.3, 8);
      return setze("calvaria", "knochen", Z.d2 - Z.d1 < 2.4 ? 0.62 : Z.d1 < 2 ? 0.04 : 0.18, 5);
    }
    if (y < 101) return setze("dura-mater", "sehne", 0.5 + 0.4 * straehnen(x, y, 1.6, 14, 8) - (y > 99 ? 0.25 : 0), 4);
    if (y < 105) return setze("arachnoidea-mater", "knorpel", y < 102.5 ? 0.75 : 0.45 + korn(2), 4);
    for (const [ax, ay, r, art] of ADERN) {
      const d = Math.hypot(x - ax, y - ay);
      if (d > r) continue;
      const stoff = art === "vene" ? "vene" : "arterie";
      return setze(art === "vene" ? "liquor-cerebrospinalis" : "arteria-cerebri-media", stoff, d > r - 1.7 ? (art === "vene" ? 0.2 : 0.75 - 0.05 * (x - ax + y - ay)) : 0.05, 3);
    }
    if (hirn(x, y)) {
      const rand = T.rand, nx = T.nx, ny = T.ny;
      if (rand < 2.2) return setze("pia-mater", "bindehaut", 0.6 + korn(2), 2);
      const licht = (-0.5 * nx - 0.6 * ny) * klemme(1 - rand / 9) * 0.35;
      if (rand < 19 + 2 * Math.sin(x / 9)) return setze("cortex-cerebri", "gehirn", klemme(0.55 + licht + korn(4) - (rand > 16 ? 0.12 : 0)), 2);
      return setze("substantia-alba", "sehne", klemme(0.74 + 0.3 * straehnen(y, x + 5 * Math.sin(y / 17), 2.2, 13, 9) - 0.001 * (x - 100)), 2);
    }
    // Hirnwasser mit feinen Fäden von der Spinnwebenhaut zur weichen Hirnhaut
    const bahn = Math.floor((x + 300) / 17), z = zufall(bahn, 7);
    const faden = Math.abs(((x + 300) % 17) - 4 - z * 9 - (z - 0.5) * (y - 120) * 0.5 - 1.5 * Math.sin(y / 4 + z * 9)) < 0.6 && zufall(bahn, Math.floor(y / 9)) > 0.2;
    if (faden && y < 141) return setze("arachnoidea-mater", "knorpel", 0.6, 1);
    zellen(x, y, 9);
    return setze("liquor-cerebrospinalis", "liquor", klemme(0.5 - (y - 105) * 0.003 + (Z.d1 < 1.2 ? 0.3 : 0) + (y < 108 ? -0.25 : 0)), 1);
  });
  return m.fertig(["substantia-alba", "cortex-cerebri"]);
}

/** Spalt zwischen Gehirn und Knochen in Bildpunkten (übertrieben): so weit kann es rutschen. */
export const SPIEL = 6;

const KB = 180, KH = 190, BREIT = 100, LINKS = 52, OBEN = 21;
const RGB = Object.fromEntries(Object.entries(rampen).flatMap(([, r]) => r.map((h, ton) => [parseInt(h.slice(1), 16), ton])));
type Punktfarbe = { teil: string; stoff: Rampenname; ton: number };

const verkleinert = new WeakMap<PixelBild, (Punktfarbe | null)[]>();
/**
 * Das Gehirn von links, auf Kopfgröße verkleinert und an seinen Platz gesetzt: je Zelle die häufigste Farbe,
 * alle Lappen in der natürlichen Farbe, ringsum dunkel umrandet.
 */
function kleinesHirn(hirn: PixelBild): (Punktfarbe | null)[] {
  let aus = verkleinert.get(hirn);
  if (aus) return aus;
  const spalte = (i: number) => i % hirn.breite;
  const voll = [...hirn.ids.keys()].filter(i => hirn.ids[i]);
  const x0 = Math.min(...voll.map(spalte)), x1 = Math.max(...voll.map(spalte)) + 1, y0 = Math.floor(voll[0] / hirn.breite);
  const mass = (x1 - x0) / BREIT;
  const zellenFarben = new Map<number, Map<string, number>>();
  for (const i of voll) {
    const x = LINKS + Math.floor((spalte(i) - x0) / mass), y = OBEN + Math.floor((Math.floor(i / hirn.breite) - y0) / mass);
    const teil = hirn.teile[hirn.ids[i] - 1].teil, f = hirn.farben;
    const art = teil === "cerebellum" ? "cerebellum" : teil === "medulla-oblongata" || teil === "pons" ? "medulla-oblongata" : "cortex-cerebri";
    const schluessel = `${art} ${RGB[(f[i * 4] << 16) | (f[i * 4 + 1] << 8) | f[i * 4 + 2]] ?? 2}`;
    let z = zellenFarben.get(y * KB + x);
    if (!z) zellenFarben.set(y * KB + x, z = new Map());
    z.set(schluessel, (z.get(schluessel) ?? 0) + 1);
  }
  aus = new Array(KB * KH).fill(null);
  for (const [i, z] of zellenFarben) {
    const alle = [...z].sort((a, b) => b[1] - a[1]), summe = alle.reduce((n, e) => n + e[1], 0);
    if (summe < (mass * mass) / 2) continue;
    const dunkel = alle.filter(e => e[0].endsWith(" 0")).reduce((n, e) => n + e[1], 0) > summe * 0.3;
    const [teil, ton] = alle[0][0].split(" ");
    const stoff: Rampenname = teil === "cerebellum" ? "kleinhirn" : teil === "medulla-oblongata" ? "hirnstamm" : "gehirn";
    aus[i] = { teil, stoff, ton: dunkel ? 0 : Math.min(+ton, 4) };
  }
  const rand = aus.flatMap((p, i) => (p && [i - 1, i + 1, i - KB, i + KB].some(n => !aus![n]) ? [i] : []));
  for (const i of rand) aus[i] = { ...aus[i]!, ton: 0 };
  verkleinert.set(hirn, aus);
  return aus;
}

/** Abstand jedes Punkts zum nächsten Punkt der Menge (zwei Durchgänge, gut genug für runde Ränder). */
function abstand(drin: (i: number) => boolean): Float32Array {
  const d = Float32Array.from({ length: KB * KH }, (_, i) => (drin(i) ? 0 : 999));
  for (const s of [1, -1]) {
    for (let k = 0; k < d.length; k++) {
      const i = s > 0 ? k : d.length - 1 - k;
      for (const [o, w] of [[1, 1], [KB, 1], [KB + 1, 1.41], [KB - 1, 1.41]]) {
        const v = d[i - s * o] + w;
        if (v < d[i]) d[i] = v;
      }
    }
  }
  return d;
}

const hoehlen = new WeakMap<PixelBild, { hoehle: Uint8Array; weg: Float32Array }>();
/** Die Schädelhöhle folgt dem Gehirn mit etwas Abstand; `weg` ist der Abstand jedes Punkts zu ihr. */
function schaedel(hirn: PixelBild) {
  let s = hoehlen.get(hirn);
  if (s) return s;
  const klein = kleinesHirn(hirn);
  const nah = abstand(i => !!klein[i] && klein[i]!.teil !== "medulla-oblongata");
  // erst weit aufblasen, dann zurücknehmen: So werden die Buchten zwischen den Lappen rund.
  const fern = abstand(i => nah[i] > SPIEL + 9);
  const hoehle = Uint8Array.from(nah, (_, i) => (fern[i] > 9 ? 1 : 0));
  hoehlen.set(hirn, s = { hoehle, weg: abstand(i => hoehle[i] === 1) });
  return s;
}

const leere = new WeakMap<PixelBild, Map<boolean, PixelBild>>();
/** Alles, was stillsteht: Kopf, Schädel, Gesicht und gegebenenfalls das Hirnwasser. Wird nur einmal gezeichnet. */
function ohneHirn(bild: PixelBild, mitWasser: boolean): PixelBild {
  let je = leere.get(bild);
  if (!je) leere.set(bild, je = new Map());
  let fertig = je.get(mitWasser);
  if (fertig) return fertig;
  const m = new Maler(KB, KH, 1, 0, 0);
  const { hoehle, weg } = schaedel(bild);
  const haut = flaeche([[96, 2], [66, 6], [46, 19], [36, 40], [34, 60], [38, 73], [30, 84], [17, 98], [20, 103], [33, 106], [30, 114], [35, 118],
    [31, 123], [37, 130], [34, 141], [39, 150], [52, 154], [74, 154], [84, 162], [84, 200], [146, 200], [145, 150], [150, 128], [165, 108], [174, 78], [170, 46], [152, 19], [126, 5]]);
  const nase = flaeche([[27, 95], [39, 84], [58, 82], [76, 89], [84, 99], [62, 102], [43, 101]]);
  const gaumen = band([[33, 110, 1.6], [46, 107, 2.2], [66, 107, 1.8], [76, 110, 1]]);
  const zunge = flaeche([[40, 120], [50, 114], [68, 113], [80, 122], [82, 140], [70, 134], [52, 128]]);
  const mund = flaeche([[34, 118], [46, 112], [70, 111], [84, 120], [82, 126], [68, 115], [50, 116], [38, 121]]);
  const kiefer = band([[41, 134, 4], [43, 143, 4.5], [56, 147, 2.5]]);
  const wirbel = [120, 137, 154, 171, 188].map(y => flaeche([[99, y], [112, y + 1], [113, y + 11], [100, y + 12]]));

  m.male((x, y, i, j) => {
    const k = j * KB + i;
    if (hoehle[k]) return mitWasser && setze("liquor-cerebrospinalis", "liquor", klemme(0.55 - (y - 40) * 0.002 + 0.2 * straehnen(x, y, 3, 9, 4)), 1);
    if (!haut(x, y)) return false;
    const rand = T.rand, nx = T.nx, ny = T.ny;
    zellen(x, y, 4);
    if (weg[k] <= 6) return setze("calvaria", "knochen", weg[k] < 1.6 || weg[k] > 4.5 ? 0.75 : Z.d1 < 1.2 ? 0.2 : 0.55, 5);
    // kurze Haare oben und hinten
    if (rand < 5 && y < 122 && x > 40 && (x > 100 || y < 24)) return setze("integumentum-capitis", "haar", 0.4 + 0.35 * straehnen(x + y, x - y, 2, 5, 2), 4);
    const gesicht = (stoff: Rampenname, h: number) => setze("integumentum-capitis", stoff, h, 4);
    if (nase(x, y)) return gesicht("muskel", T.rand < 2 ? 0.65 : 0.38);
    if (gaumen(x, y) || kiefer(x, y)) return gesicht("knochen", 0.65 - 0.2 * T.v);
    if (mund(x, y)) return gesicht("muskel", 0.08);
    if (zunge(x, y)) return gesicht("zunge", 0.55);
    if (wirbel.some(w => w(x, y))) return gesicht("knochen", Z.d1 < 1.2 ? 0.4 : 0.65);
    // Lippen und sonst das Gesicht in einem ruhigen Ton
    if (x < 38 && y > 111 && y < 126) return gesicht("muskel", y < 118 ? 0.55 : y < 119.5 ? 0.05 : 0.7);
    return gesicht("haut", klemme(0.66 + (-0.5 * nx - 0.6 * ny) * klemme(1 - rand / 7) * 0.4));
  });
  je.set(mitWasser, fertig = m.fertig());
  return fertig;
}

/**
 * Kopf im Schnitt durch die Mitte, Blick nach links. `bild` ist das Gehirn von links; `lage` −1…1 verschiebt
 * es, 1 heißt: Ohne Hirnwasser stößt es vorn an den Knochen.
 */
export function zeichneKopf(bild: PixelBild, mitWasser: boolean, lage: number): PixelBild {
  const grund = ohneHirn(bild, mitWasser);
  const klein = kleinesHirn(bild), { hoehle } = schaedel(bild);
  const ids = grund.ids.slice(), farben = grund.farben.slice(), teile = [...grund.teile];
  const nummer = (teil: string) => teile.findIndex(t => t.teil === teil) + 1 || teile.push({ teil });
  const male = (i: number, teil: string, stoff: Rampenname, ton: number) => {
    ids[i] = nummer(teil);
    tupfe(farben, i, stoff, ton);
  };
  // Ohne Wasser liegt das Gehirn unten auf der Schädelbasis auf.
  const dx = Math.round(-lage * SPIEL), dy = mitWasser ? 0 : SPIEL - 1;

  // Das Rückenmark hängt oben am Gehirn und läuft unten fest durch den Hals.
  const unten = klein.reduce((n, p, i) => (p?.teil === "medulla-oblongata" ? i : n), 0), ux = (unten % KB) - 3, uy = Math.floor(unten / KB);
  const mark = band([[ux + dx, uy + dy - 4, 4], [ux + 1, uy + 14, 3.6], [122, 150, 3.4], [121, 192, 3.4]]);
  for (let y = uy - 8; y < KH; y++) for (let x = ux - 14; x < 132; x++) {
    if (mark(x + 0.5, y + 0.5)) male(y * KB + x, "medulla-oblongata", "hirnstamm", Math.abs(T.v) > 0.7 ? 0 : T.v > 0 ? 4 : 3);
  }

  // Das Gehirn genau in seinen Farben, wie im ersten Blatt
  let vorn = KB * KH;
  klein.forEach((p, k) => {
    const i = k + dy * KB + dx;
    if (!p || !(hoehle[i] || p.teil === "medulla-oblongata")) return;
    male(i, p.teil, p.stoff, p.ton);
    if (p.teil === "cortex-cerebri" && (vorn === KB * KH || i % KB < vorn % KB)) vorn = i;
  });
  // Stoßstelle: ein kleiner Stern, wo das Gehirn an den Knochen kommt
  if (!mitWasser && lage > 0.97) {
    for (let k = -6; k <= 6; k++) for (const [ax, ay] of [[1, 0], [0, 1], [0.6, 0.6], [0.6, -0.6]]) {
      if (ax === 0.6 && Math.abs(k) > 4) continue;
      const i = Math.floor(vorn / KB + ay * k) * KB + Math.round((vorn % KB) - 1 + ax * k);
      farben.set([255, Math.abs(k) < 3 ? 255 : 214, Math.abs(k) < 3 ? 220 : 70, 255], i * 4);
    }
  }
  return ohneRand({ breite: KB, hoehe: KH, ids, teile, farben }, 10);
}

/** Schneidet links den leeren Streifen ab. */
function ohneRand(b: PixelBild, links: number): PixelBild {
  const breite = b.breite - links, ids = new Uint16Array(breite * b.hoehe), farben = new Uint8ClampedArray(breite * b.hoehe * 4);
  for (let y = 0; y < b.hoehe; y++) {
    const von = y * b.breite + links;
    ids.set(b.ids.subarray(von, von + breite), y * breite);
    farben.set(b.farben.subarray(von * 4, (von + breite) * 4), y * breite * 4);
  }
  return { breite, hoehe: b.hoehe, ids, teile: b.teile, farben };
}
