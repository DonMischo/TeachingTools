/**
 * Querschnitt durch den Schneckengang mit dem Corti-Organ. Alle Maße in Bildpunkten.
 * Die Basilarmembran und alles darauf schwingt (links am Knochen fest), die Deckmembran dreht um
 * einen anderen Punkt: Dazwischen werden die Sinneshärchen geschert.
 */
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import { fluessig, knochen } from "./schnecke";
import type { Rampenname } from "../stil";
import type { PixelBild } from "../typen";

const weich = (t: number) => { const k = klemme(t); return k * k * (3 - 2 * k); };
/** Anteil des Ausschlags an der Stelle x: Basilarmembran (außen am Spiralband wieder fest) und Deckmembran. */
const fBasis = (x: number) => (x < 240 ? weich((x - 112) / 100) : weich((278 - x) / 38));
const fDeck = (x: number) => weich((x - 100) / 110);

/** Runder Körper: Rand zum Licht hin heller, abgewandt dunkler. Nach einem Treffer von flaeche(). */
const rund = (grund: number, weit = 5) => grund + 0.36 * klemme(1 - T.rand / weit) * (-0.6 * T.nx - 0.75 * T.ny);

function kern(teil: string, stoff: Rampenname, x: number, y: number, cx: number, cy: number, rx: number, ry: number): boolean {
  const q = Math.hypot((x - cx) / rx, (y - cy) / ry);
  if (q > 1) return false;
  const punkt = Math.hypot(x - cx + 1, y - cy + 1) < 1.2;
  return setze(teil, stoff, punkt ? 0.75 : q > 0.7 ? 0.02 : 0.2, 3);
}

/** Äußere Haarzellen: Mitte oben; unten um 4 nach außen geneigt. */
const AHZ = [191, 207, 223], OBEN = 127;

let feld: Float32Array | null = null;
/** Der Gang ändert sich nie: je Bildpunkt einmal den Abstand zur Wand merken, außerhalb −1. */
function wand() {
  if (feld) return feld;
  const lumen = flaeche([[66, 96], [72, 56], [102, 21], [170, 6], [250, 13], [299, 56], [313, 122], [296, 186], [236, 231], [160, 236], [100, 216], [70, 180], [61, 122]]);
  return (feld = Float32Array.from({ length: 320 * 240 }, (_, i) => (lumen((i % 320) + 0.5, Math.floor(i / 320) + 0.5) ? T.rand : -1)));
}

