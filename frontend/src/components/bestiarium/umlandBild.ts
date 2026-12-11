/**
 * Malt das prozedurale Umland einer Karte (lib/bestiarium/umland.ts) im Browser — im selben Stil wie die fertigen Bilder
 * aus scripts/bestiarium/karte_malen.py, aber zur Laufzeit, weil die Landschaft von der Saat der Sitzung abhängt.
 *
 *  - maleKacheln: Kachelansicht. Ein Bild »unten« (Boden, Stämme, der fertige Kern in der Mitte) und eines »oben«
 *    (Kronen und alles, was die Figur verdeckt). 16 Pixel je Feld, die Ansicht vergrößert auf das Doppelte.
 *    Bodenkacheln und Pflanzen kommen aus dem Atlas (scripts/bestiarium/atlas_bauen.py).
 *  - maleBoden3D: weicher Farbboden für die 3D-Bühne samt Wassermaske; der Kern liegt dort als eigenes Bild darüber.
 */
import ATLAS from "@/lib/bestiarium/karten/atlas.json";
import { BIOTOP, rausch, type BiotopArt } from "@/lib/bestiarium/umland";
import type { RegionKarte } from "@/lib/bestiarium/welt";

type Sprite = { x: number; y: number; w: number; h: number; fx: number; fy: number };
const KACHELN = (ATLAS as unknown as { kacheln: Record<string, [number, number][]> }).kacheln ?? {};
const SPRITES = (ATLAS as unknown as { sprites: Record<string, Sprite[]> }).sprites ?? {};
const P = 16;
/** So breit (in Pixeln) läuft der Boden des Kerns an seinen Rändern in das Umland aus */
const FEDER = 20;

type RGB = [number, number, number];
/** Klassen des Bodens */
const GRAS = 0, WEG = 1, FELD = 2, WASSER = 3, FELS = 4, HOEHLE = 5, PFLASTER = 6;
const NACHT: Record<string, RGB> = { graveyard: [0.66, 0.71, 0.85], caves: [0.86, 0.82, 0.94] };
const DUNKEL_AB: Record<string, number> = { forest: 30, dark_forest: 0, graveyard: 0, moor: 26 };
/** Baumarten je Region (hell, dunkel) wie in karte_malen.py */
const ARTEN: Record<string, [Record<string, number>, Record<string, number>]> = {
  village: [{ eiche: 4, linde: 4, birke: 2, tanne: 1, herbst: 0.4 }, {}],
  waters: [{ weide: 3, birke: 3, linde: 3, eiche: 2, tanne: 1 }, {}],
  castle: [{ eiche: 4, tanne: 3, linde: 2, birke: 1, tot: 0.5 }, {}],
  forest: [{ eiche: 4, linde: 3, birke: 2, tanne: 3, herbst: 0.6 }, { dunkeltanne: 5, eiche: 3, dunkel: 3, tot: 0.6 }],
  mythic_forest: [{ silber: 3, kirsche: 3, linde: 3, birke: 2, eiche: 2 }, {}],
  dark_forest: [{}, { dunkeltanne: 6, dunkel: 4, tot: 2 }],
  graveyard: [{}, { dunkeltanne: 4, dunkel: 3, tot: 3 }],
  moor: [{ birke: 4, eiche: 1, herbst: 1, tanne: 1 }, { tot: 4, weide: 3, birke: 2, dunkel: 2 }],
  caves: [{ tanne: 3, birke: 1 }, {}],
  mountains: [{ tanne: 5, dunkeltanne: 2, birke: 1 }, {}],
};

function saatZahl(text: string): number {
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619);
  return a >>> 0;
}
const streu = (x: number, y: number, s: number) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function leinwand(b: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = b; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.imageSmoothingEnabled = false;
  return [c, x];
}

function ladeBild(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fehler) => { const b = new Image(); b.onload = () => ok(b); b.onerror = () => fehler(new Error(src)); b.src = src; });
}

