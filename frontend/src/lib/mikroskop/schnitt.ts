/**
 * Der Schnitt als Pixelbild: Die beiden Hälften des Blatts rücken auseinander, der schmale
 * Streifen dazwischen kippt, bis man auf die Schnittfläche schaut. Alles hängt nur an der
 * Bildbreite, läuft also auch rückwärts. Ohne DOM; die Fotofarben kommen als Abtaster herein.
 */
import foto6 from "./foto.json";
import { F, FARBEN, GRUEN, HAUT, LUFT } from "./palette";
import { BREIT, HOCH, neuesBild, schwelle, type PixelBild, type SichtUm } from "./raster";
import { TEIL_NR } from "./teile";
import type { Welt, WeltZustand } from "./welt";
import { STATIONEN } from "./zoom";

/** Farbe (0xRRGGBB) der Blattfläche an einer Stelle in Metern. */
export type Abtaster = (x: number, y: number) => number;

const station = (id: string) => STATIONEN.find(s => s.id === id)!;
export const B_ANFANG = station("blatt").b, B_ENDE = station("schnitt").b;
/** Blattdicke samt Kutikula und Höhe des kippenden Streifens in µm. */
export const DICKE = 130, HOEHE = 2500;

const s0 = station("schnitt");
export const SCHNITT_SICHT: SichtUm = { x: s0.x * 1e6, y: s0.y * 1e6, b: s0.b * 1e6 };

const sanft = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0 bei 8 cm, 1 bei 2,5 mm, logarithmisch. */
export function fortschritt(b: number): number {
  return Math.min(1, Math.max(0, Math.log(B_ANFANG / b) / Math.log(B_ANFANG / B_ENDE)));
}

export function kippwinkel(p: number): number {
  return sanft(.16, .85, p) * Math.PI / 2;
}

/** Lage der Schnittfläche und der Unterseite in µm unter der Schnittlinie. */
export function streifen(p: number): { flaeche: [number, number]; unterseite: [number, number] } {
  const w = kippwinkel(p), halb = DICKE / 2 * Math.sin(w), lang = HOEHE * Math.max(0, Math.cos(w));
  return { flaeche: [-halb, halb], unterseite: [halb, halb + (lang < 1e-6 ? 0 : lang)] };
}

export interface Textur { bild: PixelBild }

export const neueTextur = (): Textur => ({ bild: neuesBild() });

/** Die Schnittfläche zeigt, was die Pixelwelt an der Station »Schnitt« zeichnet. */
export function fuelleTextur(t: Textur, welt: Welt, z: WeltZustand): void {
  welt.zeichne(t.bild, SCHNITT_SICHT, z);
}

const ERLAUBT = [...GRUEN, ...HAUT, ...LUFT, F.himmel, F.wachs, F.glanz];
/** Auf der Schnittfläche kommt das Orange des Siebteils dazu. */
const FLAECHE = [...ERLAUBT, F.zucker0, F.zucker1];
const tabellen = new Map<number[], Uint8Array>();

/** Nächste Blattfarbe je 32×32×32-Würfel, mit gewichtetem Abstand (»redmean«). */
function farbTabelle(farben: number[]): Uint8Array {
  const fertig = tabellen.get(farben);
  if (fertig) return fertig;
  const tabelle = new Uint8Array(32768);
  tabellen.set(farben, tabelle);
  const rgb = farben.map(i => parseInt(FARBEN[i].slice(1), 16));
  for (let n = 0; n < 32768; n++) {
    const r = (n >> 10) * 8 + 4, g = ((n >> 5) & 31) * 8 + 4, b = (n & 31) * 8 + 4;
    let weit = Infinity;
    rgb.forEach((c, k) => {
      const mr = (r + (c >> 16)) / 2;
      const dr = r - (c >> 16), dg = g - ((c >> 8) & 255), db = b - (c & 255);
      const d = (2 + mr / 256) * dr * dr + 4 * dg * dg + (2 + (255 - mr) / 256) * db * db;
      if (d < weit) { weit = d; tabelle[n] = farben[k]; }
    });
  }
  return tabelle;
}

