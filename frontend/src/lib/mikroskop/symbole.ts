/** Zeichen der Teilchen (viel zu groß gezeichnet), auch für die Legende. 255 = durchsichtig. */
import { F } from "./palette";
import { BREIT, HOCH, type PixelBild } from "./raster";

export type SymbolArt = "co2" | "o2" | "wasser" | "zucker" | "licht" | "dampf" | "energie";
/** »o« ist das einzelne Sauerstoffatom, »c« das Kohlenstoff-Teilchen am Bauplatz. */
export type Art = SymbolArt | "o" | "c";
export type Groesse = 0 | 1 | 2;
export interface Zeichen { b: number; h: number; farbe: Uint8Array }

export const LEER = 255;

const FARBE: Record<string, number> = {
  k: F.nacht, w: F.glanz, r: F.sauer, o: F.zucker0, g: F.kohle1, d: F.kohle0,
  B: F.wasser2, b: F.wasser1, h: F.wasser3, Z: F.zucker2, z: F.zucker1, l: F.licht, q: F.haut3, p: F.haut2,
};

/** Kugeln für CO₂ und O₂; X = Grundton, x = Schatten. */
const KUGEL: readonly (readonly string[])[] = [
  ["xXx", "XwX", "xXx"],
  [".XX.", "XwXX", "XXXx", ".xx."],
  [".XXXX.", "XwwXXX", "XwXXXx", "XXXXxx", "XXXxxx", ".xxxx."],
];
const ROT: Record<string, string> = { X: "r", x: "o", w: "w" };
const GRAU: Record<string, string> = { X: "g", x: "d", w: "w" };

const TEXT: Record<"wasser" | "zucker" | "dampf" | "energie", readonly (readonly string[])[]> = {
  wasser: [
    ["..B..", ".BBB.", "BhBBB", "BBBbb", ".bbb."],
    ["..B..", "..B..", ".BBB.", "BhBBB", "BhBBb", "BBBbb", ".bbb."],
    ["....B....", "....B....", "...BBB...", "..BhBBB..", ".BhBrrBB.", ".BBrwrrBb", "BBBrrrrBb", "BBhhBBhhb", "BBhwBbhwb", ".BBbbbbb.", "..bbbbb.."],
  ],
  zucker: [
    [".ZZZZ.", "ZwwZZz", "ZZZZzz", "ZZZzzz", ".zzzz."],
    ["..ZZZZ..", ".ZwwZZz.", "ZwZZZZzz", "ZZZZZZzz", ".ZZZzzz.", "..zzzz.."],
    [],
  ],
  dampf: [[".qq.", "qqqp", ".pp."], [".qq.", "qqqp", ".pp."], ["..qq..", ".qqqq.", "qqqqqp", ".qppp.", "..pp.."]],
  energie: [["wl", "lz"], [".l.", "lwl", ".l."], ["..l..", ".lwl.", "lwwwl", ".lwl.", "..l.."]],
};

/** Zeichenfläche, auf der gestempelt wird; am Ende auf den Inhalt beschnitten. */
class Blatt {
  private readonly n = 32;
  private readonly f = new Uint8Array(32 * 32).fill(LEER);

  setze(x: number, y: number, c: number): void {
    const i = Math.round(x) + 12, j = Math.round(y) + 12;
    if (i >= 0 && j >= 0 && i < this.n && j < this.n) this.f[j * this.n + i] = c;
  }

  /** Erst die Kontur, dann die Füllung: so trennt jede neue Form die alten ab. */
  form(punkte: readonly [number, number, number][], kontur: boolean): void {
    if (kontur) {
      for (const [x, y] of punkte) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.setze(x + dx, y + dy, F.nacht);
      }
    }
    for (const [x, y, c] of punkte) this.setze(x, y, c);
  }

  text(zeilen: readonly string[], x: number, y: number, kontur = true, um: Record<string, string> = {}): void {
    const p: [number, number, number][] = [];
    zeilen.forEach((z, j) => {
      for (let i = 0; i < z.length; i++) {
        const k = um[z[i]] ?? z[i];
        if (FARBE[k] !== undefined) p.push([x + i, y + j, FARBE[k]]);
      }
    });
    this.form(p, kontur);
  }

  fertig(): Zeichen {
    let x0 = this.n, y0 = this.n, x1 = 0, y1 = 0;
    this.f.forEach((c, k) => {
      if (c === LEER) return;
      const x = k % this.n, y = (k / this.n) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    });
    const b = x1 - x0 + 1, h = y1 - y0 + 1;
    const farbe = new Uint8Array(b * h);
    for (let y = 0; y < h; y++) farbe.set(this.f.subarray((y0 + y) * this.n + x0, (y0 + y) * this.n + x0 + b), y * b);
    return { b, h, farbe };
  }
}

