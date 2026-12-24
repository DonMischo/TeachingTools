/** Kopf von oben, Nase nach oben. Von oben gesehen liegt das linke Ohr des Menschen auch links im Bild. */
import { flaeche, klemme, licht, Maler, setze, straehnen, zellen, Z, zufall } from "../auge/formen";
import type { PixelBild } from "../typen";

export const OHR_LINKS: [number, number] = [42, 101];
export const OHR_RECHTS: [number, number] = [158, 101];

const MX = 100, MY = 98, RX = 55, RY = 66;

export function zeichneKopf(): PixelBild {
  const m = new Maler(200, 200, 1, 0, 0);
  const nase = flaeche([[91, 40], [95, 25], [98, 18], [102, 18], [105, 25], [109, 40]]);
  m.male((x, y) => {
    const dx = (x - MX) / RX, dy = (y - MY) / RY, q = Math.hypot(dx, dy);
    const wulst = licht(dx * 0.85, dy * 0.85, Math.sqrt(klemme(1 - 0.72 * q * q)));
    if (q <= 1) {
      // Haaransatz: vorn bleibt ein Streifen Stirn frei
      const ansatz = 49 + 0.0075 * (x - MX) ** 2 + 2 * straehnen(x, 0, 4, 1, 61);
      if (y < ansatz) {
        // Brauen schauen von oben knapp hervor
        if (Math.abs(y - 36 - 0.012 * (Math.abs(x - MX) - 18) ** 2) < 1.6 && Math.abs(Math.abs(x - MX) - 19) < 10) return setze("cutis", "haar", 0.3, 5);
        zellen(x, y, 4);
        return setze("cutis", "haut", 0.2 + 0.7 * wulst + (Z.d1 < 0.9 ? -0.1 : 0), 5);
      }
      // Strähnen laufen vom Wirbel am Hinterkopf aus
      const wx = x - 106, wy = y - 122, r = Math.hypot(wx, wy);
      const w = Math.atan2(wy, wx) + r * 0.014;
      const haar = straehnen(r, w * 34, 1.7, 14, 63);
      const glanz = 0.34 * Math.max(0, Math.cos((r - 36) / 11)) * klemme(1 - (x - 78) / 70 - (y - 90) / 90);
      return setze("capilli", "haar", 0.12 + 0.55 * wulst + 0.55 * haar + glanz + (r < 3 ? -0.3 : 0), 5);
    }
    for (const v of [-1, 1]) {
      // Ohrmuschel: von oben schmal, mit umgebogenem Rand
      const ex = (x - (MX + v * 57)) / 8.5 - v * (y - 101) / 60, ey = (y - 101) / 17;
      const e = Math.hypot(ex, ey);
      if (e <= 1) {
        const falte = v * ex < 0.35 && v * ex > -0.25 && Math.abs(ey) < 0.55;
        return setze("auricula", "haut", falte ? 0.22 : e > 0.68 ? 0.8 - 0.2 * ex - 0.15 * ey : 0.45 - 0.2 * ex, 4);
      }
    }
    if (nase(x, y)) return setze("cutis", "haut", 0.72 - 0.035 * (x - MX) + 0.004 * (y - 30), 4);
    // Schultern im T-Shirt
    const sx = (x - MX) / 95, sy = (y - 128 - 0.0011 * (x - MX) ** 2) / (32 + 6 * Math.cos((x - MX) / 34));
    const s = Math.abs(sx) ** 3.4 + Math.abs(sy) ** 2.2;
    if (s <= 1) {
      const kragen = Math.hypot((x - MX) / (RX + 6), (y - MY) / (RY + 6));
      const falte = 0.12 * straehnen(x + 0.3 * y * Math.sign(x - MX), y, 7, 30, 65);
      const naht = Math.abs(Math.abs(x - MX) - 70 - (y - 128) * 0.15) < 0.8 && zufall(Math.floor(y / 3)) > 0.2;
      const h = 0.25 + 0.65 * licht(sx * 0.8, sy * 0.8, Math.sqrt(klemme(1 - 0.7 * s))) + falte + (naht ? -0.2 : 0);
      return setze("cutis", "iris-blau", kragen < 1.03 ? h - 0.3 : kragen < 1.1 ? h + 0.18 : h + (((x + y) % 3 === 0 && zufall(x | 0, y | 0) > 0.6) ? -0.08 : 0), 2);
    }
    return false;
  });
  return m.fertig();
}