function pixelFarbe(rgb: number, sx: number, sy: number, hell = 1, farben = ERLAUBT): number {
  const d = (schwelle(sx, sy) - .5) * 16;
  const k = (v: number) => Math.min(255, Math.max(0, v * hell + d)) >> 3;
  return farbTabelle(farben)[(k(rgb >> 16) << 10) | (k((rgb >> 8) & 255) << 5) | k(rgb & 255)];
}
const RGB = FARBEN.map(f => parseInt(f.slice(1), 16));
function mische(a: number, b: number, t: number): number {
  const r = a >> 16, g = (a >> 8) & 255, l = a & 255;
  return ((r + ((b >> 16) - r) * t) & 255) << 16 | ((g + (((b >> 8) & 255) - g) * t) & 255) << 8 | ((l + ((b & 255) - l) * t) & 255);
}

/* ---- Blattmaske und freigestellter Hintergrund der letzten Aufnahme ---- */
const AUFNAHME = foto6.bilder[foto6.bilder.length - 1];
const MB = 1024, MH = 576, MPX = AUFNAHME.b / MB, MX0 = AUFNAHME.x - AUFNAHME.b / 2, MY0 = AUFNAHME.y - AUFNAHME.b * 9 / 32;
let maske: Uint8Array | null = null;
/** Liegt die Stelle (Meter) auf dem Blatt? */
function aufBlatt(x: number, y: number): boolean {
  if (!maske) {
    maske = new Uint8Array(MB * MH);
    const u = foto6.umriss;
    for (let j = 0; j < MH; j++) {
      const my = MY0 + (j + .5) * MPX, kreuz: number[] = [];
      u.forEach(([ax, ay], n) => {
        const [bx, by] = u[(n + 1) % u.length];
        if ((ay > my) !== (by > my)) kreuz.push(ax + (my - ay) / (by - ay) * (bx - ax));
      });
      kreuz.sort((a, b) => a - b);
      for (let k = 0; k + 1 < kreuz.length; k += 2) {
        maske.fill(1, j * MB + Math.max(0, Math.round((kreuz[k] - MX0) / MPX)), j * MB + Math.min(MB, Math.round((kreuz[k + 1] - MX0) / MPX)));
      }
    }
  }
  const i = Math.floor((x - MX0) / MPX), j = Math.floor((y - MY0) / MPX);
  return i >= 0 && j >= 0 && i < MB && j < MH && maske[j * MB + i] === 1;
}

const PB = 128, PH = 72, PPX = AUFNAHME.b / PB;
let platte: { foto: Abtaster; rgb: Uint32Array } | null = null;
/** Hintergrund ohne Blatt: Die Lücke wird je Zeile von Rand zu Rand überblendet. */
function hintergrund(foto: Abtaster, x: number, y: number): number {
  if (platte?.foto !== foto) {
    const rgb = new Uint32Array(PB * PH);
    for (let j = 0; j < PH; j++) {
      const my = MY0 + (j + .5) * PPX, mx = (i: number) => MX0 + (i + .5) * PPX;
      let a = PB, b = -1;
      for (let i = 0; i < PB; i++) if (aufBlatt(mx(i), my)) { a = Math.min(a, i); b = i; }
      a = Math.max(0, a - 3); b = Math.min(PB - 1, b + 3);
      for (let i = 0; i < PB; i++) {
        rgb[j * PB + i] = i > a && i < b ? mische(foto(mx(a), my), foto(mx(b), my), (i - a) / (b - a)) : foto(mx(i), my);
      }
    }
    platte = { foto, rgb };
  }
  const i = Math.min(PB - 1.001, Math.max(0, (x - MX0) / PPX - .5)), j = Math.min(PH - 1.001, Math.max(0, (y - MY0) / PPX - .5));
  const n = (j | 0) * PB + (i | 0), { rgb } = platte;
  return mische(mische(rgb[n], rgb[n + 1], i % 1), mische(rgb[n + PB], rgb[n + PB + 1], i % 1), j % 1);
}

