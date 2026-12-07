/**
 * Pixel-Studio: Bilder importieren — reine Rechnung, ohne Canvas.
 *
 * Ablauf (`importBauen`): Hintergrund freistellen (am Original, je Rasterfeld) → Raster zerschneiden →
 * jedes Feld auf die Zielgröße bringen → Farben gemeinsam für alle Felder reduzieren (Median-Cut, dann
 * k-Means) → erst danach auf eine feste Palette abbilden (falls gewählt) → Pixel einsetzen, auf Wunsch mit
 * Floyd-Steinberg-Dithering (dann direkt gegen die feste Palette). Hat das Bild ohnehin höchstens so viele Farben, bleiben sie exakt.
 * Ein Raster mit mehreren Zeilen bekommt je Zeile einen Tag (4×4-Sheet: stehen, laufen, angreifen, spezial).
 */
import { hexZuRgb, MAX_BILDER, MAX_SEITE, neuesProjekt, rgbZuHex, type Projekt } from "./dokument";

export interface Rgba { d: Uint8ClampedArray; w: number; h: number }
type Rgb = [number, number, number];

export type HintergrundArt = "aus" | "rand" | "hell" | "farbe";
export interface ImportOptionen {
  spalten: number; zeilen: number;
  /** Größe eines Bildes im Projekt */
  zielW: number; zielH: number;
  /** Verkleinern: Mittelwert der Fläche (glatt, gut für KI-/Foto-Pixelart) oder nächster Pixel (hart) */
  skalierung: "mittel" | "naechster";
  /** aus · rand = vom Rand her die Randfarbe fluten · hell = vom Rand her helles Grau/Weiß fluten · farbe = eine Farbe überall */
  hg: HintergrundArt;
  /** feste Hintergrundfarbe (sonst häufigste Randfarbe) */
  hgFarbe?: Rgb | null;
  /** Farbabstand für rand/farbe (0…255) */
  toleranz: number;
  /** Mindesthelligkeit für »hell« (180…252) */
  hell: number;
  /** so viele Pixel breit wird der helle Saum an der Kante noch entfernt (0…3) */
  saum: number;
  /** Fluten je Rasterfeld (sonst nur vom Bildrand) */
  jeFeld: boolean;
  /** eingeschlossene Flächen in Hintergrundfarbe ab dieser Größe in Pixeln entfernen (0 = aus) */
  lochGroesse: number;
  /** eingeschlossene Flächen entfernen, die im Nachbarbild derselben Zeile offener Hintergrund sind */
  lochFolge: boolean;
  /** Deckkraft darunter gilt als durchsichtig */
  alphaSchwelle: number;
  /** Anzahl Farben nach dem Reduzieren (2…255) */
  farben: number;
  /** feste Palette, auf die nach dem Reduzieren abgebildet wird (null = eigene Farben) */
  palette: string[] | null;
  dither: "aus" | "floyd";
  /** Tag-Namen je Zeile */
  tags: string[];
  leereWeg: boolean;
  dauer: number;
}

export const SHEET_TAGS = ["stehen", "laufen", "angreifen", "spezial"];

export const STANDARD_IMPORT: ImportOptionen = {
  spalten: 1, zeilen: 1, zielW: 32, zielH: 32, skalierung: "mittel",
  hg: "aus", hgFarbe: null, toleranz: 40, hell: 224, saum: 1, jeFeld: true, lochGroesse: 0, lochFolge: true, alphaSchwelle: 128,
  farben: 32, palette: null, dither: "aus", tags: SHEET_TAGS, leereWeg: true, dauer: 120,
};

/** ab dieser Größe gilt ein Bild als Sprite-Sheet (Figuren sind selten größer, auch wenn die Leinwand mehr kann) */
const SHEET_AB = 256;

/** Startwerte zu einem Bild: große quadratische Bilder gelten als 4×4-Sheet, sonst Felder bis 256 px */
export function importVorschlag(w: number, h: number): ImportOptionen {
  let spalten = 1, zeilen = 1;
  if (w === h && w > SHEET_AB) spalten = zeilen = 4;
  else { spalten = Math.ceil(w / SHEET_AB); zeilen = Math.ceil(h / SHEET_AB); }
  const fw = Math.floor(w / spalten), fh = Math.floor(h / zeilen);
  const f = Math.min(1, MAX_SEITE / Math.max(fw, fh));
  return {
    ...STANDARD_IMPORT, spalten, zeilen,
    zielW: Math.max(1, Math.round(fw * f)), zielH: Math.max(1, Math.round(fh * f)),
    hg: spalten * zeilen > 1 ? "rand" : "aus",
  };
}