/** Bodenklasse je Pixel (16 je Feld) mit ausgefransten Rändern: Das Raster wird an leicht verschobenen Stellen gelesen. */
function klassen(k: RegionKarte, region: string, S: number): { C: Uint8Array; B: number; H: number } {
  const B = k.breite * P, H = k.hoehe * P;
  const hoehle = region === "caves";
  const klasse = (z: string): number => {
    switch (z) {
      case ",": case "b": return WEG;
      case "f": return FELD;
      case "~": case "l": return WASSER;
      case "V": return FELS;
      case "u": case "x": case "y": return HOEHLE;
      case "s": return PFLASTER;
      default: return hoehle && (z === "o" || z === "O") ? HOEHLE : GRAS;
    }
  };
  const zelle = new Uint8Array(k.breite * k.hoehe);
  for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) zelle[y * k.breite + x] = klasse(k.raster[y][x]);
  // Wegfelder, die sich nur an der Ecke berühren, werden verbunden (wie in karte_malen.py: diagonalen_schliessen)
  const begehbar = (x: number, y: number) => ".,bf:*sxyu".includes(k.raster[y][x]);
  for (let y = 0; y < k.hoehe - 1; y++) for (let x = 0; x < k.breite; x++) {
    if (zelle[y * k.breite + x] !== WEG) continue;
    for (const dx of [-1, 1]) {
      const x2 = x + dx;
      if (x2 < 0 || x2 >= k.breite || zelle[(y + 1) * k.breite + x2] !== WEG || zelle[(y + 1) * k.breite + x] === WEG || zelle[y * k.breite + x2] === WEG) continue;
      if (begehbar(x2, y)) zelle[y * k.breite + x2] = WEG;
      else if (begehbar(x, y + 1)) zelle[(y + 1) * k.breite + x] = WEG;
    }
  }
  const C = new Uint8Array(B * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const wx = x + (rausch(x, y, 22, S + 101) - 0.5) * 11, wy = y + (rausch(x, y, 22, S + 102) - 0.5) * 11;
    const cx = Math.max(0, Math.min(k.breite - 1, Math.floor(wx / P))), cy = Math.max(0, Math.min(k.hoehe - 1, Math.floor(wy / P)));
    C[y * B + x] = zelle[cy * k.breite + cx];
  }
  return { C, B, H };
}

/** Kleinster Abstand (in Schritten von `schritt` Pixeln, höchstens `weit`) zu einem Pixel, für das `test` gilt */
function nahe(C: Uint8Array, B: number, H: number, x: number, y: number, weit: number, test: (c: number) => boolean): number {
  for (let d = 1; d <= weit; d++) {
    for (const [i, j] of [[d, 0], [-d, 0], [0, d], [0, -d]] as const) {
      const nx = x + i, ny = y + j;
      if (nx >= 0 && ny >= 0 && nx < B && ny < H && test(C[ny * B + nx])) return d;
    }
  }
  return 99;
}

const art = (region: string, x: number, y: number, dunkel: boolean, S: number): string => {
  const [hell, dkl] = ARTEN[region] ?? ARTEN.village;
  const wahl = dunkel ? (Object.keys(dkl).length ? dkl : hell) : Object.keys(hell).length ? hell : dkl;
  const namen = Object.keys(wahl);
  let u = Math.min(0.999, rausch(x, y, 7, S + 110) * 0.75 + streu(x, y, S + 111) * 0.25) * namen.reduce((n, a) => n + wahl[a], 0);
  for (const n of namen) { u -= wahl[n]; if (u <= 0) return n; }
  return namen[namen.length - 1];
};

