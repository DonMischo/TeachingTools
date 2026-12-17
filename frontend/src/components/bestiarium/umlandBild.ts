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
import { KULTURDOERFER } from "@/lib/bestiarium/kulturdaten";
import { BIOTOP, rausch, type BiotopArt } from "@/lib/bestiarium/umland";
import { erreichbar, type RegionKarte } from "@/lib/bestiarium/welt";

type Sprite = { x: number; y: number; w: number; h: number; fx: number; fy: number };
const KACHELN = (ATLAS as unknown as { kacheln: Record<string, [number, number][]> }).kacheln ?? {};
const SPRITES = (ATLAS as unknown as { sprites: Record<string, Sprite[]> }).sprites ?? {};
const P = 16;
/** So breit (in Pixeln) läuft der Boden des Kerns an seinen Rändern in das Umland aus */
const FEDER = 40;
/** So weit (in Pixeln) wird der Boden des Umlands an den Farbton des Kerns angeglichen, nach außen auslaufend */
const TON_WEIT = 6 * P;
/** So viele Feldreihen am Rand des Kerns dürfen Bäume des Umlands hineinwachsen (nur auf Waldfeldern) */
const UEBERLAPP = 2;

type RGB = [number, number, number];
/** Klassen des Bodens */
const GRAS = 0, WEG = 1, FELD = 2, WASSER = 3, FELS = 4, HOEHLE = 5, PFLASTER = 6;
/** Regionen mit Boden aus eigenen Kacheln statt Gras */
const ERDKACHEL: Record<string, string> = { graveyard: "erde", desert: "sand", sea: "strand", ice: "schnee", sky: "wolke" };
const NACHT: Record<string, RGB> = { graveyard: [0.66, 0.71, 0.85], caves: [0.86, 0.82, 0.94], mythic_forest: [0.42, 0.48, 0.94] };
/** Matschiger Boden im dunklen Teil (Marsch), wie MATSCH in karte_malen.py: Farbfaktoren, weicher Verlauf über 9 Felder */
const MATSCH: Record<string, RGB> = { moor: [0.74, 0.70, 0.50] };
const DUNKEL_AB: Record<string, number> = { forest: 30, dark_forest: 0, graveyard: 0, moor: 26, rainforest: 0 };
/** Baumarten je Region (hell, dunkel) wie in karte_malen.py */
const ARTEN: Record<string, [Record<string, number>, Record<string, number>]> = {
  village: [{ eiche: 4, linde: 4, birke: 2, tanne: 1, herbst: 0.4 }, {}],
  village_japan: [{ kirsche: 4, tanne: 4, herbst: 2, birke: 1, linde: 1 }, {}],
  ...Object.fromEntries(KULTURDOERFER.map(d => [d.region, [d.baeume, {}] as [Record<string, number>, Record<string, number>]])),
  waters: [{ weide: 3, birke: 3, linde: 3, eiche: 2, tanne: 1 }, {}],
  castle: [{ eiche: 4, tanne: 3, linde: 2, birke: 1, tot: 0.5 }, {}],
  forest: [{ eiche: 4, linde: 3, birke: 2, tanne: 3, herbst: 0.6 }, { dunkeltanne: 5, eiche: 3, dunkel: 3, tot: 0.6 }],
  mythic_forest: [{ silber: 3, kirsche: 3, linde: 3, birke: 2, eiche: 2 }, {}],
  dark_forest: [{}, { dunkeltanne: 6, dunkel: 4, tot: 2 }],
  graveyard: [{}, { dunkeltanne: 4, dunkel: 3, tot: 3 }],
  moor: [{ birke: 4, eiche: 1, herbst: 1, tanne: 1 }, { tot: 4, weide: 3, birke: 2, dunkel: 2 }],
  caves: [{ tanne: 3, birke: 1 }, {}],
  mountains: [{ tanne: 5, dunkeltanne: 2, birke: 1 }, {}],
  desert: [{ tot: 4, herbst: 2, weide: 2 }, {}],
  sea: [{ palme: 6, linde: 1, weide: 1 }, {}],
  ice: [{ schneetanne: 6, tanne: 1, birke: 1 }, {}],
  sky: [{ wolke: 5, silber: 3 }, {}],
  rainforest: [{}, { dschungel: 6, linde: 3, dunkel: 2, weide: 1 }],
};

export function saatZahl(text: string): number {
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) a = Math.imul(a ^ text.charCodeAt(i), 16777619);
  return a >>> 0;
}
const streu = (x: number, y: number, s: number) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * Grenze zwischen hellem und dunklem Wald, wenn sie mitten im Kern liegt (DUNKEL_AB über 0, ohne Matsch): eine Schlangenlinie bis zu
 * drei Felder um die Spalte `ab` (Stützpunkte alle 6 Zeilen, weich verbunden), dazu ein kleines Zittern je Ecke. Ist die Ecke (gx, gy)
 * des Feldrasters (Kernkoordinaten, auch außerhalb des Kerns) dunkel? Bit für Bit wie grenze_dunkel() in karte_malen.py: Der Kern
 * malt dieselbe Grenze, so läuft sie über seinen Rand hinweg ohne Sprung weiter.
 */
export function grenzeDunkel(region: string, ab: number, gx: number, gy: number): boolean {
  return gx - ab - grenzeWelle(region, gy) + (streu(gx, gy, grenzeSaat(region) + 1) - 0.5) * 0.9 >= 0;
}
const grenzeSaat = (region: string) => [...region].reduce((n, c) => n + c.charCodeAt(0), 0) + 31;
/** Versatz der Grenze (in Feldern, ±3) in Zeile gy des Kerns */
function grenzeWelle(region: string, gy: number): number {
  const s = grenzeSaat(region), f = gy / 6, i0 = Math.floor(f);
  let t = f - i0;
  t = t * t * (3 - 2 * t);
  const a = streu(i0, 0, s), b = streu(i0 + 1, 0, s);
  return (a + (b - a) * t - 0.5) * 6;
}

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

/**
 * Brücke des Umlands über einen Fluss (umland.ts legt sie, wo ein Weg ihn kreuzt)? Dann Wasser darunter, Bohlen darüber. Die Brücken
 * des Kerns malt karte_malen.py; sie bleiben, wie sie sind. Gibt die Richtung zurück: "quer" führt von links nach rechts.
 */
function brueckeUeberWasser(k: RegionKarte, x: number, y: number): "quer" | "laengs" | null {
  if (k.raster[y][x] !== "b") return null;
  const [kx, ky, kb, kh] = k.kern ?? [0, 0, 0, 0];
  if (x >= kx && y >= ky && x < kx + kb && y < ky + kh) return null;
  const nass = (i: number, j: number) => "~l".includes(k.raster[y + j]?.[x + i] ?? ".");
  if (nass(0, -1) || nass(0, 1)) return "quer";
  return nass(-1, 0) || nass(1, 0) ? "laengs" : null;
}

/** Bodenklasse je Pixel (16 je Feld) mit ausgefransten Rändern: Das Raster wird an leicht verschobenen Stellen gelesen. */
/** Himmel: ab dieser Spalte des Kerns wird der Taghimmel zur sternklaren Leere (wie LEERE_AB, LEERE_BREIT in karte_malen.py) */
const LEERE_AB = 25, LEERE_BREIT = 13;
/**
 * Himmel: die Luft rund um die schwebenden Wege (wie himmel_luft in karte_malen.py). Im Westen Taghimmel mit Wolkenschleiern, nach Osten
 * die Leere mit Nebel und Sternen. `fx` ist die Spalte in Feldern des Kerns (links davon negativ).
 */
export function himmelLuft(x: number, y: number, fx: number, S: number): RGB {
  let t = (fx + (rausch(x, y, 96, S + 801) - 0.5) * 3 - LEERE_AB) / LEERE_BREIT;
  t = Math.max(0, Math.min(1, t)); t = t * t * (3 - 2 * t);
  const sch = Math.max(0, Math.min(1, (rausch(x, y, 32, S + 802) - 0.45) * 2.6)), hell = 0.92 + rausch(x, y, 16, S + 803) * 0.12;
  const tag: RGB = [(122 + (236 - 122) * sch) * hell, (170 + (242 - 170) * sch) * hell, (232 + (255 - 232) * sch) * hell];
  const n1 = Math.max(0, rausch(x, y, 48, S + 804) - 0.5), n2 = Math.max(0, rausch(x, y, 32, S + 805) - 0.55);
  let nr = 8 + n1 * 90 + n2 * 30, ng = 8 + n1 * 40 + n2 * 70, nb = 26 + n1 * 120 + n2 * 140;
  const st = streu(x, y, S + 806);
  if (st > 0.9965) { const w = streu(x, y, S + 807) * 0.7 + 0.3; nr += (230 - nr) * w; ng += (236 - ng) * w; nb += (255 - nb) * w; }
  return [tag[0] * (1 - t) + nr * t, tag[1] * (1 - t) + ng * t, tag[2] * (1 - t) + nb * t];
}