const TX0 = SCHNITT_SICHT.x - SCHNITT_SICHT.b / 2, TPX = SCHNITT_SICHT.b / BREIT;
const TY0 = SCHNITT_SICHT.y - TPX * HOCH / 2;

const zeile = (y: number) => Math.min(HOCH - 1, Math.max(0, Math.floor((y - TY0) / TPX)));
const spalte = (x: number) => Math.floor((x - TX0) / TPX);
/** Hin und her zwischen den Spalten a und b. */
function pendel(sp: number, a: number, b: number): number {
  const lang = b - a + 1, q = (((sp - a) % (2 * lang)) + 2 * lang) % (2 * lang);
  return a + (q < lang ? q : 2 * lang - 1 - q);
}
/** Spreite rechts und links der Mittelrippe: daraus wird außerhalb der Textur fortgesetzt. */
const RIPPE_LINKS = -1325, RIPPE_RECHTS = -475;
const rechts = (sp: number) => pendel(sp, spalte(-400), BREIT - 1);
/** Stelle in der Textur; die Mittelrippe gibt es nur einmal. */
function stelle(x: number, y: number): number {
  const sp = spalte(x);
  return zeile(y) * BREIT + (sp >= BREIT ? rechts(sp) : sp < 0 ? pendel(sp, 0, spalte(-1400)) : sp);
}
const inRippe = (x: number) => x > RIPPE_LINKS && x < RIPPE_RECHTS;

/** Zeile der Schnittlinie in der Textur, Zeilen darüber und darunter. */
const zeile0 = -TY0 / TPX - .5, OBEN = zeile0, UNTEN = HOCH - zeile0;
/** Nächste Stelle zu v mit derselben Lage im 4×4-Raster wie s: So bleibt das Streumuster heil. */
const imRaster = (v: number, s: number, ende: number) => s + 4 * Math.min((ende - 1 - s) >> 2, Math.max(-(s >> 2), Math.round((v - s) / 4)));

const RECHTS_AB = 208, neben = (ab: number, sx: number) => imRaster(ab + sx * (1 - ab / BREIT), sx, BREIT);

/** Mittlere Farbe der Schnittfläche unter einem Bildpunkt, der mehrere Texturpunkte deckt. */
function flaechenFarbe(t: Textur, x: number, ty: number, px: number, sin: number): number {
  const n = Math.min(6, Math.ceil(px / TPX));
  let r = 0, g = 0, b = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const c = RGB[t.bild.farbe[stelle(x + ((i + .5) / n - .5) * px, Math.min(DICKE * 4.5, ty + ((j + .5) / n - .5) * px / sin))]];
      r += c >> 16; g += (c >> 8) & 255; b += c & 255;
    }
  }
  return (Math.round(r / (n * n)) << 16) | (Math.round(g / (n * n)) << 8) | Math.round(b / (n * n));
}