function zeichneArt(art: Art, g: Groesse, dreh: number): Zeichen {
  const blatt = new Blatt();
  const kugel = KUGEL[g], k = kugel[0].length;
  const winkel = (dreh * Math.PI) / 4;
  const reihe = (stellen: readonly number[], farben: readonly Record<string, string>[], abstand: number) => {
    stellen.forEach((s, i) => {
      blatt.text(kugel, Math.round(Math.cos(winkel) * s * abstand), Math.round(Math.sin(winkel) * s * abstand), true, farben[i]);
    });
  };
  if (art === "co2") reihe([-1, 0, 1], [ROT, GRAU, ROT], [4, 4, 5][g]);
  else if (art === "o2") reihe([-0.5, 0.5], [ROT, ROT], [4, 4, 5][g]);
  else if (art === "o") reihe([0], [ROT], 0);
  else if (art === "c") reihe([0], [GRAU], 0);
  else if (art === "licht") {
    // Wellenstrich längs der Lichtrichtung, mit hellem Kopf unten
    const lang = [7, 10, 15][g], weit = [1.1, 1.5, 2.1][g];
    const p: [number, number, number][] = [];
    for (let s = 0; s <= lang; s += 0.4) {
      const q = Math.sin((s / lang) * Math.PI * 3) * weit;
      const x = Math.round(s * 0.4 + q * 0.92), y = Math.round(s * 0.92 - q * 0.4);
      const c = s > lang * 0.75 ? F.glanz : F.licht;
      p.push([x, y, c]);
      if (g > 0) p.push([x + 1, y, c]);
    }
    blatt.form(p, true);
  } else if (art === "zucker" && g === 2) {
    // Sechsring mit sechs Kohlenstoff-Kugeln
    const ecken = Array.from({ length: 6 }, (_, i) => [Math.round(Math.cos((i * Math.PI) / 3) * 6), Math.round(Math.sin((i * Math.PI) / 3) * 5.4)]);
    const p: [number, number, number][] = [];
    ecken.forEach(([ax, ay], i) => {
      const [bx, by] = ecken[(i + 1) % 6];
      for (let t = 0; t <= 1; t += 0.1) {
        const x = Math.round(ax + (bx - ax) * t), y = Math.round(ay + (by - ay) * t);
        p.push([x, y, F.zucker2], [x, y + 1, F.zucker1]);
      }
    });
    blatt.form(p, true);
    for (const [x, y] of ecken) blatt.text(["wX", "Xx"], x, y, true, GRAU);
  } else blatt.text(TEXT[art][g], 0, 0, art !== "dampf");
  return blatt.fertig();
}

const speicher = new Map<string, Zeichen>();

/** dreh: 0..3 in Achtelkreisen, nur für CO₂ und O₂ (Taumeln). */
export function zeichen(art: Art, groesse: Groesse, dreh = 0): Zeichen {
  const d = art === "co2" || art === "o2" ? dreh & 3 : 0;
  const schluessel = `${art}${groesse}${d}`;
  let z = speicher.get(schluessel);
  if (!z) { z = zeichneArt(art, groesse, d); speicher.set(schluessel, z); }
  return z;
}

export function symbolBild(art: SymbolArt, groesse: Groesse): Zeichen {
  return zeichen(art, groesse);
}

/** Zeichen mittig auf (sx, sy) legen; der Teile-Puffer bleibt. `ton` färbt alles außer der Kontur um. */
export function stemple(bild: PixelBild, z: Zeichen, sx: number, sy: number, ton?: Uint8Array): void {
  const ax = sx - (z.b >> 1), ay = sy - (z.h >> 1);
  for (let j = 0; j < z.h; j++) {
    const y = ay + j;
    if (y < 0 || y >= HOCH) continue;
    for (let i = 0; i < z.b; i++) {
      const x = ax + i, c = z.farbe[j * z.b + i];
      if (c !== LEER && x >= 0 && x < BREIT) bild.farbe[y * BREIT + x] = ton && c !== F.nacht ? ton[c] : c;
    }
  }
}