/**
 * Unterwelt: die Farbe des Höhlenbodens im Reich der Spalte `fx` (Feld im Kern, gewellt), wie unterwelt_toenen in karte_malen.py: im Westen
 * aschgrau (griechisch), in der Mitte frostblau (Hel), im Osten rotes Basalt (Hölle), mit Säumen von drei Feldern.
 */
export function unterweltTon(r: number, g: number, b: number, fx: number, [helAb, glutAb]: [number, number]): RGB {
  const stufe = (ab: number) => Math.max(0, Math.min(1, (fx - ab + 1.5) / 3));
  const hel = stufe(helAb), glut = stufe(glutAb), wGlut = glut, wHel = hel * (1 - glut), wGr = 1 - hel;
  const grau = r * 0.3 + g * 0.59 + b * 0.11, ent = wGr * 0.7 + wHel * 0.75;
  r += (grau - r) * ent; g += (grau - g) * ent; b += (grau - b) * ent;
  return [r * (wGr * 0.84 + wHel * 0.7 + wGlut * 0.86), g * (wGr * 0.84 + wHel * 0.82 + wGlut * 0.58), b * (wGr * 0.8 + wHel * 1.02 + wGlut * 0.56)];
}

/**
 * Himmel: welche Felder Land sind (1) und welche Luft (0). Im Kern ist alles außer »T« Land, wie in den Bildern. Im Umland ist Land, was man
 * zu Fuß erreicht (Rundweg und Wiesen mit den Truhen), dazu die Hindernisse »T« direkt daneben (dort stehen Wolkenbüsche); alles andere ist Luft.
 */
/** Himmel: Hindernis neben gepflastertem Ring (Osten, umland.ts): dort steht ein Fels statt eines Wolkenbuschs */
export function amPflaster(k: RegionKarte, x: number, y: number): boolean {
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (k.raster[y + j]?.[x + i] === "s") return true;
  return false;
}

export function himmelLand(k: RegionKarte): Uint8Array {
  const [kx, ky, kb, kh] = k.kern ?? [0, 0, k.breite, k.hoehe];
  const da = erreichbar(k), land = new Uint8Array(k.breite * k.hoehe);
  const imKern = (x: number, y: number) => x >= kx && y >= ky && x < kx + kb && y < ky + kh;
  for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) {
    const i = y * k.breite + x;
    if (imKern(x, y)) { land[i] = k.raster[y][x] !== "T" ? 1 : 0; continue; }
    if (da[i]) { land[i] = 1; continue; }
    if (k.raster[y][x] !== "T") continue;
    for (let j = -1; j <= 1 && !land[i]; j++) for (let h = -1; h <= 1; h++) {
      const a = x + h, b = y + j;
      if (a >= 0 && b >= 0 && a < k.breite && b < k.hoehe && !imKern(a, b) && da[b * k.breite + a]) { land[i] = 1; break; }
    }
  }
  return land;
}

function klassen(k: RegionKarte, region: string, S: number): { C: Uint8Array; B: number; H: number } {
  const B = k.breite * P, H = k.hoehe * P;
  const hoehle = region === "caves";
  const klasse = (z: string): number => {
    switch (z) {
      case ",": case "b": case "/": return WEG;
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
  // Brücken des Umlands liegen über einem Fluss: darunter fließt das Wasser weiter, die Bohlen malt maleKacheln darüber
  for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) if (brueckeUeberWasser(k, x, y)) zelle[y * k.breite + x] = WASSER;
  // Wegfelder, die sich nur an der Ecke berühren, werden verbunden (wie in karte_malen.py: diagonalen_schliessen)
  const begehbar = (x: number, y: number) => ".,bf:*sxyu/".includes(k.raster[y][x]);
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
  // Fels (die Wände der Berge, die ins Umland weiterlaufen) bekommt runde Umrisse wie im Maler (weich, rund=8) statt Feldtreppen: Zwischen
  // den Feldmitten wird der Felsanteil weich gemischt, ab der Hälfte ist es Fels. Die Höhlen bleiben, wie sie sind.
  const rund = !hoehle && zelle.includes(FELS);
  const zz = (x: number, y: number) => zelle[Math.max(0, Math.min(k.hoehe - 1, y)) * k.breite + Math.max(0, Math.min(k.breite - 1, x))];
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const wx = x + (rausch(x, y, 22, S + 101) - 0.5) * 11, wy = y + (rausch(x, y, 22, S + 102) - 0.5) * 11;
    const cx = Math.max(0, Math.min(k.breite - 1, Math.floor(wx / P))), cy = Math.max(0, Math.min(k.hoehe - 1, Math.floor(wy / P)));
    let c = zelle[cy * k.breite + cx];
    if (rund) {
      const gx = wx / P - 0.5, gy = wy / P - 0.5, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0;
      const ecken = [zz(x0, y0), zz(x0 + 1, y0), zz(x0, y0 + 1), zz(x0 + 1, y0 + 1)];
      const gew = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty];
      let fels = 0;
      for (let i = 0; i < 4; i++) if (ecken[i] === FELS) fels += gew[i];
      if (fels > 0 && fels < 1) {
        if (fels >= 0.5) c = FELS;
        else if (c === FELS) {   // hier kein Fels mehr: die Klasse des stärksten Nachbarn ohne Fels
          let best = -1;
          for (let i = 0; i < 4; i++) if (ecken[i] !== FELS && gew[i] > best) { best = gew[i]; c = ecken[i]; }
        }
      }
    }
    C[y * B + x] = c;
  }
  return { C, B, H };
}

// Gebirge (felsrelief in karte_malen.py, hier halb so groß): Hochfläche je Stufe, Höhe der Felswand in Pixeln, Töne der Wand von oben nach unten
const FELS_OBEN: RGB[] = [[128, 119, 114], [146, 137, 129], [163, 155, 147], [182, 176, 170]];
const FELS_WAND = [9, 11, 8, 7];
const FELS_WANDTOENE: RGB[] = [[132, 118, 110], [110, 97, 94], [88, 77, 79], [66, 57, 62]];

/**
 * Gebirge: Der Fels ragt auf wie im Kern. Stufen und Schnee stehen in der Standmaske (grün: 0 kein Fels, 1 … 4, ×60; blau: Schnee), im Kern
 * also genau wie beim Maler. Zur Kartenkante fallen dort alle Stufen ab; draußen ist der Fels die unterste Stufe bis an seinen Umriss.
 * Je Stufe: Schatten nach Südosten, Hochfläche in Flecken, Licht an der Nord- und Westkante, Schnee auf den höchsten, die Südseite als Wand.
 */
