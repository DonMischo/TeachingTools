/**
 * Aufgeschnittener Brustkorb von vorn (die rechte Körperseite liegt links im Bild).
 * `z` senkt und flacht das Zwerchfell ab, `r` hebt die Rippen nach oben außen, je 0 … 1.
 * Koordinaten: u = Abstand von der Körpermitte, y von oben, in Bildpunkten.
 */
import { band, flaeche, klemme, Maler, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import { tupfe } from "../stil";
import type { PixelBild } from "../typen";

export const BREITE = 280, HOEHE = 300;
const MITTE = BREITE / 2;

export function verlauf(tafel: number[][], y: number) {
  let i = 1;
  while (i < tafel.length - 1 && tafel[i][0] < y) i++;
  const [a, b] = [tafel[i - 1], tafel[i]];
  return a[1] + (b[1] - a[1]) * klemme((y - a[0]) / (b[0] - a[0]));
}

const INNEN = [[24, 10], [32, 32], [45, 55], [70, 76], [110, 93], [160, 102], [220, 105], [262, 101], [300, 98]];
const RUMPF = [[0, 26], [22, 29], [34, 62], [44, 100], [58, 120], [80, 128], [140, 126], [220, 121], [300, 126]];
/** Halbe lichte Weite des Brustkorbs: Gehobene Rippen machen ihn unten weiter. */
export const weite = (y: number, r: number) => verlauf(INNEN, y + 6 * r) * (1 + 0.085 * r * klemme((y - 30) / 90));

/** Oberkante des Zwerchfells: [u, y ausgeatmet, Weg nach unten beim Einatmen]. */
const KUPPEL = [[-101, 252, 3], [-92, 224, 10], [-74, 200, 18], [-50, 190, 21], [-26, 196, 18], [-4, 207, 14], [22, 209, 14], [48, 201, 19], [72, 207, 18], [90, 226, 11], [101, 252, 3]];
export function zwerchfell(z: number, r: number) {
  const s = weite(230, r) / weite(230, 0);
  const punkte = KUPPEL.map(([x, y, weg]) => [x * s, y + weg * z - 2 * r * (Math.abs(x) > 90 ? 1 : 0)]);
  return (u: number) => verlauf(punkte, u);
}

/** Lungenflügel als Vieleck; unten reicht es unter das Zwerchfell und wird dort abgeschnitten. */
function fluegel(seite: -1 | 1, z: number, r: number) {
  const wand = (y: number) => [seite * (weite(y, r) - 2.5), y];
  const oben = 32 - 3 * r;
  const lateral = [52, 70, 90, 110, 135, 160, 185, 210, 235, 250].map(wand);
  const rechts = [[-9, 62], [-9, 96], [-13, 122], [-16, 150], [-18, 180 + 8 * z], [-12, 262]];
  // links mit der Herzbucht
  // links: Die Herzbucht entsteht, weil das Herz davor liegt
  const links = [[9, 62], [9, 96], [12, 114], [21, 134 + 3 * z], [34, 154 + 6 * z], [44, 176 + 8 * z], [42, 196 + 9 * z], [44, 262]];
  return flaeche([[seite * 27, oben], [seite * 46, oben + 7], wand(52), ...lateral.slice(1), ...(seite < 0 ? rechts : links).reverse(), [seite * 12, 42]]);
}

const HORIZONTAL = [[-110, 142], [-70, 140], [-40, 146], [0, 150]];
const SCHRAEG_R = [[-110, 136], [-92, 160], [-70, 182], [-45, 202], [-20, 222]];
/** Linker schräger Spalt: ab hier (nach außen) beginnt der Unterlappen. */
const SCHRAEG_L = [[60, 110], [92, 110], [120, 93], [150, 82], [180, 73], [215, 60], [260, 50]];

function lappen(u: number, y: number, z: number) {
  const yr = y - 8 * z;
  if (u < 0) {
    if (yr > verlauf(SCHRAEG_R, u)) return "lobus-inferior-pulmonis";
    return yr > verlauf(HORIZONTAL, u) ? "lobus-medius-pulmonis" : "lobus-superior-pulmonis";
  }
  return yr > 104 && u > verlauf(SCHRAEG_L, yr) ? "lobus-inferior-pulmonis" : "lobus-superior-pulmonis";
}

/** Hauptäste des Bronchienbaums je Seite, vom Hauptbronchus aus. Dorthin strömt auch die Luft. */
export const AESTE: number[][][] = [
  [[-24, 122], [-32, 100], [-40, 72], [-33, 50]], [[-24, 122], [-32, 100], [-54, 88], [-70, 80]], [[-24, 122], [-32, 100], [-52, 106], [-76, 112]],
  [[-24, 122], [-30, 137], [-50, 154], [-76, 160]], [[-24, 122], [-30, 140], [-44, 166], [-60, 186]], [[-24, 122], [-30, 140], [-32, 168], [-30, 188]],
  [[36, 127], [42, 104], [40, 76], [32, 52]], [[36, 127], [42, 104], [58, 88], [68, 76]], [[36, 127], [42, 104], [62, 108], [82, 108]],
  [[36, 127], [52, 140], [72, 142], [88, 148]], [[36, 127], [52, 140], [66, 162], [82, 180]], [[36, 127], [52, 140], [68, 164], [66, 190]],
];

/** Wohin ein Punkt des Baums wandert, wenn sich die Lunge dehnt. */
export const gedehnt = (u: number, y: number, z: number, r: number): [number, number] => {
  const weit = klemme((Math.abs(u) - 12) / 40);
  return [u * (1 + 0.085 * r * weit), y + klemme((y - 100) / 100) * 13 * z - 5 * r * klemme((Math.abs(u) - 20) / 50)];
};

function baum(z: number, r: number) {
  const zweige: ((x: number, y: number) => boolean)[] = [];
  const zweig = (a: number[], w: number, l: number, dick: number, tiefe: number, saat: number) => {
    const b = [a[0] + Math.cos(w) * l, a[1] + Math.sin(w) * l];
    zweige.push(band([[a[0], a[1], dick], [b[0], b[1], dick * 0.7]], false));
    if (tiefe > 0) for (const s of [-1, 1]) zweig(b, w + s * (0.45 + 0.35 * zufall(saat, s + 3)), l * 0.7, dick * 0.7, tiefe - 1, saat * 3 + s);
  };
  AESTE.forEach((ast, n) => {
    const p = ast.map(([u, y]) => gedehnt(u, y, z, r));
    zweige.push(band([[...p[0], 2.6], [...p[1], 2], [...p[2], 1.5], [...p[3], 1]]));
    for (let i = 1; i < p.length; i++) {
      const w = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]);
      if (i === p.length - 1) zweig(p[i], w, 9, 1, 1, n * 17 + i);
      else zweig(p[i], w + (zufall(n, i) < 0.5 ? -1 : 1) * 0.95, 11, 0.9, 1, n * 31 + i);
    }
  });
  return zweige;
}