// ---- Farbabstand (grob wahrnehmungsgewichtet)
const abstand = (r: number, g: number, b: number, c: Rgb) => 2 * (r - c[0]) ** 2 + 4 * (g - c[1]) ** 2 + 3 * (b - c[2]) ** 2;
/** Toleranz 0…255 als Grenze für `abstand` */
const grenze = (t: number) => 9 * t * t;

// ---- Hintergrund

/** häufigste Farbe auf dem Rand eines Rechtecks (auf 4 Bit je Kanal gerundet, Mittelwert der Gruppe) */
export function randFarbe(b: Rgba, x0 = 0, y0 = 0, w = b.w, h = b.h): Rgb {
  const zahl = new Map<number, [number, number, number, number]>();
  const nimm = (x: number, y: number) => {
    const o = (y * b.w + x) * 4;
    if (b.d[o + 3] < 20) return;
    const k = ((b.d[o] >> 4) << 8) | ((b.d[o + 1] >> 4) << 4) | (b.d[o + 2] >> 4);
    const s = zahl.get(k) ?? [0, 0, 0, 0];
    s[0] += b.d[o]; s[1] += b.d[o + 1]; s[2] += b.d[o + 2]; s[3]++;
    zahl.set(k, s);
  };
  for (let x = x0; x < x0 + w; x++) { nimm(x, y0); nimm(x, y0 + h - 1); }
  for (let y = y0; y < y0 + h; y++) { nimm(x0, y); nimm(x0 + w - 1, y); }
  let best: [number, number, number, number] = [255, 255, 255, 0];
  for (const s of zahl.values()) if (s[3] > best[3]) best = s;
  if (!best[3]) return [255, 255, 255];
  return [best[0] / best[3], best[1] / best[3], best[2] / best[3]];
}

/** Felder des Rasters als Rechtecke (Rest am Rand fällt weg) */
export function felder(w: number, h: number, spalten: number, zeilen: number) {
  const fw = Math.floor(w / spalten), fh = Math.floor(h / zeilen), aus: { x: number; y: number; w: number; h: number; zeile: number }[] = [];
  for (let r = 0; r < zeilen; r++) for (let c = 0; c < spalten; c++) aus.push({ x: c * fw, y: r * fh, w: fw, h: fh, zeile: r });
  return aus;
}

/**
 * Hintergrund durchsichtig machen (gibt ein neues Bild zurück).
 *
 * rand/hell fluten vom (Feld-)Rand her. Eingeschlossene Flächen in Hintergrundfarbe — zwischen Beinen, unter
 * Flügeln — erreicht das Fluten nicht. Sie fallen in einem zweiten Schritt weg, wenn sie mindestens `lochGroesse`
 * Pixel groß sind, oder mit `lochFolge`, wenn im Nachbarbild derselben Zeile (davor/danach) mindestens die Hälfte
 * dieser Stelle offener Hintergrund ist: Ein Flügel schließt die Lücke nur in einem Bild, Augen und Lichter
 * liegen dagegen in jedem Bild in der Figur.
 */