function felsrelief(D: Uint8ClampedArray, B: number, H: number, C: Uint8Array, stand: Uint8ClampedArray, SR: number, SB: number,
  kernX0: number, kernY0: number, kb: number, kh: number, S: number, atlasPx: Uint8ClampedArray | null, atlasB: number) {
  const L = new Uint8Array(B * H), weiss = new Uint8Array(B * H);
  const boden = KACHELN.hoehle;
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const lx = x - kernX0, ly = y - kernY0, drin = lx >= 0 && ly >= 0 && lx < kb * P && ly < kh * P;
    if (!drin && C[y * B + x] !== FELS) continue;
    const q0 = ((ly + SR) * SB + lx + SR) * 4, s = drin ? Math.round(stand[q0 + 1] / 60) : 1;
    L[y * B + x] = s;
    if (drin && stand[q0 + 2] > 127) weiss[y * B + x] = 1;
    // im Kern ohne Fels beim Maler, aber Fels im Raster des Umlands: Geröllboden wie dort
    if (drin && !s && C[y * B + x] === FELS && boden?.length && atlasPx) {
      const [ax, ay] = boden[Math.floor(streu(x >> 4, y >> 4, S + 120) * boden.length)];
      const q = ((ay + (y & 15)) * atlasB + ax + (x & 15)) * 4, i = (y * B + x) * 4;
      D[i] = atlasPx[q]; D[i + 1] = atlasPx[q + 1]; D[i + 2] = atlasPx[q + 2];
    }
  }
  const lv = (x: number, y: number) => L[Math.max(0, Math.min(H - 1, y)) * B + Math.max(0, Math.min(B - 1, x))];
  const setze = (i: number, f: RGB, k = 1) => { D[i] = Math.min(255, f[0] * k); D[i + 1] = Math.min(255, f[1] * k); D[i + 2] = Math.min(255, f[2] * k); };
  const schnee = (x: number, y: number) => weiss[Math.max(0, Math.min(H - 1, y)) * B + Math.max(0, Math.min(B - 1, x))] === 1;
  for (let s = 1; s <= 4; s++) {
    const oben = FELS_OBEN[s - 1], hoch = FELS_WAND[s - 1];
    let da = false;
    for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
      const l = L[y * B + x], i = (y * B + x) * 4;
      if (l < s) {
        // Schatten dieser Stufe nach Südosten: auf den Boden bzw. auf die Hochfläche darunter
        if (l >= s - 1 && lv(x - 5, y - 3) >= s) { const k = s === 1 ? 0.62 : 0.74; D[i] *= k; D[i + 1] *= k; D[i + 2] *= k; }
        continue;
      }
      da = true;
      const gross = rausch(x, y, 18, S + 202) - 0.5, fleck = rausch(x, y, 2, S + 201) - 0.5 + gross * 0.4;
      let k = 1;
      if (gross < -0.2) k = 0.95; else if (gross > 0.22) k = 1.04;
      if (fleck < -0.24) k = 0.91; else if (fleck > 0.26) k = 1.06;
      if (streu(x, y, S + 205) > 0.985 || streu(x >> 1, y >> 1, S + 206) > 0.994) k = 0.72;
      if (lv(x, y - 1) < s) k = 1.22; else if (lv(x - 1, y) < s) k = 1.1; else if (lv(x + 1, y) < s) k = 0.8;
      setze(i, oben, k);
      if (s >= 3 && schnee(x, y)) setze(i, schnee(x, y + 1) ? [236, 241, 248] : [192, 205, 224]);
      // Felswand: das untere Band der Stufe
      let bis = 0;
      for (let n = 1; n <= hoch; n++) if (lv(x, y + n) < s) { bis = n; break; }
      if (!bis) continue;
      const t = 1 - (bis - 1) / Math.max(1, hoch - 1);
      const wert = 0.1 + t * 0.75 + (rausch(x, 0, 3, S + 207) - 0.5) * 0.55 + (rausch(x, y, 2, S + 208) - 0.5) * 0.12;
      setze(i, FELS_WANDTOENE[Math.max(0, Math.min(3, Math.floor(wert * 4)))]);
      if (bis === hoch) setze(i, oben, 1.05);
      if (bis === 1) setze(i, [42, 34, 40]);
    }
    if (!da) break;
  }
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

/** Farbe der Schatten im Maler (schattenfleck) */
const SCHATTEN: RGB = [8, 30, 20];
/** Dunkler Waldboden: Bänder um Felder mit dichtem Wald (Halbmesser in Feldern, Farbfaktor je Kanal) wie in karte_malen.py (hohes) */
const WALDBODEN: [number, RGB][] = [[2.4, [0.84, 0.94, 0.86]], [1.2, [0.74, 0.90, 0.78]], [0.5, [0.62, 0.80, 0.66]]];

/** Weichzeichnen (Gauß, getrennt nach Zeilen und Spalten, Rand fortgesetzt) eines Rasters w × h mit Standardabweichung sigma */
function gauss(a: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.ceil(sigma * 3), kern = new Float32Array(2 * r + 1);
  let summe = 0;
  for (let i = -r; i <= r; i++) summe += kern[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma));
  for (let i = 0; i < kern.length; i++) kern[i] /= summe;
  const zw = new Float32Array(w * h), aus = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += a[y * w + Math.max(0, Math.min(w - 1, x + i))] * kern[i + r];
    zw[y * w + x] = s;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += zw[Math.max(0, Math.min(h - 1, y + i)) * w + x] * kern[i + r];
    aus[y * w + x] = s;
  }
  return aus;
}

/**
 * Dunkler Waldboden unter dichtem Wald (ein Waldfeld mit mindestens sechs Waldfeldern im 3 × 3 rundum), wie ihn der Maler im Kern legt:
 * drei weiche Bänder, außen hell, innen dunkler. Ohne ihn war der Boden des Kerns am Waldrand dunkler als der des Umlands daneben, und an
 * Baumreihen entlang der Kernkante stand eine gerade Linie. Liefert eine Abfrage des Farbfaktors (je Kanal) an einem Pixel.
 *
 * Im Kern gilt genau die Maske des Malers (karte_malen.py, hohes): Felder außerhalb des Kerns zählen dort als Wald, und das Weichzeichnen
 * setzt den Rand fort; dichter Wald an der Kernkante bleibt also bis an die Kante voll dunkel. Draußen läuft dieser Wert über AUSLAUF
 * Felder aus (oder der eigene Waldboden des Umlands, wo der dunkler ist), statt an der Kante auf die Hälfte zu springen.
 */
const AUSLAUF = 3;
function waldboden(k: RegionKarte): (x: number, y: number, aus: number[]) => void {
  const Q = 4, w = k.breite * Q, h = k.hoehe * Q;   // vier Stützpunkte je Feld, dazwischen linear
  const [kx, ky, kb, kh] = k.kern ?? [0, 0, 0, 0], qb = kb * Q, qh = kh * Q;
  const feld = (x: number, y: number) => (x >= 0 && y >= 0 && x < k.breite && y < k.hoehe ? k.raster[y][x] : "T");
  const imKern = (x: number, y: number) => x >= kx && y >= ky && x < kx + kb && y < ky + kh;
  // dichter Wald auf einem Ausschnitt [x0, y0, b, h] des Rasters; Felder außerhalb von `innen` zählen als Wald (wie z() im Maler)
  const maske = (x0: number, y0: number, b: number, hh: number, innen: (x: number, y: number) => boolean) => {
    const wald = (x: number, y: number) => "TD".includes(innen(x, y) ? feld(x, y) : "T");
    const m = new Float32Array(b * Q * hh * Q);
    for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + b; x++) {
      if (!wald(x, y)) continue;
      let n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (wald(x + i, y + j)) n++;
      if (n >= 6) for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) m[((y - y0) * Q + j) * b * Q + (x - x0) * Q + i] = 1;
    }
    return m;
  };
  const welt = maske(0, 0, k.breite, k.hoehe, (x, y) => x >= 0 && y >= 0 && x < k.breite && y < k.hoehe);
  const kern = kb ? maske(kx, ky, kb, kh, imKern) : null;
  const f = new Float32Array(w * h * 3).fill(1);
  for (const [halb, ton] of WALDBODEN) {
    const m = gauss(welt, w, h, halb * Q);
    if (kern) {
      const mk = gauss(kern, qb, qh, halb * Q);   // Rand fortgesetzt wie GaussianBlur im Maler
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const lx = x - kx * Q, ly = y - ky * Q, cx = Math.max(0, Math.min(qb - 1, lx)), cy = Math.max(0, Math.min(qh - 1, ly));
        const v = mk[cy * qb + cx];
        if (lx === cx && ly === cy) { m[y * w + x] = v; continue; }
        const d = Math.hypot(lx - cx, ly - cy) / Q / AUSLAUF, t = Math.min(1, d), lauf = 1 - t * t * (3 - 2 * t);
        m[y * w + x] = Math.max(m[y * w + x], v * lauf);
      }
    }
    for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] *= 1 - m[i] * (1 - ton[c]);
  }
  return (x, y, aus) => {
    const sx = Math.max(0, Math.min(w - 1.001, (x + 0.5) / (P / Q) - 0.5)), sy = Math.max(0, Math.min(h - 1.001, (y + 0.5) / (P / Q) - 0.5));
    const x0 = Math.floor(sx), y0 = Math.floor(sy), tx = sx - x0, ty = sy - y0;
    for (let c = 0; c < 3; c++) {
      const a = f[(y0 * w + x0) * 3 + c], b = f[(y0 * w + x0 + 1) * 3 + c], d = f[((y0 + 1) * w + x0) * 3 + c], e = f[((y0 + 1) * w + x0 + 1) * 3 + c];
      aus[c] = (a + (b - a) * tx) * (1 - ty) + (d + (e - d) * tx) * ty;
    }
  };
}

