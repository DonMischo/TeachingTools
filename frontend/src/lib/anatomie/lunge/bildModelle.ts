/**
 * Zwei kleine Bilder zum Blatt »Atmen«: der Brustkorb von der Seite (vorn ist rechts)
 * und das Modell mit Glasglocke, zwei Luftballons und Gummihaut.
 */
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z } from "../auge/formen";
import type { PixelBild } from "../typen";
import { ohneUmriss, verlauf } from "./bildBrustkorb";

const rund = (hell = 0.5) => hell - 0.34 * T.v * (T.nx + T.ny > 0 ? 1 : -1) - 0.18 * T.v * T.v;

/** `z` Zwerchfell, `r` Rippen, je 0 … 1. Die Rippen drehen sich an der Wirbelsäule, vorn steigen sie. */
export function zeichneSeite({ z, r }: { z: number; r: number }): PixelBild {
  const wirbelX = (y: number) => verlauf([[0, 46], [40, 34], [90, 28], [150, 34], [196, 46]], y);
  const hoch = 13 * r, vor = 9 * r;
  const rippen = Array.from({ length: 7 }, (_, k) => {
    const y = 38 + k * 17, x = wirbelX(y) + 5;
    const lang = [52, 68, 78, 86, 89, 84, 72][k];
    return band([[x, y, 3], [x + lang * 0.35 + vor * 0.3, y + 3 - hoch * 0.3, 3.2], [x + lang * 0.72 + vor * 0.7, y + 17 - hoch * 0.7, 3], [x + lang + vor, y + 29 - hoch, 2.6]]);
  });
  const brustbein = band([[93 + vor, 62 - hoch, 4], [112 + vor, 92 - hoch, 4.6], [124 + vor, 122 - hoch, 4], [126 + vor, 140 - hoch, 2.4]]);
  const fell = [[36, 184], [52, 160 + 8 * z], [78, 142 + 20 * z], [104, 146 + 19 * z], [124 + vor, 162 + 8 * z - 3 * r]];
  const oben = (x: number) => verlauf(fell, x);
  const zwerch = band(fell.map(([x, y]) => [x, y, 3.2]));
  const lunge = flaeche([[50, 24], [68, 30], [92 + vor, 58 - hoch], [116 + vor, 100 - hoch], [126 + vor, 150 - hoch / 2], [122, 220], [40, 220], [34, 150], [34, 90], [40, 42]]);
  const rumpf = flaeche([[50, -4], [84, -4], [84, 24], [112 + vor, 46 - hoch / 2], [134 + vor, 90 - hoch], [140 + vor, 130 - hoch / 2], [136 + 7 * z, 190], [134, 224], [14, 224], [18, 140], [12, 80], [24, 34], [48, 18]]);

  const m = new Maler(160, 220, 1, 0, 0);
  m.male((x, y) => {
    // Wirbelsäule: Brustwirbel mit Bandscheiben
    const dx = x - wirbelX(y);
    if (y > 16 && y < 208 && Math.abs(dx) < 7) {
      const teil = (y - 4) % 15.5;
      if (teil < 3) return setze("discus-intervertebralis", "knorpel", 0.6 - dx / 20, 4);
      return setze(`vertebra-t${Math.max(1, Math.min(12, Math.floor((y - 4) / 15.5)))}`, "knochen", 0.6 - dx / 18 - (teil > 13.5 ? 0.2 : 0), 4);
    }
    if (brustbein(x, y)) return setze("sternum", "knochen", rund(0.66), 6);
    for (let k = 0; k < rippen.length; k++) if (rippen[k](x, y)) return setze(`costa-${k + 2}`, "knochen", rund(0.62), 5);
    if (zwerch(x, y)) return setze("diaphragma", "muskel", rund(0.55) + 0.3 * straehnen(T.s, T.quer, 8, 2, 4), 4);
    if (y < oben(x) && lunge(x, y)) {
      zellen(x, y, 7);
      return setze("pulmo", "lunge", 0.5 + klemme(1 - T.rand / 14) * (-0.3 * T.nx - 0.4 * T.ny - 0.15) + (Z.d2 - Z.d1 < 0.9 ? -0.14 : 0), 2);
    }
    if (rumpf(x, y)) return setze("umriss", "pupille", T.rand < 3 ? 1 : 0.6, 1);
    return false;
  });
  return ohneUmriss(m.fertig());
}