export function hintergrundEntfernen(q: Rgba, o: Pick<ImportOptionen, "hg" | "hgFarbe" | "toleranz" | "hell" | "saum" | "jeFeld" | "spalten" | "zeilen" | "alphaSchwelle"> & Partial<Pick<ImportOptionen, "lochGroesse" | "lochFolge">>): Rgba {
  const b: Rgba = { d: new Uint8ClampedArray(q.d), w: q.w, h: q.h };
  if (o.hg === "aus") return b;
  const d = b.d, W = b.w, g = grenze(o.toleranz);
  const bereiche = o.jeFeld && o.spalten * o.zeilen > 1 ? felder(W, b.h, o.spalten, o.zeilen) : [{ x: 0, y: 0, w: W, h: b.h, zeile: 0 }];
  const stand = bereiche.map(f => {
    const farbe = o.hgFarbe ?? randFarbe(b, f.x, f.y, f.w, f.h);
    const istHg = (i: number) => {
      const p = i * 4;
      if (d[p + 3] < o.alphaSchwelle) return true;
      if (o.hg === "hell") {
        const mn = Math.min(d[p], d[p + 1], d[p + 2]), mx = Math.max(d[p], d[p + 1], d[p + 2]);
        return mn >= o.hell && mx - mn <= 32;
      }
      return abstand(d[p], d[p + 1], d[p + 2], farbe) <= g;
    };
    const imSaum = (i: number) => {
      const p = i * 4;
      if (o.hg === "hell") {
        const mn = Math.min(d[p], d[p + 1], d[p + 2]), mx = Math.max(d[p], d[p + 1], d[p + 2]);
        return mn > o.hell - 36 && mx - mn < 38;
      }
      return abstand(d[p], d[p + 1], d[p + 2], farbe) <= g * 4;
    };
    const frei = new Uint8Array(f.w * f.h); // 1 = Hintergrund (lokale Koordinaten)
    const lok = (x: number, y: number) => (y - f.y) * f.w + (x - f.x);
    if (o.hg === "farbe") {
      for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) if (istHg(y * W + x)) frei[lok(x, y)] = 1;
    } else {
      const schlange = new Int32Array(f.w * f.h);
      let kopf = 0, ende = 0;
      const rein = (x: number, y: number) => {
        const l = lok(x, y);
        if (!frei[l] && istHg(y * W + x)) { frei[l] = 1; schlange[ende++] = l; }
      };
      for (let x = f.x; x < f.x + f.w; x++) { rein(x, f.y); rein(x, f.y + f.h - 1); }
      for (let y = f.y; y < f.y + f.h; y++) { rein(f.x, y); rein(f.x + f.w - 1, y); }
      while (kopf < ende) {
        const l = schlange[kopf++], x = f.x + (l % f.w), y = f.y + ((l / f.w) | 0);
        if (x > f.x) rein(x - 1, y);
        if (x < f.x + f.w - 1) rein(x + 1, y);
        if (y > f.y) rein(x, y - 1);
        if (y < f.y + f.h - 1) rein(x, y + 1);
      }
    }
    return { f, frei, istHg, imSaum, offen: frei.slice() };
  });

  // eingeschlossene Flächen in Hintergrundfarbe (nur beim Fluten; »farbe« nimmt ohnehin alles)
  const groesse = o.lochGroesse ?? 0, folge = !!o.lochFolge && bereiche.length > 1;
  if (o.hg !== "farbe" && (groesse > 0 || folge)) stand.forEach(({ f, frei, istHg, offen }, k) => {
    const nachbarn = folge ? [stand[k - 1], stand[k + 1]].filter(n => n && n.f.zeile === f.zeile && n.f.w === f.w && n.f.h === f.h) : [];
    const gesehen = new Uint8Array(f.w * f.h);
    for (let start = 0; start < f.w * f.h; start++) {
      if (offen[start] || gesehen[start] || !istHg((f.y + ((start / f.w) | 0)) * W + f.x + (start % f.w))) continue;
      // eine eingeschlossene Fläche einsammeln (4er-Nachbarn)
      const flaeche = [start], stapel = [start];
      gesehen[start] = 1;
      while (stapel.length) {
        const l = stapel.pop()!, lx = l % f.w, ly = (l / f.w) | 0;
        for (const [nx, ny] of [[lx - 1, ly], [lx + 1, ly], [lx, ly - 1], [lx, ly + 1]]) {
          if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h) continue;
          const m = ny * f.w + nx;
          if (!gesehen[m] && !offen[m] && istHg((f.y + ny) * W + f.x + nx)) { gesehen[m] = 1; flaeche.push(m); stapel.push(m); }
        }
      }
      const offenNebenan = nachbarn.some(n => flaeche.filter(l => n.offen[l]).length * 2 >= flaeche.length);
      if ((groesse > 0 && flaeche.length >= groesse) || offenNebenan) for (const l of flaeche) frei[l] = 1;
    }
  });

  for (const { f, frei, imSaum } of stand) {
    // Saum: helle/ähnliche Kantenpixel neben dem Hintergrund (Anti-Aliasing-Reste) nach und nach weg
    for (let s = 0; s < o.saum; s++) {
      const weg: number[] = [];
      for (let ly = 0; ly < f.h; ly++) for (let lx = 0; lx < f.w; lx++) {
        const l = ly * f.w + lx;
        if (frei[l]) continue;
        const nb = (lx > 0 && frei[l - 1]) || (lx < f.w - 1 && frei[l + 1]) || (ly > 0 && frei[l - f.w]) || (ly < f.h - 1 && frei[l + f.w]);
        if (nb && imSaum((f.y + ly) * W + f.x + lx)) weg.push(l);
      }
      for (const l of weg) frei[l] = 1;
    }
    for (let ly = 0; ly < f.h; ly++) for (let lx = 0; lx < f.w; lx++) if (frei[ly * f.w + lx]) d[((f.y + ly) * W + f.x + lx) * 4 + 3] = 0;
  }
  return b;
}