/** Kachelansicht: Boden und Aufbauten des Umlands, der fertige Kern liegt in der Mitte. */
export async function maleKacheln(k: RegionKarte, region: string, saat: string): Promise<{ unten: HTMLCanvasElement; oben: HTMLCanvasElement }> {
  const S = saatZahl(`${saat}:${region}:bild`);
  const [kx, ky, kb, kh] = k.kern!;
  const [atlasBild, kern, kernOben, kernRand] = await Promise.all([
    ladeBild("/bestiarium/karten/atlas.png").catch(() => null), ladeBild(k.bild), ladeBild(k.bild.replace(/\.png$/, "_oben.png")),
    ladeBild(k.bild.replace(/\.png$/, "_rand.png")).catch(() => null),
  ]);
  const { C, B, H } = klassen(k, region, S);
  const [unten, u] = leinwand(B, H);
  const [oben, o] = leinwand(B, H);
  // Kacheln des Atlas als Pixel
  let atlasPx: Uint8ClampedArray | null = null, atlasB = 0;
  if (atlasBild) {
    const [, a] = leinwand(atlasBild.width, atlasBild.height);
    a.drawImage(atlasBild, 0, 0);
    atlasPx = a.getImageData(0, 0, atlasBild.width, atlasBild.height).data;
    atlasB = atlasBild.width;
  }
  const nacht = NACHT[region];
  const ab = DUNKEL_AB[region];
  const erde = region === "graveyard" && KACHELN.erde?.length;
  const NAME = ["gras", "weg", "feld", "wasser", "fels", "hoehle", "pflaster"];
  const FLACH: RGB[] = [[86, 160, 62], [172, 132, 88], [150, 110, 60], [60, 140, 200], [52, 40, 56], [110, 86, 92], [150, 150, 156]];
  const ufer: [RGB, RGB] = ab === 0 ? [[104, 92, 66], [60, 84, 58]] : [[214, 226, 132], [120, 150, 70]];
  /**
   * Wie dunkel ist der Wald an diesem Punkt (in Feldern)? 0 hell … 1 dunkel. Der Alte Wald beginnt nicht mit einer Linie: Über rund
   * acht Felder nimmt das Dunkel zu, und der Rand ist verrauscht (kein gerader Strich, keine Kante an der Kachelgrenze).
   */
  const dunkelAnteil = (fx: number, fy: number): number => {
    if (ab === undefined) return 0;
    const t = Math.max(0, Math.min(1, (fx - kx - ab + 2) / 4));
    const glatt = t * t * (3 - 2 * t);
    return Math.max(0, Math.min(1, glatt + (rausch(fx * P, fy * P, 56, S + 150) - 0.5) * 0.5 * Math.sin(glatt * Math.PI)));
  };
  // Dichter Wald (Feld mit Wald unten, links und rechts): dunkler Boden, damit keine helle Wiese zwischen den Stämmen leuchtet
  const dichteFeld = new Float32Array(k.breite * k.hoehe);
  for (let fy = 0; fy < k.hoehe; fy++) for (let fx = 0; fx < k.breite; fx++) {
    const z = k.raster[fy][fx];
    if ((z === "T" || z === "D") && "TD".includes(k.raster[fy + 1]?.[fx] ?? "T") && "TD".includes(k.raster[fy]?.[fx + 1] ?? "T") && "TD".includes(k.raster[fy]?.[fx - 1] ?? "T")) dichteFeld[fy * k.breite + fx] = 1;
  }
  const dichteBei = (px: number, py: number): number => {
    const gx = px / P - 0.5, gy = py / P - 0.5, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0;
    const f = (a: number, b: number) => (a < 0 || b < 0 || a >= k.breite || b >= k.hoehe ? 1 : dichteFeld[b * k.breite + a]);
    return (f(x0, y0) * (1 - tx) + f(x0 + 1, y0) * tx) * (1 - ty) + (f(x0, y0 + 1) * (1 - tx) + f(x0 + 1, y0 + 1) * tx) * ty;
  };
  const bild = u.createImageData(B, H);
  const D = bild.data;
  const kernX0 = kx * P, kernY0 = ky * P, kernX1 = (kx + kb) * P, kernY1 = (ky + kh) * P;
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const i = (y * B + x) * 4;
    D[i + 3] = 255;
    if (x >= kernX0 + FEDER + 8 && x < kernX1 - FEDER - 8 && y >= kernY0 + FEDER + 8 && y < kernY1 - FEDER - 8) continue;   // unter dem Kernbild
    const c = C[y * B + x];
    const zx = x >> 4, zy = y >> 4;
    const da = dunkelAnteil(x / P, y / P);
    const dunkel = da > 0.5;
    let name = NAME[c];
    if (c === GRAS) name = erde ? "erde" : dunkel && KACHELN.dunkelgras?.length ? "dunkelgras" : "gras";
    const liste = KACHELN[name];
    let r: number, g: number, b: number;
    if (liste?.length && atlasPx) {
      const [ax, ay] = liste[Math.floor(streu(zx, zy, S + 120) * liste.length)];
      const q = ((ay + (y & 15)) * atlasB + ax + (x & 15)) * 4;
      r = atlasPx[q]; g = atlasPx[q + 1]; b = atlasPx[q + 2];
    } else [r, g, b] = FLACH[c];
    const setze = (f: RGB) => { r = f[0]; g = f[1]; b = f[2]; };
    if (c === GRAS) {
      const fleck = rausch(x, y, 34, S + 121);
      if (fleck < 0.36) { r *= 0.9; g *= 0.95; b *= 0.9; } else if (fleck > 0.66) { r *= 1.06; g *= 1.05; b *= 0.95; }
      const w = nahe(C, B, H, x, y, 4, q => q === WASSER);
      if (w <= 3) setze(streu(x, y, S + 122) > 0.6 ? ufer[0].map(v => v * 1.08) as RGB : ufer[0]);
      else if (w <= 4) setze(ufer[1]);
      else if (nahe(C, B, H, x, y, 2, q => q === WEG) <= 2) { r *= 1.08; g *= 1.02; b *= 0.72; }
      else if (nahe(C, B, H, x, y, 1, q => q === FELD) <= 1) setze([92, 70, 48]);
    } else if (c === WASSER) {
      const rand = nahe(C, B, H, x, y, 3, q => q !== WASSER);
      if (rand <= 1) setze([24, 92, 150]); else if (rand <= 2) setze([240, 250, 255]); else if (rand <= 3) setze([120, 196, 232]);
    } else if (c === WEG) {
      const rand = nahe(C, B, H, x, y, 2, q => q !== WEG);
      if (rand <= 1) setze([108, 78, 52]); else if (rand <= 2 && streu(x >> 1, y >> 1, S + 123) > 0.55) setze([176, 138, 96]);
    } else if (c === FELD) {
      if (nahe(C, B, H, x, y, 1, q => q !== FELD) <= 1) setze([104, 78, 52]);
    } else if (c === HOEHLE) {
      const rand = nahe(C, B, H, x, y, 3, q => q !== HOEHLE);
      if (rand <= 2) setze([44, 30, 44]); else if (rand <= 3 && streu(x >> 1, y >> 1, S + 124) > 0.5) setze([112, 88, 96]);
      else if (rausch(x, y, 30, S + 125) < 0.4) { r *= 0.86; g *= 0.86; b *= 0.9; }
    } else if (c === FELS) {
      if (nahe(C, B, H, x, y, 2, q => q === HOEHLE) <= 2) setze([26, 18, 30]);
    }
    // dichter Wald: dunkler Boden, damit keine helle Wiese zwischen den Stämmen leuchtet
    // (weich: Die Dichte je Feld wird zwischen den Feldmitten gemischt, es entsteht kein Rechteck mit scharfer Kante)
    if (c === GRAS) {
      const d = dichteBei(x, y);
      if (d > 0.01) { r *= 1 - 0.38 * d; g *= 1 - 0.2 * d; b *= 1 - 0.34 * d; }
    }
    if (da > 0 && c !== WASSER) { const f = 1 - 0.2 * da; r *= f; g *= f; b *= f; }
    if (nacht) { r *= nacht[0]; g *= nacht[1]; b *= nacht[2]; }
    D[i] = r; D[i + 1] = g; D[i + 2] = b;
  }
  u.putImageData(bild, 0, 0);
  // der fertige Kern (32 Pixel je Feld) in halber Größe darüber
  // Der Boden des Kerns läuft an seinen Rändern weich in den Boden des Umlands aus (statt an einer geraden Kante zu enden): Wiesen- und
  // Waldtöne gehen ineinander über, kein Rechteck mehr unter den Bäumen. Bäume, Häuser und die obere Schicht bleiben unverändert.
  {
    const [weich, wx] = leinwand(kb * P, kh * P);
    wx.drawImage(kern, 0, 0, kb * P, kh * P);
    wx.globalCompositeOperation = "destination-in";
    const rampe = (x0: number, y0: number, x1: number, y1: number) => {
      const g = wx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)");
      wx.fillStyle = g; wx.fillRect(0, 0, weich.width, weich.height);
    };
    rampe(0, 0, FEDER, 0); rampe(weich.width, 0, weich.width - FEDER, 0); rampe(0, 0, 0, FEDER); rampe(0, weich.height, 0, weich.height - FEDER);
    u.drawImage(weich, kernX0, kernY0);
  }
  o.drawImage(kernOben, kernX0, kernY0, kb * P, kh * P);
  // Kronen, die über den Rand des Kerns ragen (Randstreifen des Malers, 160 px bei 32 px je Feld), legen sich über die Naht
  if (kernRand) { const m = (kernRand.width / 2 - kb * P) / 2; o.drawImage(kernRand, kernX0 - m, kernY0 - m, kernRand.width / 2, kernRand.height / 2); }

  // Aufbauten des Umlands von Norden nach Süden: Fuß ins untere Bild, alles über dem Standfeld ins obere
  if (atlasBild) {
    // Nachtregionen: den Atlas einmal im Ganzen einfärben (ein Filter je Baum wäre viel zu langsam)
    let quelle: CanvasImageSource = atlasBild;
    if (nacht) {
      const [farbig, f] = leinwand(atlasBild.width, atlasBild.height);
      f.drawImage(atlasBild, 0, 0);
      f.globalCompositeOperation = "multiply";
      f.fillStyle = `rgb(${Math.round(nacht[0] * 204)},${Math.round(nacht[1] * 204)},${Math.round(nacht[2] * 204)})`;
      f.fillRect(0, 0, farbig.width, farbig.height);
      f.globalCompositeOperation = "destination-in";
      f.drawImage(atlasBild, 0, 0);
      quelle = farbig;
    }
    // Dunkler Teil des Waldes: Bäume und Büsche dort einmal im Ganzen abdunkeln, so wie der Kern dahinter (karte_malen.py, ABDUNKELN 0,8).
    // Sonst steht ein heller Baum des Umlands neben einem dunklen des Kerns, und an der Kernkante entsteht ein Rechteck.
    let quelleDunkel: CanvasImageSource = quelle;
    if (ab !== undefined) {
      const [d2, f2] = leinwand(atlasBild.width, atlasBild.height);
      f2.drawImage(quelle, 0, 0);
      f2.globalCompositeOperation = "multiply";
      f2.fillStyle = "rgb(204,204,204)";
      f2.fillRect(0, 0, d2.width, d2.height);
      f2.globalCompositeOperation = "destination-in";
      f2.drawImage(atlasBild, 0, 0);
      quelleDunkel = d2;
    }
    const quelleHell = quelle;
    const imKern = (x: number, y: number) => x >= kx && y >= ky && x < kx + kb && y < ky + kh;
    const stempel = (name: string, cx: number, fy: number, hoch: number, wahl: number, dkl = false) => {
      const quelle = dkl ? quelleDunkel : quelleHell;
      const liste = SPRITES[name];
      if (!liste?.length) return;
      const sp = liste[Math.floor(wahl * liste.length) % liste.length];
      const x0 = Math.round(cx - sp.fx), y0 = Math.round(fy - sp.fy);
      const schnitt = Math.max(0, Math.min(sp.h, Math.round(fy - hoch * P) - y0));   // so viele Zeilen ragen über das Standfeld hinaus
      u.fillStyle = "rgba(8,30,20,.3)";
      u.beginPath(); u.ellipse(cx, fy - 1, sp.w * 0.36, Math.max(2, sp.w * 0.12), 0, 0, 6.3); u.fill();
      if (sp.h > schnitt) u.drawImage(quelle, sp.x, sp.y + schnitt, sp.w, sp.h - schnitt, x0, y0 + schnitt, sp.w, sp.h - schnitt);
      if (schnitt > 0) o.drawImage(quelle, sp.x, sp.y, sp.w, schnitt, x0, y0, sp.w, schnitt);
    };
    const istWald = (x: number, y: number) => "TD".includes(k.raster[y]?.[x] ?? "T");
    for (let y = 0; y < k.hoehe; y++) {
      for (let x = 0; x < k.breite; x++) {
        if (imKern(x, y)) continue;
        const z = k.raster[y][x];
        const cx = x * P + 8 + Math.round((streu(x, y, S + 130) - 0.5) * 7), fy = (y + 1) * P + Math.round((streu(x, y, S + 131) - 0.5) * 3);
        // dunkel oder hell: nach Wahrscheinlichkeit, die zum Dunkelanteil passt (weicher Übergang statt einer Kante)
        const dunkel = ab !== undefined && streu(x, y, S + 160) < dunkelAnteil(x + 0.5, y + 0.5);
        if (z === "T" || z === "D") {
          let rundum = 0;
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (istWald(x + i, y + j)) rundum++;
          const w = streu(x, y, S + 132);
          const gross = z === "D" ? "m" : rundum >= 8 ? (w < 0.35 ? "xl" : "l") : rundum >= 5 ? (w < 0.5 ? "l" : "m") : w < 0.5 ? "m" : "s";
          if (z === "D") stempel("busch_dunkel", cx, fy + 1, 1, w);
          if (rundum < 5 && w > 0.62) stempel(dunkel ? "busch_dunkel" : "busch", cx, fy, 1, w, dunkel);
          else stempel(`baum_${z === "D" ? "dunkeltanne" : art(region, x, y, dunkel, S)}_${gross}`, cx, fy, 1, streu(x, y, S + 133), dunkel);
        } else if (z === "O") stempel("fels", x * P + 8, y * P + 16, 1, streu(x, y, S + 134));
        else if (z === "." && streu(x, y, S + 135) < 0.05) stempel(dunkel ? "farn" : streu(x, y, S + 136) < 0.3 ? "pilz" : "farn", cx, fy, 1, streu(x, y, S + 137), dunkel);
      }
      // Verstecke und andere Objekte, deren Grundriss in dieser Zeile endet
      for (const ob of k.objekte) {
        const bio = BIOTOP[ob.art as BiotopArt];
        if (imKern(ob.x, ob.y) || !bio || !SPRITES[ob.art] || ob.y + bio.t - 1 !== y) continue;
        // Flaches wie der Pilzring liegt ganz am Boden (unten): die Figur geht darüber, nicht dahinter
        stempel(ob.art, ob.x * P + (bio.b * P) / 2, (ob.y + bio.t) * P, bio.mitte ? 99 : bio.t, 0);
      }
    }
  }
  return { unten, oben };
}