/** Kachelansicht: Boden und Aufbauten des Umlands, der fertige Kern liegt in der Mitte. */
export async function maleKacheln(k: RegionKarte, region: string, saat: string): Promise<{ unten: HTMLCanvasElement; oben: HTMLCanvasElement }> {
  const S = saatZahl(`${saat}:${region}:bild`);
  const [kx, ky, kb, kh] = k.kern!;
  const [atlasBild, kern, kernOben, kernRand, kernStand] = await Promise.all([
    ladeBild("/bestiarium/karten/atlas.png").catch(() => null), ladeBild(k.bild), ladeBild(k.bild.replace(/\.png$/, "_oben.png")),
    ladeBild(k.bild.replace(/\.png$/, "_rand.png")).catch(() => null),
    ladeBild(k.bild.replace(/\.png$/, "_stand.png")).catch(() => null),
  ]);
  // Standmaske des Kerns (karte_malen.py, standmaske): 255, wo im Bodenbild etwas steht, sonst Deckkraft des Schattens; 16 px je Feld,
  // mit einem Rand rundum (dort nur Schatten, die über die Kante reichen). Koordinaten in standBei: Pixel im Kern, der Rand ist negativ.
  let stand: Uint8ClampedArray | null = null, SR = 0, SB = 0;
  if (kernStand) {
    SR = Math.max(0, Math.round((kernStand.width / P - kb) / 2)) * P;
    SB = kb * P + 2 * SR;
    const [, s] = leinwand(SB, kh * P + 2 * SR);
    s.drawImage(kernStand, 0, 0, SB, kh * P + 2 * SR);
    stand = s.getImageData(0, 0, SB, kh * P + 2 * SR).data;
  }
  const standBei = (x: number, y: number) => (stand ? stand[((y + SR) * SB + x + SR) * 4] : 0);
  // Trockene Landschaften (Wüste) haben keinen Waldboden: kein grüner Saum um die Bäume (wie TROCKEN in karte_malen.py)
  const boden = KAHL[region] ? (_x: number, _y: number, aus: number[]) => { aus[0] = aus[1] = aus[2] = 1; } : waldboden(k), ton = [1, 1, 1];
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
  const matsch = MATSCH[region];
  const erdName = ERDKACHEL[region];   // Friedhof: Erde, Wüste: Sand (atlas_bauen.py)
  const erde = !!erdName && !!KACHELN[erdName]?.length;
  const NAME = ["gras", "weg", "feld", "wasser", "fels", "hoehle", "pflaster"];
  const FLACH: RGB[] = [[86, 160, 62], [172, 132, 88], [150, 110, 60], [60, 140, 200], [52, 40, 56], [110, 86, 92], [150, 150, 156]];
  const ufer: [RGB, RGB] = ab === 0 ? [[104, 92, 66], [60, 84, 58]] : [[214, 226, 132], [120, 150, 70]];
  /**
   * Wie dunkel ist der Wald an diesem Punkt (in Feldern)? 0 hell … 1 dunkel. Der Alte Wald beginnt nicht mit einer Linie: Über rund
   * acht Felder nimmt das Dunkel zu, und der Rand ist verrauscht (kein gerader Strich, keine Kante an der Kachelgrenze).
   */
  const schlange = !!ab && !matsch;   // Grenze mitten im Kern: dieselbe Schlangenlinie wie im Kern (grenzeDunkel)
  const dunkelAnteil = (fx: number, fy: number): number => {
    if (ab === undefined) return 0;
    const t = Math.max(0, Math.min(1, matsch ? (fx - kx - (ab - 3)) / 9 : (fx - kx - ab - (schlange ? grenzeWelle(region, fy - ky) : 0) + 2) / 4));   // Marsch: wie der Matsch, über 9 Felder
    const glatt = t * t * (3 - 2 * t);
    return Math.max(0, Math.min(1, glatt + (rausch(fx * P, fy * P, 56, S + 150) - 0.5) * 0.5 * Math.sin(glatt * Math.PI)));
  };
  // Dunkel-Ecken auf dem 16-px-Gitter. Ein Feld mit gemischten Ecken ist eine Übergangskachel: bilinear aus den Ecken, je 2 × 2 Pixel
  // eine Stufe, nahe der Grenze wechseln hell und dunkel im Schachbrett (Saum). Der Verlauf einer Kante hängt nur von ihren zwei
  // Ecken ab, Nachbarfelder schließen daher ohne Naht an. Beides läuft vor Fleck, Abdunklung und Nachtfärbung: Töne bleiben gleich.
  const GB = B / P + 1, GH = H / P + 1;
  const eckeDunkel = new Uint8Array(GB * GH);
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GB; gx++) {
    eckeDunkel[gy * GB + gx] = (schlange ? grenzeDunkel(region, ab!, gx - kx, gy - ky) : dunkelAnteil(gx, gy) > 0.5) ? 1 : 0;
  }
  /** Übergangskachel (Wang, vier Ecken 0/1): gehört der Pixel (px, py) im Feld zur Seite 1? Ecken: oben links/rechts, unten links/rechts */
  const wang = (tl: number, tr: number, bl: number, br: number, px: number, py: number): boolean => {
    const ux = (((px & 15) >> 1) * 2 + 1) / P, v = (((py & 15) >> 1) * 2 + 1) / P;
    const wert = (tl * (1 - ux) + tr * ux) * (1 - v) + (bl * (1 - ux) + br * ux) * v;
    const seite = wert >= 0.5;
    return wert > 0.35 && wert < 0.65 && ((px + py) & 1) === 1 ? !seite : seite;
  };
  const dunkelPixel = (x: number, y: number): boolean => {
    const gx = x >> 4, gy = y >> 4;
    const tl = eckeDunkel[gy * GB + gx], tr = eckeDunkel[gy * GB + gx + 1], bl = eckeDunkel[(gy + 1) * GB + gx], br = eckeDunkel[(gy + 1) * GB + gx + 1];
    if (tl === tr && tl === bl && tl === br) return tl === 1;
    return wang(tl, tr, bl, br, x, y);
  };
  const bild = u.createImageData(B, H);
  const D = bild.data;
  const kernX0 = kx * P, kernY0 = ky * P, kernX1 = (kx + kb) * P, kernY1 = (ky + kh) * P;
  // Himmel: Um die schwebenden Wege ist Luft. Nur was man zu Fuß erreicht (ein Wegstumpf am Rand), bleibt Wolke.
  const himmel = region === "sky", land = himmel ? himmelLand(k) : null;
  /** Himmel: Land am Pixel, weich zwischen den Feldmitten gemischt und verrauscht, so sind die Kanten rund statt Feldtreppen */
  const landAnteil = (x: number, y: number): number => {
    const gx = x / P - 0.5, gy = y / P - 0.5, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0;
    const l = (a: number, b: number) => (a < 0 || b < 0 || a >= k.breite || b >= k.hoehe ? 0 : land![b * k.breite + a]);
    return (l(x0, y0) * (1 - tx) + l(x0 + 1, y0) * tx) * (1 - ty) + (l(x0, y0 + 1) * (1 - tx) + l(x0 + 1, y0 + 1) * tx) * ty + (rausch(x, y, 12, S + 812) - 0.5) * 0.4;
  };
  const uk = k as RegionKarte & { hel_ab?: number; glut_ab?: number };
  const reiche: [number, number] | null = region === "underworld" && uk.hel_ab !== undefined && uk.glut_ab !== undefined ? [uk.hel_ab, uk.glut_ab] : null;
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const i = (y * B + x) * 4;
    D[i + 3] = 255;
    if (x >= kernX0 + FEDER + 16 && x < kernX1 - FEDER - 16 && y >= kernY0 + FEDER + 16 && y < kernY1 - FEDER - 16) continue;   // unter dem Kernbild
    if (land && landAnteil(x, y) < 0.5) {
      let [r, g, b] = himmelLuft(x, y, x / P - kx, S);
      // Unterseite der Insel darüber: Wolkenbausch im Westen, Fels im Osten (wie himmel_luft in karte_malen.py)
      for (let d = 2; d <= 14; d += 2) {
        if (landAnteil(x, y - d) < 0.5) continue;
        const f = d / 14;
        let o = (x / P - kx - LEERE_AB) / LEERE_BREIT; o = Math.max(0, Math.min(1, o));
        const u: RGB = [236 - 68 * f + (126 - 82 * f - 236 + 68 * f) * o, 238 - 58 * f + (112 - 76 * f - 238 + 58 * f) * o, 250 - 28 * f + (118 - 60 * f - 250 + 28 * f) * o];
        const a = 1 - f * 0.5;
        r = r * (1 - a) + u[0] * a; g = g * (1 - a) + u[1] * a; b = b * (1 - a) + u[2] * a;
        break;
      }
      D[i] = r; D[i + 1] = g; D[i + 2] = b;
      continue;
    }
    const c = C[y * B + x];
    const zx = x >> 4, zy = y >> 4;
    // Hell oder dunkel: Ecken des 16-px-Rasters entscheiden, gemischte Felder bekommen eine Übergangskachel (Stufen + Saum)
    const dunkel = dunkelPixel(x, y);
    let name = NAME[c];
    if (c === GRAS) name = erde ? erdName! : dunkel && !matsch && KACHELN.dunkelgras?.length ? "dunkelgras" : "gras";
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
      if (nahe(C, B, H, x, y, 1, q => q === FELS) <= 1) setze([26, 18, 30]);   // Saum am Fels wie im Maler (aussen(fels, 3))
      else if (w <= 3) setze(streu(x, y, S + 122) > 0.6 ? ufer[0].map(v => v * 1.08) as RGB : ufer[0]);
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
    if (matsch && ab !== undefined && c !== WASSER) {
      // Marsch: weicher Verlauf über 9 Felder statt Kachelstufe; Gras wird dunkler, brauner und bekommt schlammige Flecken
      const lauf = Math.max(0, Math.min(1, (x / P - kx - (ab - 3)) / 9 + (rausch(x, y, 40, S + 151) - 0.5) * 0.14));
      const t = lauf * lauf * (3 - 2 * lauf);
      if (c === GRAS) {
        r *= 1 - t * (1 - matsch[0]); g *= 1 - t * (1 - matsch[1]); b *= 1 - t * (1 - matsch[2]);
        const braun = Math.min(0.85, t * 0.3 + Math.max(0, Math.min(0.7, (0.5 - rausch(x, y, 30, S + 152)) * 1.6)) * t);
        r += (92 - r) * braun; g += (76 - g) * braun; b += (48 - b) * braun;
      }
      const ab8 = 1 - 0.2 * t;
      r *= ab8; g *= ab8; b *= ab8;
    } else if (dunkel && c !== WASSER) { r *= 0.8; g *= 0.8; b *= 0.8; }
    if (c !== WASSER) { boden(x, y, ton); r *= ton[0]; g *= ton[1]; b *= ton[2]; }
    if (nacht) { r *= nacht[0]; g *= nacht[1]; b *= nacht[2]; }
    if (reiche) [r, g, b] = unterweltTon(r, g, b, x / P - kx + (rausch(x, y, 96, S + 811) - 0.5) * 7, reiche);
    D[i] = r; D[i + 1] = g; D[i + 2] = b;
  }
  // Der Kern in Umlandgröße (16 Pixel je Feld), als Pixel: für den Farbabgleich und die ausgefranste Maske
  const [kernKlein, kk] = leinwand(kb * P, kh * P);
  kk.drawImage(kern, 0, 0, kb * P, kh * P);
  const kd = kk.getImageData(0, 0, kernKlein.width, kernKlein.height);
  // Abstand eines Pixels zum Kern (0 innen)
  const abstand = (x: number, y: number) => Math.hypot(Math.max(kernX0 - x, 0, x - kernX1 + 1), Math.max(kernY0 - y, 0, y - kernY1 + 1));
  // Farbabgleich entlang der Naht: Der Boden des Umlands nahe am Kern wird an die mittlere Farbe des Kernrands angeglichen. Der Faktor wird
  // je Abschnitt der Kante (32 Pixel) einzeln bestimmt und dazwischen weich gemischt, denn der Kern ist mal heller, mal dunkler (dichter
  // Wald, Wiese, Weg); ein einziger Faktor für alle Seiten ließ an manchen Stellen Kachelflecken stehen. Je Kanal begrenzt auf 0,7 … 1,4.
  // Beide Seiten werden ohne Waldboden verglichen (geteilt durch dessen Faktor): Er liegt auf beiden Seiten schon gleich, und sonst
  // hellte der Abgleich den dunklen Boden am Waldrand des Umlands wieder auf. Verglichen wird nur Wiese mit Wiese: Höhlenboden im Kern
  // gegen Gras im Umland färbte die Wiese vor den Bergen lila; Fels ist auf beiden Seiten dieselbe Kachel und bleibt, wie er ist.
  // Himmel: Luft auf beiden Seiten, gemalt mit demselben Verlauf; da gibt es nichts anzugleichen.
  if (!himmel) {
    const wb = [1, 1, 1];
    const BL = 32, LAENGE = [kb * P, kb * P, kh * P, kh * P];
    const ANZ = LAENGE.map(l => Math.ceil(l / BL));
    const neuAcc = () => ANZ.map(n => Array.from({ length: n }, () => [0, 0, 0, 0]));
    const ks = neuAcc(), us = neuAcc();
    // Kante (0 oben, 1 unten, 2 links, 3 rechts) und Abschnitt eines Punktes in Umlandkoordinaten
    const kante = (x: number, y: number): [number, number] => {
      const aus = [kernY0 - y, y - kernY1 + 1, kernX0 - x, x - kernX1 + 1];
      let s = 0;
      for (let i = 1; i < 4; i++) if (aus[i] > aus[s]) s = i;
      const pos = s < 2 ? x - kernX0 : y - kernY0;
      return [s, Math.max(0, Math.min(LAENGE[s] - 1, pos))];
    };
    for (let y = 0; y < kernKlein.height; y += 2) for (let x = 0; x < kernKlein.width; x += 2) {
      const d = Math.min(x, y, kernKlein.width - 1 - x, kernKlein.height - 1 - y);
      const q = (y * kernKlein.width + x) * 4;
      if (d < FEDER || d > FEDER + 2 * P || kd.data[q + 3] < 200 || standBei(x, y) > 0) continue;   // nur blanker Boden, keine Bäume und Schatten
      if (!".:*TDg".includes(k.raster[ky + (y >> 4)]?.[kx + (x >> 4)] ?? "#")) continue;   // nur Wiese mit Wiese vergleichen (nicht Höhlenboden, Fels, Weg)
      const [s, pos] = kante(kernX0 + x, kernY0 + y);
      const z = ks[s][Math.floor(pos / BL)];
      if (k.raster[ky + (y >> 4)]?.[kx + (x >> 4)] === "~") wb.fill(1); else boden(kernX0 + x, kernY0 + y, wb);
      z[0] += kd.data[q] / wb[0]; z[1] += kd.data[q + 1] / wb[1]; z[2] += kd.data[q + 2] / wb[2]; z[3]++;
    }
    for (let y = Math.max(0, kernY0 - 2 * P); y < Math.min(H, kernY1 + 2 * P); y += 2) for (let x = Math.max(0, kernX0 - 2 * P); x < Math.min(B, kernX1 + 2 * P); x += 2) {
      const a = abstand(x, y);
      if (a <= 0 || a > 2 * P || C[y * B + x] !== GRAS) continue;
      const i = (y * B + x) * 4;
      const [s, pos] = kante(x, y);
      const z = us[s][Math.floor(pos / BL)];
      if (C[y * B + x] === WASSER) wb.fill(1); else boden(x, y, wb);
      z[0] += D[i] / wb[0]; z[1] += D[i + 1] / wb[1]; z[2] += D[i + 2] / wb[2]; z[3]++;
    }
    // Faktor je Abschnitt; leere Abschnitte nehmen den Mittelwert ihrer Kante, dann wird über drei Nachbarn geglättet
    const gain = ks.map((reihe, s) => {
      const roh = reihe.map((z, j) => (z[3] && us[s][j][3] ? [0, 1, 2].map(c => Math.max(0.7, Math.min(1.4, (z[c] / z[3]) / (us[s][j][c] / us[s][j][3] || 1)))) : null));
      const da = roh.filter((r): r is number[] => !!r);
      const mittel = [0, 1, 2].map(c => (da.length ? da.reduce((n, r) => n + r[c], 0) / da.length : 1));
      const voll = roh.map(r => r ?? mittel);
      return voll.map((_, j) => [0, 1, 2].map(c => (voll[Math.max(0, j - 1)][c] + voll[j][c] * 2 + voll[Math.min(voll.length - 1, j + 1)][c]) / 4));
    });
    const gain0 = (x: number, y: number): number[] => {
      const [s, pos] = kante(x, y);
      const g = gain[s], f = pos / BL - 0.5, i0 = Math.floor(f), tt = f - i0;
      const A = g[Math.max(0, Math.min(g.length - 1, i0))], Z = g[Math.max(0, Math.min(g.length - 1, i0 + 1))];
      return [0, 1, 2].map(c => A[c] * (1 - tt) + Z[c] * tt);
    };
    for (let y = Math.max(0, kernY0 - TON_WEIT); y < Math.min(H, kernY1 + TON_WEIT); y++) for (let x = Math.max(0, kernX0 - TON_WEIT); x < Math.min(B, kernX1 + TON_WEIT); x++) {
      const a = abstand(x, y);
      if (a >= TON_WEIT || C[y * B + x] === FELS || C[y * B + x] === WASSER) continue;   // Fels und Wasser kommen in beiden Bildern aus denselben Kacheln
      const tn = 1 - a / TON_WEIT, w = tn * tn * (3 - 2 * tn);
      const i = (y * B + x) * 4;
      const g = gain0(x, y);
      for (let c = 0; c < 3; c++) D[i + c] = Math.max(0, Math.min(255, D[i + c] * (1 + (g[c] - 1) * w)));
    }
  }
  // Schatten des Kerns, die über seine Kante reichen (Bäume der äußersten Reihe): im Rand der Standmaske, hier auf den Boden des Umlands
  for (let y = -SR; y < kh * P + SR; y++) for (let x = -SR; x < kb * P + SR; x++) {
    if (x >= 0 && y >= 0 && x < kb * P && y < kh * P) { x = kb * P - 1; continue; }   // innen: überspringen
    const s = standBei(x, y), wx = kernX0 + x, wy = kernY0 + y;
    if (!s || s === 255 || wx < 0 || wy < 0 || wx >= B || wy >= H) continue;
    const a = s / 255, i = (wy * B + wx) * 4;
    D[i] = D[i] * (1 - a) + SCHATTEN[0] * a; D[i + 1] = D[i + 1] * (1 - a) + SCHATTEN[1] * a; D[i + 2] = D[i + 2] * (1 - a) + SCHATTEN[2] * a;
  }
  if (region === "mountains" && stand) felsrelief(D, B, H, C, stand, SR, SB, kernX0, kernY0, kb, kh, S, atlasPx, atlasB);
  u.putImageData(bild, 0, 0);
  // Brücken über die Flüsse des Umlands: Bohlen quer zum Weg, Geländer an beiden Seiten, ein Schatten auf dem Wasser darunter
  // (wie bruecken() in karte_malen.py, halb so groß)
  for (let y = 0; y < k.hoehe; y++) for (let x = 0; x < k.breite; x++) {
    const art = brueckeUeberWasser(k, x, y);
    if (!art) continue;
    const q = art === "quer", x0 = x * P, y0 = y * P;
    const rechteck = (a: number, b: number, w: number, h: number, f: string) => { u.fillStyle = f; q ? u.fillRect(x0 + a, y0 + b, w, h) : u.fillRect(x0 + b, y0 + a, h, w); };
    rechteck(0, P, P, 2, "rgba(8, 40, 70, 0.35)");
    rechteck(0, 2, P, P - 4, "rgb(134, 94, 60)");
    for (let s = 3; s < P; s += 4) rechteck(s, 3, 1, P - 6, "rgb(98, 66, 44)");
    for (const b of [0, P - 3]) { rechteck(0, b, P, 3, "rgb(70, 46, 34)"); rechteck(0, b + 1, P, 1, "rgb(150, 104, 66)"); }
  }
  // der fertige Kern (32 Pixel je Feld) in halber Größe darüber
  // Der Boden des Kerns läuft an seinen Rändern weich in den Boden des Umlands aus (statt an einer geraden Kante zu enden): Wiesen- und
  // Waldtöne gehen ineinander über, kein Rechteck mehr unter den Bäumen. Bäume, Häuser und die obere Schicht bleiben unverändert.
  {
    // Übergangskacheln statt Verwischen: In der Randzone entscheidet jede ganze Kachel (16 × 16), ob sie vom Kern oder vom Umland
    // stammt. Je näher am Rand, desto öfter das Umland. So gehen beide Böden mit echten Kachelkanten ineinander über, ohne Schleier.
    // Jede Ecke des 16-px-Rasters gehört zum Kern oder zum Umland (Abstand zur Kante wird weicher, mit Rauschen). Ein Feld mit
    // Ecken von beiden Seiten ist eine Übergangskachel: Die Kernseite nimmt die Pixel des fertigen Kerns, die Umlandseite den
    // schon farblich angeglichenen Umlandboden darunter. Es gibt also keine vorgebackene Kachel, die in Ton oder Muster abweichen könnte.
    const [weich, wx] = leinwand(kb * P, kh * P);
    const wd = new ImageData(new Uint8ClampedArray(kd.data), kd.width, kd.height);
    // Weiches Rauschen auf dem Gitter (je 3 Ecken ein Stützpunkt, dazwischen ausgeglichen): Die Grenze bildet zusammenhängende
    // Flächen statt eines Schachbretts aus einzelnen Kacheln.
    const glattesRauschen = (gx: number, gy: number): number => {
      const x0 = Math.floor(gx / 3), y0 = Math.floor(gy / 3);
      const fx = (gx / 3 - x0), fy = (gy / 3 - y0);
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const w = (a: number, b: number) => streu(a, b, S + 171);
      const oben = w(x0, y0) + (w(x0 + 1, y0) - w(x0, y0)) * sx;
      const unten = w(x0, y0 + 1) + (w(x0 + 1, y0 + 1) - w(x0, y0 + 1)) * sx;
      return oben + (unten - oben) * sy;
    };
    const eckeKern = (gx: number, gy: number): boolean => {
      const px = Math.min(kd.width - 1, gx * P), py = Math.min(kd.height - 1, gy * P);
      if (kd.data[(py * kd.width + px) * 4 + 3] < 200) return false;
      // Was der Maler fest in den Boden malt (Wasser, Mauern, Zäune, Felsbrocken, Felsboden …), bleibt beim Kern: Wo ein Feld davon an
      // die Ecke grenzt, gehört die Ecke zum Kern. Bäume und Büsche dürfen in den Übergang, wenn die Standmaske da ist: Was steht, bleibt
      // dann Pixel für Pixel vom Kern (unten). Ohne Maske bleiben auch sie beim Kern, sonst schnitte der Übergang Gras durch Stämme.
      const frei = stand ? ".,:*bfsxyuTDg" : ".,:*bfsxyu";
      for (const [cx, cy] of [[gx - 1, gy - 1], [gx, gy - 1], [gx - 1, gy], [gx, gy]] as const) {
        const ch = cx >= 0 && cy >= 0 && cx < kb && cy < kh ? k.raster[ky + cy]?.[kx + cx] : undefined;
        if (ch !== undefined && !frei.includes(ch)) return true;
      }
      const d =Math.min(gx * P, gy * P, kd.width - gx * P, kd.height - gy * P);
      if (d >= FEDER + P / 2) return true;
      const t = Math.max(0, (d - P / 2) / FEDER);   // äußerste Kachelreihe: immer Umland
      return glattesRauschen(gx + kx, gy + ky) < t;
    };
    for (let zy = 0; zy < kh; zy++) for (let zx = 0; zx < kb; zx++) {
      const ecken = [eckeKern(zx, zy), eckeKern(zx + 1, zy), eckeKern(zx, zy + 1), eckeKern(zx + 1, zy + 1)];
      const n = ecken.filter(Boolean).length;
      if (n === 4) continue;   // ganz im Kern: Kernbild bleibt
      for (let dy = 0; dy < P; dy++) for (let dx = 0; dx < P; dx++) {
        if (n > 0 && wang(+ecken[0], +ecken[1], +ecken[2], +ecken[3], dx, dy)) continue;   // Kernseite
        const x = zx * P + dx, y = zy * P + dy, j = (y * wd.width + x) * 4;
        const s = standBei(x, y);
        if (s === 255) continue;   // hier steht etwas (Stamm, Krone, Sockel): bleibt vom Kern
        if (s > 0) {   // Schatten des Kerns auf dem Boden des Umlands
          const a = s / 255, i = ((kernY0 + y) * B + kernX0 + x) * 4;
          wd.data[j] = D[i] * (1 - a) + SCHATTEN[0] * a; wd.data[j + 1] = D[i + 1] * (1 - a) + SCHATTEN[1] * a; wd.data[j + 2] = D[i + 2] * (1 - a) + SCHATTEN[2] * a;
          wd.data[j + 3] = 255;
        } else wd.data[j + 3] = 0;   // Umland scheint durch
      }
    }
    wx.putImageData(wd, 0, 0);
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
    // Schatten und untere Teile der Aufbauten in eigenen Lagen: Die Schatten liegen so unter allen Aufbauten auf dem Boden, und dort, wo
    // im Kern etwas steht (Standmaske 255), fallen sie nicht. Sonst dunkelten die Schatten der Bäume gleich vor der Kante die Kronen
    // der äußersten Kernreihe ab, in einem geraden Streifen.
    const [lageS, ls] = leinwand(B, H), [lageU, lu] = leinwand(B, H);
    const imKern = (x: number, y: number) => x >= kx && y >= ky && x < kx + kb && y < ky + kh;
    /** Baum im Randstreifen des Kerns: ganz in die obere Schicht, damit er über den Kronen des Kerns liegt (ungerade Unterkante statt Linie) */
    let ganzOben = false;
    /** Liegen südlich Bäume (Kern oder Umland), deckt deren Krone den Stamm: Dann bleibt der Stamm eines Randbaums weg, sonst läge er über den Kronen */
    let stammFrei = true;
    const px = atlasPx;
    const kronenZeilen = new Map<Sprite, number>();
    /** Zeilen der Krone von oben: Zeilen darunter, die schmaler als 40 % des Bildes sind, gehören zum Stamm */
    const kronenHoehe = (sp: Sprite): number => {
      const bekannt = kronenZeilen.get(sp);
      if (bekannt !== undefined) return bekannt;
      let n = sp.h;
      if (px) for (let r = sp.h - 1; r >= 0; r--) {
        let c = 0;
        for (let i = 0; i < sp.w; i++) if (px[((sp.y + r) * atlasB + sp.x + i) * 4 + 3] > 40) c++;
        if (c > 0.4 * sp.w) { n = r + 1; break; }
      }
      kronenZeilen.set(sp, n);
      return n;
    };
    const stempel = (name: string, cx: number, fy: number, hoch: number, wahl: number, dkl = false) => {
      const quelle = dkl ? quelleDunkel : quelleHell;
      const liste = SPRITES[name];
      if (!liste?.length) return;
      const sp = liste[Math.floor(wahl * liste.length) % liste.length];
      const x0 = Math.round(cx - sp.fx), y0 = Math.round(fy - sp.fy);
      const schnitt = ganzOben ? (stammFrei ? sp.h : kronenHoehe(sp)) : Math.max(0, Math.min(sp.h, Math.round(fy - hoch * P) - y0));   // so viele Zeilen ragen über das Standfeld hinaus
      if (ganzOben && !stammFrei) {
        o.drawImage(quelle, sp.x, sp.y, sp.w, schnitt, x0, y0, sp.w, schnitt);
        return;
      }
      // Flaches (der Hexenring aus Pilzen, hoch = 99) liegt am Boden und wirft keinen Schatten wie ein stehender Stein
      if (hoch < 99) {
        ls.fillStyle = "rgba(8,30,20,.3)";
        ls.beginPath(); ls.ellipse(cx, fy - 1, sp.w * 0.36, Math.max(2, sp.w * 0.12), 0, 0, 6.3); ls.fill();
      }
      if (sp.h > schnitt) lu.drawImage(quelle, sp.x, sp.y + schnitt, sp.w, sp.h - schnitt, x0, y0 + schnitt, sp.w, sp.h - schnitt);
      if (schnitt > 0) o.drawImage(quelle, sp.x, sp.y, sp.w, schnitt, x0, y0, sp.w, schnitt);
    };
    const istWald = (x: number, y: number) => "TD".includes(k.raster[y]?.[x] ?? "T");
    for (let y = 0; y < k.hoehe; y++) {
      for (let x = 0; x < k.breite; x++) {
        if (imKern(x, y)) {
          // Überlappung: In den äußeren Reihen des Kerns wachsen auf Waldfeldern auch Bäume des Umlands, außen dichter, innen seltener.
          // Ihre Kronen liegen über denen des Kerns und verdecken die gerade Kante. Wege, Häuser und Wasser bleiben frei.
          const tiefe = Math.min(x - kx, kx + kb - 1 - x, y - ky, ky + kh - 1 - y);
          if (tiefe >= UEBERLAPP || !"TD".includes(k.raster[y][x]) || streu(x, y, S + 171) > (tiefe === 0 ? 0.7 : 0.35)) continue;
        }
        ganzOben = imKern(x, y);
        stammFrei = !(istWald(x - 1, y + 1) || istWald(x, y + 1) || istWald(x + 1, y + 1));
        const z = k.raster[y][x];
        if (land && !land[y * k.breite + x]) continue;   // Himmel: in der Luft wächst nichts
        const cx = x * P + 8 + Math.round((streu(x, y, S + 130) - 0.5) * 7), fy = (y + 1) * P + Math.round((streu(x, y, S + 131) - 0.5) * 3);
        // dunkel oder hell: nach Wahrscheinlichkeit, die zum Dunkelanteil passt (weicher Übergang statt einer Kante)
        const dunkel = ab !== undefined && streu(x, y, S + 160) < dunkelAnteil(x + 0.5, y + 0.5);
        if (land && z === "T" && amPflaster(k, x, y)) stempel("fels", x * P + 8, y * P + 16, 1, streu(x, y, S + 134));   // Himmel, Osten: Fels statt Wolkenbusch
        else if (z === "T" || z === "D") {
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
      ganzOben = false;
      // Verstecke und andere Objekte, deren Grundriss in dieser Zeile endet
      for (const ob of k.objekte) {
        const bio = BIOTOP[ob.art as BiotopArt];
        if (imKern(ob.x, ob.y) || !bio || !SPRITES[ob.art] || ob.y + bio.t - 1 !== y) continue;
        if (land && !land[ob.y * k.breite + ob.x]) continue;
        // Flaches wie der Pilzring liegt ganz am Boden (unten): die Figur geht darüber, nicht dahinter
        stempel(ob.art, ob.x * P + (bio.b * P) / 2, (ob.y + bio.t) * P, bio.mitte ? 99 : bio.t, 0);
      }
    }
    if (stand) {
      const [maske, mx] = leinwand(kb * P, kh * P);
      const md = mx.createImageData(kb * P, kh * P);
      for (let y = 0; y < kh * P; y++) for (let x = 0; x < kb * P; x++) if (standBei(x, y) === 255) md.data[(y * kb * P + x) * 4 + 3] = 255;
      mx.putImageData(md, 0, 0);
      ls.globalCompositeOperation = "destination-out";
      ls.drawImage(maske, kernX0, kernY0);
      ls.globalCompositeOperation = "source-over";
    }
    u.drawImage(lageS, 0, 0);
    u.drawImage(lageU, 0, 0);
  }
  // Mythischer Wald: Nebel und Mondstrahlen liegen auch im Umland (wie im Kern, karte_malen.py), sonst steht an der Kernkante eine helle Wand
  // gegen den dunklen Wald. Die Schwaden laufen weich über die Kernkante hinweg; im Kern selbst liegen sie schon.
  if (region === "mythic_forest") {
    const [fog, fx] = leinwand(B, H);
    // Der Maler legt im Kern fast überall einen Dunstschleier von rund einem Viertel Deckkraft über Boden und Kronen (die Schwaden decken sich
    // gegenseitig, statt sich aufzuaddieren). Im Umland liegt derselbe Schleier gleichmäßig, dazu leichte Schwaden: So haben Kronen und Boden
    // innen und außen denselben Ton, und an der Kernkante entsteht keine Stufe.
    fx.fillStyle = "rgba(190,200,255,0.12)";
    fx.fillRect(0, 0, B, H);
    const anzahl = Math.round(((B * H) / (P * P)) * 0.17);
    for (let i = 0; i < anzahl; i++) {
      const cx = streu(i, 1, S + 700) * B, cy = streu(i, 2, S + 700) * H;
      const innen = cx > kernX0 + FEDER && cx < kernX1 - FEDER && cy > kernY0 + FEDER && cy < kernY1 - FEDER;
      if (innen) continue;
      const w = 40 + streu(i, 3, S + 700) * 70, h = 14 + streu(i, 4, S + 700) * 16;
      fx.fillStyle = `rgba(190,200,255,${(0.02 + streu(i, 5, S + 700) * 0.05).toFixed(3)})`;
      fx.beginPath(); fx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2); fx.fill();
    }
    // Mondstrahlen: schmale, schräge Lichtbahnen in Silberblau
    for (let i = 0; i < Math.round(((B * H) / (P * P)) * 0.012); i++) {
      const x0 = streu(i, 6, S + 701) * (B + 40) - 20, br = 8 + streu(i, 7, S + 701) * 14, hoehe = 90 + streu(i, 8, S + 701) * 130, y0 = streu(i, 9, S + 701) * (H - hoehe * 0.4) - 20;
      const innen = x0 > kernX0 && x0 < kernX1 && y0 > kernY0 && y0 < kernY1;
      if (innen) continue;
      fx.fillStyle = `rgba(190,215,255,${(0.07 + streu(i, 10, S + 701) * 0.07).toFixed(3)})`;
      fx.beginPath(); fx.moveTo(x0, y0); fx.lineTo(x0 + br, y0); fx.lineTo(x0 + br + hoehe * 0.35, y0 + hoehe); fx.lineTo(x0 + hoehe * 0.32, y0 + hoehe); fx.closePath(); fx.fill();
    }
    // Im Inneren des Kerns liegt schon der Dunst des Malers; nur ein schmaler Streifen (20 px) am Rand überlappt, damit nichts offen bleibt
    fx.clearRect(kernX0 + 20, kernY0 + 20, kb * P - 40, kh * P - 40);
    o.save(); o.filter = "blur(9px)"; o.drawImage(fog, 0, 0); o.restore();
  }
  return { unten, oben };
}