// ---- Zerschneiden und Skalieren

export function ausschneidenRgba(b: Rgba, x: number, y: number, w: number, h: number): Rgba {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) d.set(b.d.subarray(((y + j) * b.w + x) * 4, ((y + j) * b.w + x + w) * 4), j * w * 4);
  return { d, w, h };
}

/** auf nw × nh bringen: »mittel« mittelt die Fläche (deckkraftgewichtet), »naechster« nimmt die Mitte */
export function skalierenRgba(b: Rgba, nw: number, nh: number, art: "mittel" | "naechster"): Rgba {
  if (nw === b.w && nh === b.h) return { d: new Uint8ClampedArray(b.d), w: nw, h: nh };
  const d = new Uint8ClampedArray(nw * nh * 4);
  const fx = b.w / nw, fy = b.h / nh;
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    const o = (y * nw + x) * 4;
    if (art === "naechster" || (fx <= 1 && fy <= 1)) {
      const p = (Math.min(b.h - 1, Math.floor((y + 0.5) * fy)) * b.w + Math.min(b.w - 1, Math.floor((x + 0.5) * fx))) * 4;
      d[o] = b.d[p]; d[o + 1] = b.d[p + 1]; d[o + 2] = b.d[p + 2]; d[o + 3] = b.d[p + 3];
      continue;
    }
    const x0 = Math.floor(x * fx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * fx)), y0 = Math.floor(y * fy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * fy));
    let r = 0, g = 0, bl = 0, a = 0, n = 0;
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
      const p = (j * b.w + i) * 4, al = b.d[p + 3];
      r += b.d[p] * al; g += b.d[p + 1] * al; bl += b.d[p + 2] * al; a += al; n++;
    }
    if (a) { d[o] = r / a; d[o + 1] = g / a; d[o + 2] = bl / a; }
    d[o + 3] = a / n;
  }
  return { d, w: nw, h: nh };
}

// ---- Farben reduzieren

/** deckende Pixel aller Bilder als RGB-Folge (bei sehr vielen Pixeln nur eine gleichmäßige Stichprobe) */
function stichprobe(bilder: Rgba[], schwelle: number, max: number): Uint8Array {
  let n = 0;
  for (const b of bilder) for (let i = 3; i < b.d.length; i += 4) if (b.d[i] >= schwelle) n++;
  const schritt = Math.max(1, Math.ceil(n / max)), aus = new Uint8Array(Math.ceil(n / schritt) * 3);
  let k = 0, z = 0;
  for (const b of bilder) for (let i = 0; i < b.d.length; i += 4) {
    if (b.d[i + 3] < schwelle) continue;
    if (z++ % schritt) continue;
    aus[k++] = b.d[i]; aus[k++] = b.d[i + 1]; aus[k++] = b.d[i + 2];
  }
  return aus.subarray(0, k);
}

