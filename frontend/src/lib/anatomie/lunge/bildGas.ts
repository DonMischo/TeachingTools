/** Die drei Vergrößerungen zum Blatt »Gasaustausch«: Lunge, Bläschentraube, ein Bläschen mit Kapillare. */
import { band, flaeche, klemme, Maler, P, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { verlauf, zeichneBrustkorb } from "./bildBrustkorb";
import { BLAESCHEN, KAPILLARE, kapOben, PLAETZE, type Zustand } from "./diffusion";

export const GB = 320, GH = 230;

/** Stufe 1: rechter und linker Lungenflügel mit Bronchienbaum, aus dem Brustkorbbild geschnitten. */
export function zeichneLungenbaum(): PixelBild {
  const bild = zeichneBrustkorb({ z: 0.5, r: 0.5 });
  const bleibt = /^(trachea|bronchus|arbor|lobus-(superior|medius|inferior)-pulmonis)/;
  const breite = 240, hoehe = 256, x0 = 18;
  const ids = new Uint16Array(breite * hoehe), farben = new Uint8ClampedArray(breite * hoehe * 4);
  for (let y = 0; y < hoehe; y++) for (let x = 0; x < breite; x++) {
    const i = y * bild.breite + x + x0, n = bild.ids[i];
    if (!n || !bleibt.test(bild.teile[n - 1].teil)) continue;
    ids[y * breite + x] = n;
    farben.set(bild.farben.subarray(i * 4, i * 4 + 4), (y * breite + x) * 4);
  }
  return { breite, hoehe, ids, farben, teile: bild.teile };
}

/** Bläschen der Traube: [x, y, Halbmesser], hinten zuerst gezeichnet liegt weiter unten in der Liste. */
const TRAUBE = [
  [150, 122, 27], [190, 142, 29], [120, 152, 25], [160, 172, 30], [208, 100, 24], [232, 134, 25], [222, 176, 27],
  [112, 110, 22], [186, 74, 22], [146, 76, 20], [122, 188, 22], [190, 198, 21], [252, 100, 19], [88, 134, 18],
];

/** Stufe 2: eine Traube aus Lungenbläschen mit Kapillarnetz, links mit, rechts ohne Sauerstoff im Netz. */
export function zeichneTraube(): PixelBild {
  const gang = band([[14, -6, 10], [62, 30, 9], [104, 66, 7.5], [140, 102, 6]]);
  const zweige = [band([[100, 64, 6], [146, 72, 4.5], [186, 76, 3.5]]), band([[100, 64, 6], [92, 100, 4.5], [108, 130, 3.5]])];
  const zu = band([[0, 72, 6], [40, 96, 5.5], [72, 118, 4.5], [96, 140, 3.5]]);
  const ab = band([[320, 196, 7], [284, 186, 6], [256, 168, 5], [234, 150, 3.5]]);

  const m = new Maler(GB, GH, 1, 0, 0);
  m.male((x, y) => {
    const rohr = (id: string, stoff: Rampenname, k = 0.55) => setze(id, stoff, k - 0.34 * T.v * (T.nx + T.ny > 0 ? 1 : -1) - 0.2 * T.v * T.v, 5);
    if (gang(x, y)) return ((T.s % 9) < 3 ? rohr("bronchiolus", "knorpel", 0.75) : rohr("bronchiolus", "knorpel", 0.45));
    if (zu(x, y)) return rohr("vas-capillare", "vene");
    if (ab(x, y)) return rohr("vas-capillare", "arterie");
    for (const g of zweige) if (g(x, y)) return rohr("bronchiolus", "knorpel", 0.6);
    for (const [cx, cy, r] of TRAUBE) {
      const nx = (x - cx) / r, ny = (y - cy) / r, q = nx * nx + ny * ny;
      if (q > 1) continue;
      // Kapillarnetz: die Fugen eines verzerrten Zellenmusters auf der Kugel
      const w = 1 + 0.55 * q;
      zellen(cx + (x - cx) * w + 2 * Math.sin(y / 5), cy + (y - cy) * w + 2 * Math.sin(x / 6), 12);
      const licht = 0.55 - 0.3 * nx - 0.36 * ny - 0.22 * q * q;
      if (Z.d2 - Z.d1 < 2.7) {
        const reich = klemme((x - 90) / 170) + 0.5 * (zufall(Math.floor(x / 9), Math.floor(y / 9)) - 0.5);
        return setze("vas-capillare", reich > 0.5 ? "arterie" : "vene", licht, 3);
      }
      return setze("alveolus", "lunge", licht + 0.12 + ((nx + 0.45) ** 2 + (ny + 0.5) ** 2 < 0.03 ? 0.4 : 0), 3);
    }
    return false;
  });
  return m.fertig();
}

/** Stufe 3 ohne Bewegliches: Bläschen, Wand und Kapillare im Schnitt. */
export function zeichneBlaeschen(): PixelBild {
  const { x: mx, y: my, r } = BLAESCHEN;
  const hals = flaeche([[mx - 26, -8], [mx + 26, -8], [mx + 24, my - r + 9], [mx - 24, my - r + 9]], false);
  const m = new Maler(GB, GH, 1, 0, 0);
  m.male((x, y) => {
    const d = Math.hypot(x - mx, y - my), tief = y - kapOben(x);
    if (tief >= 0 && tief < KAPILLARE.tief) return setze("vas-capillare", "bindehaut", 0.72 - tief / 260 + 0.1 * straehnen(x, y, 3, 8, 2), 2);
    if (tief >= -3 && tief < 0) return setze("paries-alveolaris", "lunge", 0.78, 4);
    if (tief >= KAPILLARE.tief && tief < KAPILLARE.tief + 6) return setze("paries-alveolaris", "lunge", 0.5 + ((x % 37) < 9 ? 0.2 : 0), 4);
    if (d < r || hals(x, y)) return setze("alveolus", "pupille", 0.62 + 0.38 * klemme(d / r - 0.72) / 0.28 * 0.6, 1);
    if (d < r + 5 || flaeche0(x, y)) {
      const kern = Math.abs(Math.sin(Math.atan2(y - my, x - mx) * 4.5)) > 0.97;
      return setze("paries-alveolaris", "lunge", kern ? 0.2 : 0.66 - 0.2 * ((x - mx) + (y - my)) / (r * 2), 4);
    }
    // Nachbarbläschen und Bindegewebe ringsum
    for (const [cx, cy, rr] of [[28, 62, 54], [296, 56, 52], [20, 236, 26], [300, 238, 28], [160, 262, 34]]) {
      const e = Math.hypot(x - cx, y - cy);
      if (e < rr && y < GH) return e > rr - 4 ? setze("paries-alveolaris", "lunge", 0.55, 2) : setze("alveolus", "pupille", 0.45, 1);
    }
    zellen(x, y, 8);
    return setze("umriss", "lunge", Z.d1 < 1.6 ? 0.05 : 0.14 + 0.06 * (P.i % 3 === 0 ? 1 : 0), 1);
  });
  function flaeche0(x: number, y: number) {
    return y < my - r + 16 && Math.abs(x - mx) >= 24 && Math.abs(x - mx) < 30 + klemme((y - 4) / 14) * 10;
  }
  const bild = m.fertig([], []);
  const nr = bild.teile.findIndex(t => t.teil === "umriss") + 1;
  if (nr) bild.ids.forEach((id, i) => { if (id === nr) bild.ids[i] = 0; });
  return bild;
}

function punkt(f: Uint8ClampedArray, x: number, y: number, rampe: Rampenname, stufe: number) {
  if (x >= 0 && y >= 0 && x < GB && y < GH) tupfe(f, y * GB + x, rampe, stufe);
}

/** O₂ hellrot, CO₂ blaugrau: je ein kleiner Kreis mit dunklem Rand. */
function teilchenbild(f: Uint8ClampedArray, x: number, y: number, gas: "o2" | "co2") {
  const [rampe, rand, fl, glanz] = gas === "o2" ? ["arterie", 1, 4, 5] as const : ["lederhaut", 0, 1, 3] as const;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const q = dx * dx + dy * dy;
    if (q > 5) continue;
    punkt(f, x + dx, y + dy, rampe, q >= 4 ? rand : dx === -1 && dy === -1 ? glanz : fl);
  }
}