/** Runde Fläche mit Licht von oben links; `rand` = Abstand zur Kante. */
const gewoelbt = (rand: number, breit: number, hell = 0.56) =>
  hell + klemme(1 - rand / breit) * (-0.34 * T.nx - 0.42 * T.ny - 0.2);

export function zeichneBrustkorb({ z, r }: { z: number; r: number }): PixelBild {
  const lunge = [fluegel(-1, z, r), fluegel(1, z, r)];
  const zweige = baum(z, r);
  const hy = 13 * z;
  const kuppel = zwerchfell(z, r);
  const herz = flaeche([[-12, 130 + hy], [3, 123 + hy], [18, 130 + hy], [36, 150 + hy], [52, 172 + hy], [60, 196 + hy], [50, 210 + hy], [22, 212 + hy], [-8, 205 + hy], [-22, 185 + hy], [-25, 162 + hy]]);
  const luftroehre = band([[0, -4, 8.5], [0, 60, 8], [0, 101, 9]], false);
  const haupt = [
    band([[-2, 99, 7], [-12, 110, 5.5], [-25, 123, 4.5]]),
    band([[2, 99, 6], [14, 108, 4.8], [26, 118, 4.2], [38, 128, 4]]),
  ];
  const leber = flaeche([[-104, 236], [-80, 200], [-45, 194], [-10, 212], [30, 220 ], [14, 236], [-30, 252], [-62, 262], [-96, 266]].map(([u, y]) => [u, y + 15 * z]));
  const magen = flaeche([[34, 216], [56, 208], [78, 220], [82, 244], [68, 264], [38, 270], [22, 260], [42, 250], [44, 232]].map(([u, y]) => [u, y + 15 * z]));
  const dickdarm = band([[-86, 304, 9], [-84, 280, 9], [-50, 275, 8.5], [0, 282, 9], [46, 279, 8.5], [84, 270, 8.5], [88, 304, 9]].map(([u, y, w]) => [u, y + 8 * z, w]));
  const hebung = -7 * r;
  const hohlvene = band([[-17, 70, 6], [-16, 110, 6.5], [-15, 148 + hy, 6]]);
  const aorta = band([[-3, 132 + hy, 8], [-8, 104 + hy / 2, 8], [0, 86, 7.5], [13, 84, 7], [19, 100, 6.5], [18, 135, 6]]);
  const lungenstamm = band([[8, 138 + hy, 8], [13, 117 + hy / 2, 7.5], [26, 114, 4.5], [42, 122, 3.5]]);

  const m = new Maler(BREITE, HOEHE, 1, 0, 0);
  m.male((x, y) => {
    const u = x - MITTE;

    // Luftröhre und Hauptbronchien mit Knorpelspangen
    const roehre = luftroehre(u, y) && y < 104;
    if (roehre || haupt[u < 0 ? 0 : 1](u, y)) {
      const id = roehre ? "trachea" : "bronchus-principalis";
      // aufgeschnitten: außen die Wand mit Knorpelspangen, innen der dunkle Luftweg
      const ring = ((T.s % 6) + 6) % 6 < 3.4;
      if (Math.abs(T.v) < 0.56) return setze(id, "pupille", 0.6 + 0.35 * T.v + (ring ? 0.15 : 0), 5);
      return setze(id, "knorpel", ring ? 0.85 : 0.3, 5);
    }

    if (herz(u, y)) {
      const faser = 0.16 * straehnen(u + y, u - y * 0.6, 2.2, 9, 5);
      return setze("cor", "herz", gewoelbt(T.rand, 16, 0.55) + faser, 4);
    }

    const dy = kuppel(u);
    const rohr = (id: string, stoff: "arterie" | "vene") => setze(id, stoff, 0.6 - 0.34 * Math.abs(T.v) - 0.2 * T.v * (T.nx + T.ny > 0 ? 1 : -1), 1);
    const seite = u < 0 ? 0 : 1;
    if (y < dy - 1 && lunge[seite](u, y)) {
      const rand = Math.min(T.rand, dy - 1 - y);
      const unten = dy - 1 - y < T.rand;
      const licht = unten ? (dy - 1 - y < 7 ? -0.2 * (1 - (dy - 1 - y) / 7) : 0) : klemme(1 - rand / 17) * (-0.34 * T.nx - 0.42 * T.ny - 0.14);
      if (rand > 2 && zweige.some(f => f(u, y))) return setze("arbor-bronchialis", "knorpel", 0.62 - 0.3 * T.v * (T.nx + T.ny), 2);
      const id = lappen(u, y, z);
      zellen(u * (1 - 0.05 * r), y - 6 * z, 7);
      const laeppchen = Z.d2 - Z.d1 < 0.9 ? -0.13 : 0.05 * (Z.h - 0.5) + (Z.d1 < 1.5 ? 0.08 : 0);
      const ton = id === "lobus-medius-pulmonis" ? 0.14 : id === "lobus-inferior-pulmonis" ? -0.14 : 0;
      return setze(id, "lunge", 0.55 + licht + laeppchen + ton, 2);
    }

    if (y < dy - 1) {
      if (lungenstamm(u, y)) return rohr("truncus-pulmonalis", "vene");
      if (aorta(u, y)) return rohr("arcus-aortae", "arterie");
      if (hohlvene(u, y)) return rohr("vena-cava-superior", "vene");
    }

    const innen = weite(y, r), aus = Math.abs(u) - innen;

    // Zwerchfell: Muskel mit sehniger Mitte
    if (y >= dy - 1 && y < dy + 7 && aus < 4) {
      const sehne = u > -30 && u < 40;
      const h = 0.72 - (y - dy) / 12 + 0.4 * straehnen(y - dy, u + (y - dy) * (u < 0 ? -0.6 : 0.6), 2, 14, 9);
      return setze("diaphragma", sehne ? "sehne" : "muskel", h, 5);
    }

    // Brustwand: angeschnittene Rippen, dazwischen die Zwischenrippenmuskeln
    if (y > 37 + hebung && y < 260 + hebung && aus >= 0 && aus < 16) {
      for (let k = 0; k < 9; k++) {
        const ry = 50 + k * 23.5 + hebung;
        if (Math.abs(y - ry) > 9) continue;
        const cx = weite(ry, r) + 8;
        const a = (Math.abs(u) - cx) * 0.9 + (y - ry) * 0.42, b = (y - ry) * 0.9 - (Math.abs(u) - cx) * 0.42;
        const q = (a / 7.6) ** 2 + (b / 5.6) ** 2;
        if (q > 1) continue;
        const nx = ((u < 0 ? cx - Math.abs(u) : Math.abs(u) - cx)) / 8, ny = (y - ry) / 7;
        const mark = q < 0.34;
        return setze(`costa-${k + 2}`, "knochen", mark ? 0.42 + (zufall(x | 0, y | 0) < 0.3 ? -0.2 : 0.1) : 0.72 - 0.32 * (nx + ny), 5);
      }
      const schraeg = (u < 0 ? -u : u) * 0.55 + y;
      const inneres = aus < 6;
      const faser = straehnen(inneres ? Math.abs(u) * 0.55 - y : schraeg, inneres ? schraeg : Math.abs(u) * 0.55 - y, 2.4, 11, 13);
      return setze(inneres ? "musculus-intercostales-interni" : "musculus-intercostales-externi", "muskel", (inneres ? 0.38 : 0.55) + 0.5 * faser, 3);
    }

    // Bauchraum
    const bauch = y > dy + 5 && Math.abs(u) < innen + 8 * z * klemme((y - 240) / 40) + (y > 255 ? 12 : 3);
    if (bauch) {
      if (leber(u, y)) return setze("hepar", "leber", gewoelbt(T.rand, 14, 0.5) + 0.07 * straehnen(u, y, 3, 5, 3), 3);
      if (magen(u, y)) return setze("gaster", "magen", gewoelbt(T.rand, 12), 3);
      if (dickdarm(u, y)) {
        const falte = ((T.s % 13) + 13) % 13 < 1.6 ? -0.3 : 0;
        return setze("intestinum-crassum", "darm", 0.62 - 0.42 * Math.abs(T.v) + falte, 3);
      }
      // Dünndarm: liegende Schlingen
      const reihe = (y - 10 * z + 5 * Math.sin(u / 9) + 2.5 * Math.sin(u / 4.3 + y / 17)) / 12;
      const quer = reihe - Math.floor(reihe);
      if (y > 232 + 15 * z) {
        const knick = Math.abs(Math.sin(u / 23 + Math.floor(reihe) * 2.1)) < 0.1;
        return setze("intestinum-tenue", "duenndarm", quer < 0.13 || knick ? 0.08 : 0.85 - Math.abs(quer - 0.42) * 1.2, 2);
      }
      return setze("cavitas-abdominalis", "magen", 0.05 + 0.12 * straehnen(u + y, u - y, 4, 6, 4), 1);
    }

    // Grauer Umriss des Oberkörpers ohne Einzelheiten
    const rumpf = verlauf(RUMPF, y) + 8 * z * klemme((y - 215) / 50) + 6 * r * klemme((y - 60) / 80);
    if (Math.abs(u - 0) <= rumpf) {
      const drin = y > 36 && aus < 0 && y < dy;
      return setze("umriss", "pupille", drin ? 0.45 : Math.abs(u) > rumpf - 3 ? 1 : 0.82, 1);
    }
    return false;
  });
  return ohneUmriss(m.fertig([], ["arbor-bronchialis"]));
}