/** Median-Cut: die Box mit der größten Spanne × Anzahl wird am Median ihres breitesten Kanals geteilt */
export function medianCut(px: Uint8Array, max: number): Rgb[] {
  const n = px.length / 3;
  if (!n) return [];
  const alle = new Int32Array(n);
  for (let i = 0; i < n; i++) alle[i] = i;
  const kasten = (idx: Int32Array) => {
    const mn = [255, 255, 255], mx = [0, 0, 0];
    for (const i of idx) for (let c = 0; c < 3; c++) { const v = px[i * 3 + c]; if (v < mn[c]) mn[c] = v; if (v > mx[c]) mx[c] = v; }
    const sp = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], kanal = sp.indexOf(Math.max(...sp));
    return { idx, kanal, wert: sp[kanal] * idx.length };
  };
  const kaesten = [kasten(alle)];
  while (kaesten.length < max) {
    let best = -1;
    for (let k = 0; k < kaesten.length; k++) if (kaesten[k].idx.length > 1 && kaesten[k].wert > 0 && (best < 0 || kaesten[k].wert > kaesten[best].wert)) best = k;
    if (best < 0) break;
    const { idx, kanal } = kaesten[best];
    const sortiert = Int32Array.from(idx).sort((a, b) => px[a * 3 + kanal] - px[b * 3 + kanal]);
    const m = sortiert.length >> 1;
    kaesten.splice(best, 1, kasten(sortiert.subarray(0, m)), kasten(sortiert.subarray(m)));
  }
  return kaesten.map(({ idx }) => {
    let r = 0, g = 0, b = 0;
    for (const i of idx) { r += px[i * 3]; g += px[i * 3 + 1]; b += px[i * 3 + 2]; }
    return [r / idx.length, g / idx.length, b / idx.length] as Rgb;
  });
}

function naechste(pal: Rgb[], r: number, g: number, b: number): number {
  let best = 0, bd = Infinity;
  for (let k = 0; k < pal.length; k++) { const d = abstand(r, g, b, pal[k]); if (d < bd) { bd = d; best = k; } }
  return best;
}

/** k-Means (Lloyd) ab Startfarben; leere Gruppen behalten ihre Farbe */
export function kMeans(px: Uint8Array, start: Rgb[], runden = 6): Rgb[] {
  const pal = start.map(c => [...c] as Rgb), n = px.length / 3;
  for (let r = 0; r < runden; r++) {
    const summe = new Float64Array(pal.length * 4);
    for (let i = 0; i < n; i++) {
      const k = naechste(pal, px[i * 3], px[i * 3 + 1], px[i * 3 + 2]);
      summe[k * 4] += px[i * 3]; summe[k * 4 + 1] += px[i * 3 + 1]; summe[k * 4 + 2] += px[i * 3 + 2]; summe[k * 4 + 3]++;
    }
    for (let k = 0; k < pal.length; k++) if (summe[k * 4 + 3]) pal[k] = [summe[k * 4] / summe[k * 4 + 3], summe[k * 4 + 1] / summe[k * 4 + 3], summe[k * 4 + 2] / summe[k * 4 + 3]];
  }
  return pal.map(c => c.map(Math.round) as Rgb);
}

/** gemeinsame Palette (höchstens `max` Farben) für alle Bilder; wenige Farben bleiben exakt */
export function farbenReduzieren(bilder: Rgba[], max: number, schwelle = 128): Rgb[] {
  const genau = new Map<number, Rgb>();
  for (const b of bilder) {
    for (let i = 0; i < b.d.length && genau.size <= max; i += 4) {
      if (b.d[i + 3] < schwelle) continue;
      const k = (b.d[i] << 16) | (b.d[i + 1] << 8) | b.d[i + 2];
      if (!genau.has(k)) genau.set(k, [b.d[i], b.d[i + 1], b.d[i + 2]]);
    }
    if (genau.size > max) break;
  }
  if (genau.size <= max) return [...genau.values()];
  const px = stichprobe(bilder, schwelle, max > 64 ? 24000 : 40000);
  return kMeans(px, medianCut(px, max));
}