/** Farben des gemalten 3D-Bodens (wie B3 in karte_malen.py) */
const B3: Record<string, RGB> = {
  gras: [128, 196, 84], hell: [170, 216, 98], dunkel: [94, 166, 70], nacht: [62, 114, 78], wald: [66, 124, 60], weg: [224, 192, 142], wegrand: [184, 148, 100],
  feld: [234, 188, 64], feldstreif: [208, 156, 44], hoehle: [142, 110, 98], fels: [30, 24, 36], sand: [240, 224, 164], schlamm: [128, 112, 78], ufer: [120, 150, 84],
  wasser: [70, 198, 208], tief: [28, 134, 176], schaum: [220, 248, 242], pflaster: [206, 200, 188], erde: [112, 104, 100], erdhell: [138, 130, 118],
};
/** Kahle Landschaften ohne Gras und Waldboden (wie TROCKEN in karte_malen.py): Grundfarbe, hell, dunkel, Weg und unter Bäumen; Wasser und Ufer wie BODEN3_REGION */
const KAHL: Record<string, { grund: RGB; hell: RGB; dunkel: RGB; weg: RGB; wald: RGB }> = {
  desert: { grund: [226, 198, 138], hell: [244, 224, 168], dunkel: [198, 164, 110], weg: [196, 162, 112], wald: [198, 164, 110] },
  sea: { grund: [232, 214, 166], hell: [246, 236, 194], dunkel: [208, 188, 140], weg: [214, 192, 140], wald: [150, 172, 100] },
  ice: { grund: [236, 243, 251], hell: [252, 254, 255], dunkel: [200, 216, 234], weg: [214, 226, 242], wald: [196, 214, 230] },
  sky: { grund: [242, 240, 252], hell: [255, 255, 255], dunkel: [208, 206, 236], weg: [224, 224, 246], wald: [214, 214, 242] },
};
const B3_REGION: Record<string, Partial<Record<string, RGB>>> = {
  sea: { sand: [244, 232, 184], ufer: [200, 196, 150], wasser: [36, 142, 210], tief: [16, 76, 160], schaum: [232, 248, 252] },
  ice: { sand: [240, 246, 252], ufer: [214, 232, 244], wasser: [150, 214, 232], tief: [96, 170, 206], schaum: [250, 254, 255] },
  sky: { sand: [246, 246, 254], ufer: [228, 232, 250], wasser: [170, 208, 246], tief: [120, 170, 232], schaum: [255, 255, 255] },
  rainforest: { gras: [62, 150, 70], hell: [94, 184, 84], dunkel: [34, 112, 60], nacht: [22, 86, 56], wald: [26, 96, 52], weg: [176, 140, 92], wegrand: [120, 94, 60], sand: [150, 130, 82], schlamm: [120, 104, 70], ufer: [60, 110, 60], wasser: [46, 150, 130], tief: [22, 96, 96], schaum: [196, 232, 214] },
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
  const friedhof = region === "graveyard", kahl = KAHL[region], B3r: Record<string, RGB> = { ...B3, ...(B3_REGION[region] ?? {}) } as Record<string, RGB>;
  const [boden, bx] = leinwand(B, H);
  const [wasser, wx] = leinwand(B, H);
  const bild = bx.createImageData(B, H), maske = wx.createImageData(B, H);
  const D = bild.data, M = maske.data;
  let hatWasser = false;
  const z = (x: number, y: number) => {
    const fx = Math.max(0, Math.min(k.breite - 1, x)), fy = Math.max(0, Math.min(k.hoehe - 1, y)), c = k.raster[fy][fx];
    return c === "b" && brueckeUeberWasser(k, fx, fy) ? "~" : c;
  };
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
    const c: number[] = friedhof ? [...B3r.erde] : kahl ? [...kahl.grund] : [...B3r.gras];
    if (friedhof) mische(c, B3r.erdhell, Math.max(0, fleck - 0.5) * 1.6);
    else if (kahl) { mische(c, kahl.hell, Math.max(0, fleck - 0.5) * 1.6); mische(c, kahl.dunkel, Math.max(0, 0.5 - fleck) * 1.4); }
    else { mische(c, B3r.hell, Math.max(0, fleck - 0.5) * 1.8); mische(c, B3r.dunkel, Math.max(0, 0.5 - fleck) * 1.8); }
    if (ab !== undefined && MATSCH[region] && !friedhof) {
      // Marsch: weicher Verlauf über 9 Felder, dunkel und matschig (wie MATSCH im Kachelbild)
      const lauf = Math.max(0, Math.min(1, (x / Q - kx - (ab - 3)) / 9 + (fleck - 0.5) * 0.14));
      const t = lauf * lauf * (3 - 2 * lauf);
      mische(c, B3r.nacht, 0.85 * t);
      mische(c, [92, 76, 48], Math.min(0.85, t * 0.3 + Math.max(0, Math.min(0.7, (0.5 - fleck) * 1.6)) * t));
    } else if (ab !== undefined && zx - kx >= ab && !friedhof) mische(c, B3r.nacht, 0.85);
    mische(c, kahl ? kahl.wald : B3r.wald, anteil(x, y, "TD", 5) * (friedhof ? 0.35 : kahl ? 0.4 : 0.75));
    const feld = anteil(x, y, "f", 2);
    if (feld > 0) { mische(c, B3r.feld, feld); if (y % 5 < 2) mische(c, B3r.feldstreif, feld * 0.7); }
    const hoehle = anteil(x, y, "uxy", 2), fels = anteil(x, y, "V", 2);
    if (fels > 0 || hoehle > 0) { mische(c, B3r.fels, Math.max(fels, hoehle)); mische(c, B3r.hoehle, hoehle); }
    mische(c, B3r.pflaster, anteil(x, y, "s", 2));
    const weg = anteil(x, y, ",b", 2);
    if (weg > 0) { mische(c, B3r.wegrand, Math.min(1, weg * 1.6) * 0.55); mische(c, kahl ? kahl.weg : B3r.weg, Math.max(0, Math.min(1, (weg - 0.35) * 2.2))); }
    const nass = anteil(x, y, "~l", 2), feucht = anteil(x, y, "~l", 5);
    if (feucht > 0) {
      mische(c, B3r.ufer, Math.min(1, feucht * 1.4) * 0.6);
      mische(c, ab === 0 ? B3r.schlamm : B3r.sand, Math.max(0, Math.min(1, (feucht - 0.3) * 3)));
      const w: number[] = [...B3r.wasser];
      mische(w, B3r.tief, anteil(x, y, "~l", 9) > 0.99 ? 0.7 : 0);
      mische(c, w as RGB, Math.min(1, nass * 1.5));
      if (nass > 0.3 && nass < 0.7) mische(c, B3r.schaum, 0.5);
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
const MAL_VERSION = 38;   // 38: breitere Wege im 3D-Boden, Felsterrassen im Gebirge. 37: runde Klippen (Topografie, Wald). 33: Himmel mit schwebenden Wegen über Luft und Sternen, Unterwelt in drei Reichen. 32: die Sackgassen zwischen Gebirge und Himmel sind zugewachsen. 31: Gebietsbauten in Wüste, Regenwald, Meer, Eis und Himmel. 30: Türen an den Türmen der Burg (Wachstube). 29: Flüsse laufen ins Umland weiter (mit Brücken), Wald mit Übergangskacheln, Stadttor, Übergang durch Baumreihen (Standmaske), Waldboden im Umland wie im Kern, Schatten über die Kernkante, Fels der Berge läuft ins Umland, Umlandschatten nur auf den Boden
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