/** Der graue Umriss ist nur Hintergrund: Er lässt sich nicht antippen. */
export function ohneUmriss(bild: PixelBild): PixelBild {
  const nr = bild.teile.findIndex(t => t.teil === "umriss") + 1;
  if (nr) bild.ids.forEach((id, i) => { if (id === nr) bild.ids[i] = 0; });
  return bild;
}

/** Wege der Atemluft in Bildpunkten: durch die Luftröhre in die Äste. */
function wege(z: number, r: number) {
  return AESTE.map((ast, n) => {
    const seite = n < 6 ? 0 : 1;
    const punkte = [[0, -4], [0, 98], ...(seite ? [[12, 108]] : [[-11, 110]]), ...ast.map(([u, y]) => gedehnt(u, y, z, r))].map(([u, y]) => [u + MITTE, y]);
    const laengen = punkte.slice(1).map((p, i) => Math.hypot(p[0] - punkte[i][0], p[1] - punkte[i][1]));
    return { punkte, laengen, ganz: laengen.reduce((a, b) => a + b, 0) };
  });
}

/** Luftpunkte: Ihre Lage hängt am Volumen, beim Einatmen wandern sie hinein, beim Ausatmen heraus. */
export function mitLuft(bild: PixelBild, liter: number, z: number, r: number): PixelBild {
  const farben = bild.farben.slice();
  wege(z, r).forEach((w, n) => {
    for (let k = 0; k < 7; k++) {
      let s = (((k / 7 + zufall(n, 5) * 0.14 + liter * 0.55) % 1) + 1) % 1 * w.ganz, i = 0;
      while (i < w.laengen.length - 1 && s > w.laengen[i]) s -= w.laengen[i++];
      const t = s / (w.laengen[i] || 1), a = w.punkte[i], b = w.punkte[i + 1];
      const quer = (zufall(n, k) - 0.5) * (i === 0 ? 11 : 2);
      const x = Math.round(a[0] + (b[0] - a[0]) * t + quer), y = Math.round(a[1] + (b[1] - a[1]) * t);
      // heller Punkt mit dunklem Rand, damit man ihn auch auf den hellen Ästen sieht
      for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) {
        const px = x + dx, py = y + dy, ecke = (dx === -1 || dx === 2) && (dy === -1 || dy === 2);
        const rand = dx === -1 || dx === 2 || dy === -1 || dy === 2;
        if (!ecke && px >= 0 && py >= 0 && px < BREITE && py < HOEHE) tupfe(farben, py * BREITE + px, "liquor", rand ? 0 : dx + dy < 2 ? 5 : 4);
      }
    }
  });
  return { ...bild, farben };
}