/** Pixel auf die Palette setzen (Wert 1…n, 0 = durchsichtig); Floyd-Steinberg verteilt den Fehler nur auf deckende Nachbarn */
export function aufPaletteSetzen(b: Rgba, pal: Rgb[], dither: "aus" | "floyd", schwelle = 128): Uint8Array {
  const n = b.w * b.h, z = new Uint8Array(n);
  // Merkliste: 6 Bit je Kanal → Palettenwert
  const merk = new Int16Array(1 << 18).fill(-1);
  const finde = (r: number, g: number, bl: number) => {
    const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (bl >> 2);
    if (merk[k] < 0) merk[k] = naechste(pal, r, g, bl);
    return merk[k];
  };
  if (dither === "aus" || !pal.length) {
    for (let i = 0; i < n; i++) if (b.d[i * 4 + 3] >= schwelle && pal.length) z[i] = finde(b.d[i * 4], b.d[i * 4 + 1], b.d[i * 4 + 2]) + 1;
    return z;
  }
  const f = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { f[i * 3] = b.d[i * 4]; f[i * 3 + 1] = b.d[i * 4 + 1]; f[i * 3 + 2] = b.d[i * 4 + 2]; }
  const deckt = (i: number) => b.d[i * 4 + 3] >= schwelle;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x;
    if (!deckt(i)) continue;
    const r = Math.max(0, Math.min(255, f[i * 3])), g = Math.max(0, Math.min(255, f[i * 3 + 1])), bl = Math.max(0, Math.min(255, f[i * 3 + 2]));
    const k = finde(r, g, bl);
    z[i] = k + 1;
    const er = r - pal[k][0], eg = g - pal[k][1], eb = bl - pal[k][2];
    const gib = (dx: number, dy: number, a: number) => {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || xx >= b.w || yy >= b.h) return;
      const j = yy * b.w + xx;
      if (!deckt(j)) return;
      f[j * 3] += er * a; f[j * 3 + 1] += eg * a; f[j * 3 + 2] += eb * a;
    };
    gib(1, 0, 7 / 16); gib(-1, 1, 3 / 16); gib(0, 1, 5 / 16); gib(1, 1, 1 / 16);
  }
  return z;
}

const helligkeit = ([r, g, b]: Rgb) => 0.3 * r + 0.59 * g + 0.11 * b;

// ---- alles zusammen

export interface ImportErgebnis { projekt: Projekt; felder: number; leer: number }

export function importBauen(q: Rgba, o: ImportOptionen): ImportErgebnis {
  const frei = hintergrundEntfernen(q, o);
  const zw = Math.max(1, Math.min(MAX_SEITE, o.zielW)), zh = Math.max(1, Math.min(MAX_SEITE, o.zielH));
  const liste = felder(q.w, q.h, Math.max(1, o.spalten), Math.max(1, o.zeilen))
    .map(f => ({ zeile: f.zeile, bild: skalierenRgba(ausschneidenRgba(frei, f.x, f.y, f.w, f.h), zw, zh, o.skalierung) }));
  const leer = (b: Rgba) => { for (let i = 3; i < b.d.length; i += 4) if (b.d[i] >= o.alphaSchwelle) return false; return true; };
  const genommen = (o.leereWeg ? liste.filter(f => !leer(f.bild)) : liste).slice(0, MAX_BILDER);
  const bilder = genommen.length ? genommen : liste.slice(0, 1);

  // erst reduzieren, dann (falls gewählt) die reduzierten Farben auf die feste Palette abbilden
  const anzahl = Math.max(2, Math.min(255, o.farben));
  let reduziert = farbenReduzieren(bilder.map(f => f.bild), anzahl, o.alphaSchwelle);
  let palette: string[], abb: number[] | null = null;
  if (o.palette?.length) {
    const fest = o.palette.map(hexZuRgb);
    palette = [...o.palette];
    // mit Dithering direkt gegen die feste Palette (sonst gäbe es nichts zu mischen)
    if (o.dither === "floyd") reduziert = fest;
    else abb = reduziert.map(c => naechste(fest, c[0], c[1], c[2]) + 1);
  } else {
    reduziert = reduziert.sort((a, b) => helligkeit(a) - helligkeit(b));
    palette = reduziert.map(c => rgbZuHex(c[0], c[1], c[2]));
    if (!palette.length) palette = ["#000000"];
  }

  const p = neuesProjekt(zw, zh, palette), id = p.ebenen[0].id;
  p.zellen[id] = bilder.map(f => {
    const z = aufPaletteSetzen(f.bild, reduziert, o.dither, o.alphaSchwelle);
    if (abb) for (let i = 0; i < z.length; i++) if (z[i]) z[i] = abb[z[i] - 1];
    return z;
  });
  p.bilder = bilder.map(() => ({ dauer: Math.max(20, o.dauer) }));
  if (o.zeilen > 1) {
    for (let r = 0; r < o.zeilen; r++) {
      const ks = bilder.map((f, k) => (f.zeile === r ? k : -1)).filter(k => k >= 0);
      if (ks.length) p.tags.push({ name: (o.tags[r]?.trim() || `zeile ${r + 1}`).slice(0, 30), von: ks[0], bis: ks[ks.length - 1] });
    }
  }
  return { projekt: p, felder: liste.length, leer: liste.length - genommen.length };
}