/** Farben des gemalten 3D-Bodens (wie B3 in karte_malen.py) */
const B3: Record<string, RGB> = {
  gras: [128, 196, 84], hell: [170, 216, 98], dunkel: [94, 166, 70], nacht: [62, 114, 78], wald: [66, 124, 60], weg: [224, 192, 142], wegrand: [184, 148, 100],
  feld: [234, 188, 64], feldstreif: [208, 156, 44], hoehle: [142, 110, 98], fels: [30, 24, 36], sand: [240, 224, 164], schlamm: [128, 112, 78], ufer: [120, 150, 84],
  wasser: [70, 198, 208], tief: [28, 134, 176], schaum: [220, 248, 242], pflaster: [206, 200, 188], erde: [112, 104, 100], erdhell: [138, 130, 118],
};

/**
 * 3D-Boden der ganzen Karte mit Umland (8 Pixel je Feld; die Bühne glättet und legt Struktur darüber) und Wassermaske.
 * Der Kern wird hier nur grob mitgemalt: Über ihm liegt das fertige, feinere Bodenbild.
 */
export function maleBoden3D(k: RegionKarte, region: string, saat: string): { boden: HTMLCanvasElement; wasser: HTMLCanvasElement | null } {
  const S = saatZahl(`${saat}:${region}:bild`);
  const Q = 8;
  const B = k.breite * Q, H = k.hoehe * Q;
  const [kx] = k.kern ?? [0];
  const ab = DUNKEL_AB[region];
  const friedhof = region === "graveyard";
  const [boden, bx] = leinwand(B, H);
  const [wasser, wx] = leinwand(B, H);
  const bild = bx.createImageData(B, H), maske = wx.createImageData(B, H);
  const D = bild.data, M = maske.data;
  let hatWasser = false;
  const z = (x: number, y: number) => k.raster[Math.max(0, Math.min(k.hoehe - 1, y))][Math.max(0, Math.min(k.breite - 1, x))];
  /** Anteil 0…1 der Felder mit diesen Zeichen um einen Punkt (weiche Kante durch vier verschobene Proben) */
  let vx = 0, vy = 0;   // Verzug dieses Pixels: franst alle Kanten gleich aus
  const anteil = (px: number, py: number, zeichen: string, radius: number) => {
    let n = 0;
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]] as const) {
      if (zeichen.includes(z(Math.floor((px + i * radius + vx) / Q), Math.floor((py + j * radius + vy) / Q)))) n++;
    }
    return n / 5;
  };
  const mische = (c: number[], f: RGB, a: number) => { c[0] += (f[0] - c[0]) * a; c[1] += (f[1] - c[1]) * a; c[2] += (f[2] - c[2]) * a; };
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const i = (y * B + x) * 4;
    const zx = Math.floor(x / Q);
    vx = (rausch(x, y, 12, S + 140) - 0.5) * 6; vy = (rausch(x, y, 12, S + 141) - 0.5) * 6;
    const fleck = rausch(x, y, 26, S + 142) * 0.67 + rausch(x, y, 11, S + 143) * 0.33;
    const c: number[] = friedhof ? [...B3.erde] : [...B3.gras];
    if (friedhof) mische(c, B3.erdhell, Math.max(0, fleck - 0.5) * 1.6);
    else { mische(c, B3.hell, Math.max(0, fleck - 0.5) * 1.8); mische(c, B3.dunkel, Math.max(0, 0.5 - fleck) * 1.8); }
    if (ab !== undefined && zx - kx >= ab && !friedhof) mische(c, B3.nacht, 0.85);
    mische(c, B3.wald, anteil(x, y, "TD", 5) * (friedhof ? 0.35 : 0.75));
    const feld = anteil(x, y, "f", 2);
    if (feld > 0) { mische(c, B3.feld, feld); if (y % 5 < 2) mische(c, B3.feldstreif, feld * 0.7); }
    const hoehle = anteil(x, y, "uxy", 2), fels = anteil(x, y, "V", 2);
    if (fels > 0 || hoehle > 0) { mische(c, B3.fels, Math.max(fels, hoehle)); mische(c, B3.hoehle, hoehle); }
    mische(c, B3.pflaster, anteil(x, y, "s", 2));
    const weg = anteil(x, y, ",b", 2);
    if (weg > 0) { mische(c, B3.wegrand, Math.min(1, weg * 1.6) * 0.55); mische(c, B3.weg, Math.max(0, Math.min(1, (weg - 0.35) * 2.2))); }
    const nass = anteil(x, y, "~l", 2), feucht = anteil(x, y, "~l", 5);
    if (feucht > 0) {
      mische(c, B3.ufer, Math.min(1, feucht * 1.4) * 0.6);
      mische(c, ab === 0 ? B3.schlamm : B3.sand, Math.max(0, Math.min(1, (feucht - 0.3) * 3)));
      const w: number[] = [...B3.wasser];
      mische(w, B3.tief, anteil(x, y, "~l", 9) > 0.99 ? 0.7 : 0);
      mische(c, w as RGB, Math.min(1, nass * 1.5));
      if (nass > 0.3 && nass < 0.7) mische(c, B3.schaum, 0.5);
      if (nass > 0) hatWasser = true;
    }
    const korn = 1 + (rausch(x, y, 14, S + 144) - 0.5) * 0.22 + (streu(x, y, S + 145) - 0.5) * 0.06;
    D[i] = c[0] * korn; D[i + 1] = c[1] * korn; D[i + 2] = c[2] * korn; D[i + 3] = 255;
    const m = Math.min(255, nass * 1.5 * 255);
    M[i] = M[i + 1] = M[i + 2] = m; M[i + 3] = 255;
  }
  bx.putImageData(bild, 0, 0);
  wx.putImageData(maske, 0, 0);
  return { boden, wasser: hatWasser ? wasser : null };
}