export function zeichneCorti({ auslenkung, haare, kanaele }: { auslenkung: number; haare: "gesund" | "geschaedigt"; kanaele: boolean }): PixelBild {
  const a = klemme(auslenkung, -1, 1), krank = haare === "geschaedigt", offen = kanaele && a > 0.2;
  const m = new Maler(320, 240, 1, 0, 0);
  const abstand = wand();
  const imGang = (x: number, y: number) => x >= 0 && y >= 0 && x < 320 && y < 240 && abstand[Math.floor(y) * 320 + Math.floor(x)] >= 0;

  const lamina = flaeche([[40, 152], [84, 152], [114, 162], [117, 167], [112, 173], [88, 178], [60, 184], [40, 184]]);
  const limbus = flaeche([[64, 152], [72, 132], [88, 119], [108, 117], [114, 123], [103, 130], [101, 140], [114, 148], [114, 163], [90, 156]]);
  const innen = flaeche([[111, 150], [120, 143], [126, 133], [129, 128], [155, 128], [155, 164], [112, 164]]);
  const ihz = flaeche([[129, 127], [143, 127], [143, 135], [149, 143], [148, 151], [139, 156], [128, 153], [123, 145], [128, 135]]);
  const pfeilerI = band([[153, 164, 5], [156, 148, 3], [162, 134, 3.5], [167, 130, 3]], false);
  const pfeilerA = band([[182, 164, 5], [179, 148, 3], [174, 134, 3.5], [167, 130, 3]], false);
  const kopfplatte = flaeche([[153, 127], [184, 127], [183, 132], [154, 132]], false);
  const tunnel = flaeche([[153, 164], [162, 131], [173, 131], [183, 164]], false);
  const deiters = flaeche([[182, 127], [233, 127], [236, 164], [180, 164]], false);
  const hensen = flaeche([[231, 127], [241, 129], [250, 139], [262, 156], [270, 164], [233, 164]]);
  const zellenA = AHZ.map((c, k) => (krank && k > 0
    ? flaeche([[c - 4, OBEN], [c + 4, OBEN], [c + 2, 133], [c + 6, 139], [c + 4, 145], [c + 1, 148], [c - 1, 141], [c + 1, 134]])
    : flaeche([[c - 6.4, OBEN], [c + 6.4, OBEN], [c + 9.4, 145], [c + 6.6, 150], [c + 0.2, 149], [c - 4.4, 143]])));
  const deck = band([[99, 122, 4], [120, 115, 5], [145, 110, 6.5], [178, 108, 7], [208, 108.5, 7], [228, 111, 5.5], [240, 116, 2]]);
  const reissner = band([[92, 121, 2.2], [150, 87, 1.8], [210, 56, 1.8], [272, 28, 2.6]], false);
  const reissnerY = (x: number) => (x < 92 ? 121 : x > 272 ? 28 : 121 - ((x - 92) * 93) / 180);
  const stria = band([[266, 34, 6], [283, 52, 10], [293, 80, 12], [295, 112, 11], [288, 138, 8], [282, 146, 3]]);
  const band_ = flaeche([[252, 10], [305, 52], [320, 122], [304, 188], [280, 198], [272, 172], [264, 167], [274, 158], [282, 140], [286, 100], [274, 58], [256, 30]]);
  const stamm = band([[46, 186, 10], [30, 204, 9], [14, 222, 9], [-4, 244, 10]]);
  const zweig = band([[48, 178, 8], [66, 169, 5.5], [86, 166, 4], [104, 167, 3], [116, 167, 2]]);
  const zurIhz = band([[112, 167, 1.6], [122, 165, 1.3], [131, 159, 1.3], [135, 154, 1.3]]);
  const zurAhz = band([[114, 167, 1.3], [134, 162, 1.1], [152, 154, 1.1], [168, 151, 1.1], [180, 155, 1.1], [190, 157, 1.1], [208, 156, 1.1], [227, 152, 1.1], [228, 147, 1.1]]);
  const ganglion = flaeche([[18, 182], [28, 163], [48, 158], [66, 169], [70, 190], [56, 208], [32, 207]]);

  const gestreift = (teil: string, stoff: Rampenname, h: number, z: number, saat: number) =>
    setze(teil, stoff, h + 0.34 * straehnen(T.s, T.quer, 2, 11, saat), z);

  /** Das schwingende Organ, abgefragt in Ruhelage. */
  function organ(x: number, y: number): boolean {
    if (zurIhz(x, y)) return setze("nervus-cochlearis", "nerv", 0.6, 4);
    // äußere Haarzellen
    for (let k = 0; k < 3; k++) {
      if (!zellenA[k](x, y)) continue;
      const c = AHZ[k];
      if (krank && k > 0) {
        zellen(x, y, 3);
        if (Math.hypot((x - c - 3) / 2, (y - 140) / 3) < 1) return setze("cellulae-pilosae-externae", "sehne", 0.05, 3);
        return setze("cellulae-pilosae-externae", "sehne", rund(Z.d1 < 1 ? 0.2 : 0.48, 3), 3);
      }
      if (kern("cellulae-pilosae-externae", "iris-gruen", x, y, c + 3, 142, 3.6, 4)) return true;
      if (y < OBEN + 2.5) return setze("cellulae-pilosae-externae", "iris-gruen", 0.25, 4);
      zellen(x, y, 3.5);
      return setze("cellulae-pilosae-externae", "iris-gruen", rund(0.62, 4) + (Z.d1 < 0.9 ? -0.16 : 0), 3);
    }
    if (ihz(x, y)) {
      if (kern("cellula-pilosa-interna", "netzhaut", x, y, 136, 145, 5, 5.5)) return true;
      if (y < OBEN + 2.5) return setze("cellula-pilosa-interna", "netzhaut", 0.25, 4);
      zellen(x, y, 3.5);
      return setze("cellula-pilosa-interna", "netzhaut", rund(0.6, 6) + (Z.d1 < 0.9 ? -0.16 : 0) + (offen ? 0.2 : 0), 3);
    }
    if (kopfplatte(x, y)) return setze("cellulae-sustentantes", "druese", y < 129 ? 0.8 : 0.4, 3);
    if (pfeilerI(x, y) || pfeilerA(x, y)) {
      if (kern("cellulae-sustentantes", "druese", x, y, x < 168 ? 154.5 : 180.5, 160, 3.6, 2.8)) return true;
      return gestreift("cellulae-sustentantes", "druese", 0.45 + 0.35 * licht(T.nx * T.v, T.ny * T.v, 0.6), 3, 41);
    }
    if (zurAhz(x, y)) return setze("nervus-cochlearis", "nerv", 0.6, 3);
    if (tunnel(x, y)) return fluessig("cuniculus-internus", x, y, 0.28);
    if (deiters(x, y)) {
      for (const c of AHZ) if (kern("cellulae-sustentantes", "druese", x, y, c + 3, 157.5, 4, 3.4)) return true;
      // schlanke Fortsätze der Deiters-Zellen zwischen den Haarzellen bis zur Oberfläche
      const fach = (((x - 199 - (y - 127) * 0.14) % 16) + 16) % 16;
      if (y < 130) return setze("cellulae-sustentantes", "druese", y < 129 ? 0.75 : 0.4, 2);
      if (y >= 150) return setze("cellulae-sustentantes", "druese", fach < 1.3 ? 0.18 : 0.72 - 0.02 * fach, 2);
      if (fach < 4) return setze("cellulae-sustentantes", "druese", fach < 2 ? 0.7 : 0.42, 2);
      return fluessig("cuniculus-internus", x, y, 0.34);
    }
    if (hensen(x, y)) {
      zellen(x, y * 0.6, 7);
      if (Z.d1 < 1.8) return setze("cellulae-sustentantes", "druese", 0.12, 2);
      return setze("cellulae-sustentantes", "druese", rund(Z.d2 - Z.d1 < 1 ? 0.3 : 0.65 - 0.05 * Z.dx), 2);
    }
    if (innen(x, y)) {
      zellen(x * 1.4 + 0.5 * y, y * 0.55, 6);
      if (Z.d1 < 1.6) return setze("cellulae-sustentantes", "druese", 0.12, 2);
      return setze("cellulae-sustentantes", "druese", rund(Z.d2 - Z.d1 < 1 ? 0.3 : 0.66 - 0.05 * Z.dx), 2);
    }
    if (y >= 163 && y < 171 && x >= 112 && x < 276) {
      return setze("lamina-basilaris", "knochen", y < 165 ? 0.85 : y >= 169 ? 0.15 : 0.35 + 0.6 * straehnen(x, y, 3, 14, 7), 4);
    }
    return false;
  }

  m.male((x, y) => {
    const dy = a * 8 * fBasis(x);
    // Knochen und Nerv links liegen fest
    if (ganglion(x, y)) return ganglienZellen(x, y);
    if (zweig(x, y) && x < 113) return gestreift("nervus-cochlearis", "nerv", 0.35 + 0.45 * licht(T.nx * T.v, T.ny * T.v, 0.6), 4, 3);
    if (x > 110 && x < 280 && organ(x, y + dy)) return true;
    if (deck(x, y + a * 8 * fDeck(x))) {
      const r = licht(T.nx * T.v, T.ny * T.v, Math.sqrt(klemme(1 - T.v * T.v)));
      return setze("membrana-tectoria", "knorpel", 0.12 + 0.55 * r + 0.45 * straehnen(T.s, T.quer, 2, 9, 11), 5);
    }
    if (limbus(x, y)) {
      zellen(x, y, 5);
      return setze("os-temporale", "sehne", Z.d1 < 1.3 ? 0.2 : rund(0.55), 4);
    }
    if (reissner(x, y)) {
      return setze("membrana-vestibularis", "bindehaut", Math.floor(T.s / 5) % 2 && T.v > 0 ? 0.35 : T.v < 0 ? 0.8 : 0.55, 3);
    }
    if (lamina(x, y)) return knochen("os-temporale", x, y, T.rand);
    if (stamm(x, y)) return gestreift("nervus-cochlearis", "nerv", 0.3 + 0.5 * licht(T.nx * T.v, T.ny * T.v, 0.6), 4, 9);
    if (!imGang(x, y)) return knochenWand(x, y);
    const wandAbstand = abstand[Math.floor(y) * 320 + Math.floor(x)];
    // zur Wand hin dunkler: so wirken die Gänge rund
    const tief = 0.3 * klemme(1 - wandAbstand / 22) * (x + y > 250 ? 1 : 0.4);
    if (stria(x, y)) {
      zellen(x, y, 8);
      const g = 1.4 + 1.6 * Z.h;
      if (Z.d1 < g) return setze("stria-vascularis", "arterie", Z.d1 < g - 1 ? 0.2 : 0.65, 4);
      zellen(x, y, 4);
      return setze("stria-vascularis", "ziliar", (Z.d2 - Z.d1 < 0.8 ? 0.35 : 0.65) - 0.05 * Z.dx - 0.12 * T.v, 3);
    }
    if (band_(x, y)) {
      zellen(x, y, 7);
      const faser = straehnen(y + 0.6 * x, x - 0.6 * y, 2.2, 10, 13);
      return setze("ligamentum-spirale", "sehne", Z.d1 < 1.1 ? 0.15 : rund(0.55, 8) + 0.34 * faser, 3);
    }
    if (y < (x < 92 ? 146 : reissnerY(x))) return fluessig("scala-vestibuli", x, y, 0.68 - tief);
    if (x > 112 ? y < 167 - dy : y < 167) return fluessig("ductus-cochlearis", x, y, 0.66 - 0.0004 * x, "glaskoerper");
    return fluessig("scala-tympani", x, y, 0.58 - tief);
  });

  function ganglienZellen(x: number, y: number): boolean {
    zellen(x, y, 10);
    if (Z.d1 < 1.7) return setze("ganglion-spirale", "haar", 0.3, 3);
    if (Z.d1 < 4.6) return setze("ganglion-spirale", "nerv", 0.74 - 0.07 * (Z.dx + Z.dy), 3);
    return setze("ganglion-spirale", "nerv", Z.d1 < 5.6 ? 0.08 : 0.28 + 0.2 * straehnen(x + y, x - y, 2, 6, 5), 3);
  }

  /** Knochen ringsum, mit dichter Rinde zum Gang hin. */
  function knochenWand(x: number, y: number): boolean {
    let nah = 99;
    for (const [dx, dy] of [[5, 0], [-5, 0], [0, 5], [0, -5], [3.5, 3.5], [-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5]]) {
      if (imGang(x + dx, y + dy)) nah = 2;
    }
    return knochen("os-temporale", x, y, nah);
  }

  haerchen(m, a, krank, offen);
  return m.fertig();
}