/** Ein einzelnes Teilchen für die Legende. */
export function punktbild(gas: "o2" | "co2"): PixelBild {
  const farben = new Uint8ClampedArray(GB * GH * 4);
  teilchenbild(farben, 2, 2, gas);
  const klein = new Uint8ClampedArray(5 * 5 * 4);
  for (let y = 0; y < 5; y++) klein.set(farben.subarray(y * GB * 4, y * GB * 4 + 20), y * 20);
  return { breite: 5, hoehe: 5, ids: new Uint16Array(25), teile: [], farben: klein };
}

/** Die bewegten Blutkörperchen und Teilchen auf das stehende Bild setzen. */
export function mitTeilchen(bild: PixelBild, s: Zustand): PixelBild {
  const farben = bild.farben.slice(), ids = bild.ids.slice();
  const teile = [...bild.teile, { teil: "erythrocytus" }], blut = teile.length;
  for (const c of s.zellen) {
    const cx = Math.round(c.x), cy = Math.round(kapOben(c.x) + 20);
    const neigung = verlauf([[0, 0], [98, 0.1], [130, 0.55], [160, 0], [190, -0.55], [222, -0.1], [320, 0]], c.x);
    // Je mehr Sauerstoff gebunden ist, desto heller: mit Raster zwischen den beiden Farben gemischt.
    const hell = c.o2 / PLAETZE;
    for (let dy = -20; dy <= 20; dy++) for (let dx = -20; dx <= 20; dx++) {
      const ex = dx, ey = dy - neigung * dx;
      const q = (ex / 18) ** 2 + (ey / 11) ** 2;
      const x = cx + dx, y = cy + dy;
      if (q > 1 || x < 0 || y < 0 || x >= GB || y >= GH) continue;
      const rot = (((x % 2) * 2 + (y % 2) * 3) % 4) / 4 < hell;
      const delle = (ex / 9) ** 2 + (ey / 5) ** 2 < 1;
      let stufe = delle ? 2 : ey < -3 ? 4 : ey > 5 ? 2 : 3;
      if (delle && ey > 1.5) stufe = 3;
      if (q > 0.8) stufe = 1;
      tupfe(farben, y * GB + x, rot ? "arterie" : "herz", rot ? stufe : Math.max(0, stufe - 1));
      ids[y * GB + x] = blut;
    }
  }
  for (const t of s.teilchen) teilchenbild(farben, Math.round(t.x), Math.round(t.ort === "blut" ? kapOben(t.x) + t.y : t.y), t.gas);
  // Gebundener Sauerstoff sitzt sichtbar am Blutkörperchen.
  for (const c of s.zellen) {
    for (let k = 0; k < c.o2; k++) teilchenbild(farben, Math.round(c.x) - 9 + k * 6, Math.round(kapOben(c.x) + 20) + (k % 2 ? 3 : -3), "o2");
  }
  return { ...bild, ids, farben, teile };
}