// ── Zwischenspeicher: Ein Gebiet wird nur einmal gemalt ─────────────────────────────────────────────────────────────────────
// 1. Im Speicher: Wer ein Gebiet noch einmal betritt (Tür, Reise, Neuzeichnen), bekommt sofort dieselben Leinwände.
// 2. Im Browser (IndexedDB): Auch nach dem Neuladen wird das Gebiet nur noch entpackt statt neu gemalt. Die Version im Schlüssel
//    sorgt dafür, dass ein geänderter Maler keine alten Bilder liefert; sie ist bei jeder Änderung an maleKacheln() zu erhöhen.
const MAL_VERSION = 4;
const IM_SPEICHER = new Map<string, Promise<{ unten: HTMLCanvasElement; oben: HTMLCanvasElement }>>();
const SPEICHER_MAX = 4;
const DB = "bestiarium-kacheln";

export const kachelSchluessel = (k: RegionKarte, region: string, saat: string) => `v${MAL_VERSION}:${saat}:${region}:${k.bild}:${k.breite}x${k.hoehe}`;

const dbOeffnen = (): Promise<IDBDatabase | null> => new Promise(ok => {
  try {
    if (typeof indexedDB === "undefined") return ok(null);
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("bilder");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(null);
  } catch { ok(null); }
});
const dbLesen = async (key: string): Promise<{ unten: Blob; oben: Blob } | null> => {
  const db = await dbOeffnen();
  if (!db) return null;
  return new Promise(ok => {
    const q = db.transaction("bilder").objectStore("bilder").get(key);
    q.onsuccess = () => ok((q.result as { unten: Blob; oben: Blob } | undefined) ?? null);
    q.onerror = () => ok(null);
  });
};
const dbSchreiben = async (key: string, wert: { unten: Blob; oben: Blob }) => {
  const db = await dbOeffnen();
  if (!db) return;
  try {
    const tx = db.transaction("bilder", "readwrite");
    const store = tx.objectStore("bilder");
    store.put(wert, key);
    // alte Versionen und zu viele Einträge räumt der nächste Aufruf nicht selbst auf: hier gleich, höchstens 12 Gebiete behalten
    const alle = store.getAllKeys();
    alle.onsuccess = () => {
      const keys = alle.result as string[];
      for (const k of keys) if (!k.startsWith(`v${MAL_VERSION}:`)) store.delete(k);
      const neu = keys.filter(k => k.startsWith(`v${MAL_VERSION}:`) && k !== key);
      for (const k of neu.slice(0, Math.max(0, neu.length - 11))) store.delete(k);
    };
  } catch { /* ohne Speicher geht es auch */ }
};
const alsBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>(ok => c.toBlob(b => ok(b), "image/png"));
const entpacken = async (b: Blob): Promise<HTMLCanvasElement> => {
  const bmp = await createImageBitmap(b);
  const [c, x] = leinwand(bmp.width, bmp.height);
  x.drawImage(bmp, 0, 0);
  bmp.close?.();
  return c;
};