/** Treppenförmige Bündel: vier Härchen, das längste außen (rechts). */
function haerchen(m: Maler, a: number, krank: boolean, offen: boolean) {
  const winkel = (a * 35 * Math.PI) / 180;
  const strich = (x0: number, y0: number, x1: number, y1: number, hell: number) =>
    m.linie([[x0, y0], [x1, y1]], "stereocilia", "iris-braun", hell);
  const spitzen: [number, number][] = [];
  [136, ...AHZ].forEach((cx, k) => {
    const fuss = OBEN - a * 8 * fBasis(cx) - 0.5;
    if (krank) {
      // liegend, abgeknickt, lückenhaft
      const y = fuss - (k >= 2 ? -1.5 : 0.5);
      if (k !== 2) { strich(cx - 5, y, cx - 5, y - 4, 0.05); strich(cx - 4, y, cx - 4, y - 4, 0.3); }
      strich(cx - 3, y - 1, cx + 3 + 2 * zufall(k), y - 2 - 2 * zufall(k, 1), 0.02);
      strich(cx - 3, y, cx + 3 + 2 * zufall(k), y - 1 - 2 * zufall(k, 1), 0.3);
      if (k < 2) strich(cx + 2, y, cx + 9, y - 1, 0.05);
      if (k !== 3) { strich(cx + 4, y, cx + 4, y - 3, 0.05); strich(cx + 4, y - 3, cx + 7, y - 2, 0.3); }
      return;
    }
    for (let h = 0; h < 4; h++) {
      const x = cx - 6 + h * 4, lang = 6 + h * 2;
      const sx = x + Math.sin(winkel) * lang, sy = fuss - Math.cos(winkel) * lang;
      strich(x, fuss, sx, sy, 0.02);
      strich(x + 1, fuss, sx + 1, sy, 0.3);
      spitzen.push([sx, sy]);
    }
  });
  if (!offen) return;
  spitzen.forEach(([x, y], k) => {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) m.tupf(x + dx, y + dy, "gelberfleck", 1);
    // ein paar Ionen strömen von außen auf die Öffnung zu
    if (k % 2) return;
    for (const [dx, dy] of [[-2, -3], [3, -5]]) {
      const ix = x + dx + 2 * zufall(k, dx), iy = y + dy;
      m.tupf(ix, iy, "iris-gruen", 0.8); m.tupf(ix + 1, iy, "iris-gruen", 0.6);
      m.tupf(ix, iy + 1, "iris-gruen", 0.6); m.tupf(ix + 1, iy + 1, "iris-gruen", 0.2);
    }
  });
}