/** `v` 0 … 1: wie weit die Gummihaut nach unten gezogen ist. */
export function zeichneBallons({ v }: { v: number }): PixelBild {
  const glas = band([[30, 190, 3.5], [30, 110, 3.5], [36, 74, 3.5], [58, 48, 3.5], [88, 38, 3.5], [88, 20, 3.5]]);
  const glas2 = band([[170, 190, 3.5], [170, 110, 3.5], [164, 74, 3.5], [142, 48, 3.5], [112, 38, 3.5], [112, 20, 3.5]]);
  const innen = flaeche([[30, 188], [30, 110], [36, 74], [58, 48], [88, 38], [100, 38], [112, 38], [142, 48], [164, 74], [170, 110], [170, 188], [100, 188 - 12 + 40 * v]]);
  const stopfen = flaeche([[86, 16], [114, 16], [111, 38], [89, 38]], false);
  const rohr = band([[100, 2, 5], [100, 70, 5]], false);
  const gabel = [band([[100, 68, 4.5], [86, 80, 4], [70, 92, 3.6]]), band([[100, 68, 4.5], [114, 80, 4], [130, 92, 3.6]])];
  const rx = 15 + 13 * v, ry = 19 + 21 * v;
  const haut = band([[29, 190, 4], [64, 186 + 22 * v - 5, 3.6], [100, 188 - 12 + 44 * v, 3.6], [136, 186 + 22 * v - 5, 3.6], [171, 190, 4]]);
  const knopf = band([[100, 190 - 12 + 44 * v, 4], [100, 200 - 12 + 44 * v, 4], [100, 206 - 12 + 44 * v, 8]], false);

  const m = new Maler(200, 240, 1, 0, 0);
  m.male((x, y) => {
    if (rohr(x, y)) return setze("trachea", "knorpel", rund(0.6), 6);
    if (stopfen(x, y)) return setze("modell-glocke", "darm", 0.45 + 0.2 * straehnen(x, y, 2, 4, 2), 5);
    for (const g of gabel) if (g(x, y)) return setze("bronchus-principalis", "knorpel", rund(0.55), 5);
    for (const mx of [68, 132]) {
      const nx = (x - mx) / rx, ny = (y - 91 - ry) / ry, q = nx * nx + ny * ny;
      if (q < 1) {
        const glanz = (nx + 0.4) ** 2 + (ny + 0.45) ** 2 < 0.035 ? 0.5 : 0;
        return setze("pulmo", "arterie", 0.1 + 0.8 * licht(nx * 0.9, ny * 0.9, Math.sqrt(1 - q * 0.85)) + glanz, 4);
      }
      if (Math.abs(x - mx) < 4 && y >= 89 && y < 96) return setze("pulmo", "arterie", 0.3, 4);
    }
    if (haut(x, y)) return setze("diaphragma", "muskel", rund(0.55), 5);
    if (knopf(x, y)) return setze("diaphragma", "muskel", rund(0.4), 5);
    if (glas(x, y) || glas2(x, y)) return setze("modell-glocke", "glaskoerper", rund(0.6), 3);
    if (innen(x, y)) {
      const schein = Math.abs(x - 46 - (y - 110) * 0.03) < 2.5 && y > 70 && y < 170;
      return setze("modell-glocke", "pupille", schein ? 1 : 0.62, 1);
    }
    return false;
  });
  return m.fertig();
}