/** `enden`: linkes und rechtes Ende der Schnittlinie in µm. */
export function zeichneSchnitt(ziel: PixelBild, sicht: SichtUm, t: Textur, foto: Abtaster, enden: [number, number]): void {
  const px = sicht.b / BREIT, x0 = sicht.x - sicht.b / 2, y0 = sicht.y - px * HOCH / 2;
  const p = fortschritt(sicht.b / 1e6), w = kippwinkel(p), sin = Math.sin(w), cos = Math.cos(w);
  const { flaeche: [, halb], unterseite: [, unten] } = streifen(p);
  const grob = px > TPX * 1.5;
  const weg = sanft(.16, .6, p);
  // die Hälften rücken bis aus dem Bild und drehen sich dabei ein wenig
  const versatz = sicht.b * .36 * sanft(.16, .62, p), drehung = .16 * sanft(.16, .62, p);
  const c = Math.cos(drehung), s = Math.sin(drehung);
  const linie = -y0 / px - .5;
  // unter dem Blatt stammt die Luft aus dem Teil der Textur rechts von der Rippe
  const ab = RECHTS_AB * (1 - sanft(.975, 1, p));
  for (let sy = 0; sy < HOCH; sy++) {
    const y = y0 + (sy + .5) * px;
    // Die Luft steht wie ein ferner Hintergrund still: Himmel und Tiefe werden nur zeilenweise gestreckt
    const luft = zeile0 + (y < 0 ? (sy - linie) * OBEN / Math.max(1, linie) : (sy - linie) * UNTEN / Math.max(1, HOCH - linie));
    const luftZeile = imRaster(luft, sy, HOCH) * BREIT;
    const frei = imRaster(zeile0 - (DICKE / 2 + 45) / TPX, sy, HOCH) * BREIT;
    const ty = halb > 0 ? y / sin : Infinity;
    // Stelle auf dem gekippten Streifen: 0 an der Schnittkante, 1 am fernen Rand
    const q = (y - halb) / (unten - halb || 1), eng = 1 + .16 * sin * q;
    for (let sx = 0; sx < BREIT; sx++) {
      const x = x0 + (sx + .5) * px, i = sy * BREIT + sx;
      const drin = x >= enden[0] && x <= enden[1];
      let farbe = -1, teil = 0;
      if (drin && (Math.abs(y) <= Math.max(halb, px / 2) || (inRippe(x) && ty > 0 && ty < 600 && t.bild.teil[stelle(x, ty)]))) {
        const n = stelle(x, Math.min(600, Math.max(-DICKE / 2, ty)));
        farbe = 2 * halb < 2 * px ? F.haut3 : grob ? pixelFarbe(flaechenFarbe(t, x, ty, px, sin), sx, sy, 1, FLAECHE) : t.bild.farbe[n];
        teil = p < .97 ? TEIL_NR[inRippe(x) ? "mr" : "sf"] : t.bild.teil[n];
      } else if (y > halb && y <= unten && aufBlatt(x * eng / 1e6, q * HOEHE / 1e6)) {
        // Unterseite: wird beim Kippen dunkler, am fernen Rand noch etwas mehr
        farbe = y > unten - px && cos < .98 ? F.gruen0
          : pixelFarbe(foto(x * eng / 1e6, q * HOEHE / 1e6), sx, sy, 1 - sin * (.3 + .35 * q));
      } else if (p < .7) {
        // obere und untere Hälfte des Blatts
        const oben = y < 0, v = oben ? y + versatz : y - Math.max(unten, HOEHE) - versatz;
        const bx = x * c + (oben ? v : -v) * s, by = (oben ? -x : x) * s + v * c;
        if ((oben ? by <= 0 : by >= 0) && aufBlatt(bx / 1e6, (by + (oben ? 0 : HOEHE)) / 1e6)) {
          farbe = weg > 0 && Math.abs(by) < px ? (oben ? F.haut3 : F.haut2)
            : pixelFarbe(foto(bx / 1e6, (by + (oben ? 0 : HOEHE)) / 1e6), sx, sy, 1 - .25 * weg);
        }
      }
      if (farbe < 0) {
        // hinter dem Streifen liegt nur Luft: Blatt und Rippe gehören zur Schnittfläche
        let n = luftZeile + (y < 0 ? sx : neben(ab, sx));
        if (t.bild.teil[n]) n = y < 0 ? frei + sx : luftZeile + neben(RECHTS_AB, sx);
        farbe = t.bild.farbe[n];
        if (weg < 1) farbe = pixelFarbe(mische(hintergrund(foto, x / 1e6, y / 1e6), RGB[farbe], weg), sx, sy);
        teil = p >= .97 ? t.bild.teil[n] : 0;
      }
      ziel.farbe[i] = farbe;
      ziel.teil[i] = teil;
    }
  }
}