/** Wie maleKacheln, aber mit Zwischenspeicher im Speicher und im Browser. Die Leinwände sind geteilt: nur lesen, nicht beschreiben. */
export function kacheln(k: RegionKarte, region: string, saat: string): Promise<{ unten: HTMLCanvasElement; oben: HTMLCanvasElement }> {
  const key = kachelSchluessel(k, region, saat);
  const da = IM_SPEICHER.get(key);
  if (da) { IM_SPEICHER.delete(key); IM_SPEICHER.set(key, da); return da; }   // zuletzt benutzt nach hinten
  const p = (async () => {
    try {
      const b = await dbLesen(key);
      if (b?.unten && b?.oben) return { unten: await entpacken(b.unten), oben: await entpacken(b.oben) };
    } catch { /* kaputter Eintrag: neu malen */ }
    const bild = await maleKacheln(k, region, saat);
    void Promise.all([alsBlob(bild.unten), alsBlob(bild.oben)]).then(([unten, oben]) => { if (unten && oben) void dbSchreiben(key, { unten, oben }); });
    return bild;
  })();
  p.catch(() => IM_SPEICHER.delete(key));
  IM_SPEICHER.set(key, p);
  while (IM_SPEICHER.size > SPEICHER_MAX) IM_SPEICHER.delete(IM_SPEICHER.keys().next().value!);
  return p;
}
