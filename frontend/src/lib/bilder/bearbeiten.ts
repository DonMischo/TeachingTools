/**
 * Bildbearbeitung ohne Canvas: die Befehle des IrfanView-Trainers (drehen, spiegeln, Graustufen,
 * Negativ, Farbkorrektur, Freistellen) und die Fälschungen für »Echt oder bearbeitet?«.
 */
import { farbAbstand, neuesRaster, skalieren, type Raster, type Rgb } from "./raster";
import { pixi } from "./bildfunk";

const kopie = (r: Raster): Raster => ({ w: r.w, h: r.h, d: new Uint8ClampedArray(r.d) });

export function drehen(r: Raster, rechts: boolean): Raster {
  const out = neuesRaster(r.h, r.w);
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const nx = rechts ? r.h - 1 - y : y, ny = rechts ? x : r.w - 1 - x;
    const i = (y * r.w + x) * 4, o = (ny * out.w + nx) * 4;
    out.d[o] = r.d[i]; out.d[o + 1] = r.d[i + 1]; out.d[o + 2] = r.d[i + 2];
  }
  return out;
}

export function spiegeln(r: Raster, waagrecht: boolean): Raster {
  const out = kopie(r);
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const sx = waagrecht ? r.w - 1 - x : x, sy = waagrecht ? y : r.h - 1 - y;
    const i = (sy * r.w + sx) * 4, o = (y * r.w + x) * 4;
    out.d[o] = r.d[i]; out.d[o + 1] = r.d[i + 1]; out.d[o + 2] = r.d[i + 2];
  }
  return out;
}

export function graustufen(r: Raster): Raster {
  const out = kopie(r);
  for (let i = 0; i < r.w * r.h; i++) {
    const g = 0.299 * r.d[i * 4] + 0.587 * r.d[i * 4 + 1] + 0.114 * r.d[i * 4 + 2];
    out.d[i * 4] = out.d[i * 4 + 1] = out.d[i * 4 + 2] = g;
  }
  return out;
}

export function negativ(r: Raster): Raster {
  const out = kopie(r);
  for (let i = 0; i < r.w * r.h; i++) for (let c = 0; c < 3; c++) out.d[i * 4 + c] = 255 - r.d[i * 4 + c];
  return out;
}

/** Helligkeit −255…255 addieren, Kontrast −100…100 um die Mitte strecken, Sättigung −100…100. */
export function farbkorrektur(r: Raster, helligkeit: number, kontrast: number, saettigung = 0): Raster {
  const out = kopie(r), k = (100 + kontrast) / 100, s = (100 + saettigung) / 100;
  for (let i = 0; i < r.w * r.h; i++) {
    const g = 0.299 * r.d[i * 4] + 0.587 * r.d[i * 4 + 1] + 0.114 * r.d[i * 4 + 2];
    for (let c = 0; c < 3; c++) {
      const v = g + (r.d[i * 4 + c] - g) * s;
      out.d[i * 4 + c] = (v - 128) * k + 128 + helligkeit;
    }
  }
  return out;
}

export function freistellen(r: Raster, x: number, y: number, w: number, h: number): Raster {
  const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
  const ww = Math.max(1, Math.min(r.w - x0, Math.round(w))), hh = Math.max(1, Math.min(r.h - y0, Math.round(h)));
  const out = neuesRaster(ww, hh);
  for (let yy = 0; yy < hh; yy++) for (let xx = 0; xx < ww; xx++) {
    const i = ((y0 + yy) * r.w + x0 + xx) * 4, o = (yy * ww + xx) * 4;
    out.d[o] = r.d[i]; out.d[o + 1] = r.d[i + 1]; out.d[o + 2] = r.d[i + 2];
  }
  return out;
}

export type Rahmen = { x: number; y: number; w: number; h: number };

/** Ganzzahliger Rahmen, ins Bild geschnitten. */
function rahmen(r: Raster, m: Rahmen) {
  const x0 = Math.max(0, Math.round(m.x)), y0 = Math.max(0, Math.round(m.y));
  return { x0, y0, x1: Math.min(r.w, Math.round(m.x + m.w)), y1: Math.min(r.h, Math.round(m.y + m.h)) };
}

/** »Ausschneiden - Markierung« (innen = true) bzw. »… außerhalb der Markierung«: mit der Hintergrundfarbe füllen. */
export function ausschneiden(r: Raster, m: Rahmen, innen = true, farbe: Rgb = [255, 255, 255]): Raster {
  const out = kopie(r), { x0, y0, x1, y1 } = rahmen(r, m);
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    if ((x >= x0 && x < x1 && y >= y0 && y < y1) !== innen) continue;
    const i = (y * r.w + x) * 4;
    out.d[i] = farbe[0]; out.d[i + 1] = farbe[1]; out.d[i + 2] = farbe[2];
  }
  return out;
}

/** »Einfügen«: ein kopiertes Stück an (x, y) setzen, über den Rand Ragendes fällt weg. */
export function einfuegen(r: Raster, stueck: Raster, x: number, y: number): Raster {
  const out = kopie(r), ox = Math.round(x), oy = Math.round(y);
  for (let yy = 0; yy < stueck.h; yy++) for (let xx = 0; xx < stueck.w; xx++) {
    const tx = ox + xx, ty = oy + yy;
    if (tx < 0 || ty < 0 || tx >= r.w || ty >= r.h) continue;
    const i = (yy * stueck.w + xx) * 4, o = (ty * r.w + tx) * 4;
    out.d[o] = stueck.d[i]; out.d[o + 1] = stueck.d[i + 1]; out.d[o + 2] = stueck.d[i + 2];
  }
  return out;
}

/** »Auto-Korrektur«: je Farbkanal das dunkelste und hellste 0,5 % auf 0 und 255 strecken (Tonwertkorrektur). */
export function autokorrektur(r: Raster): Raster {
  const out = kopie(r), n = r.w * r.h, rand = Math.floor(n * 0.005);
  for (let c = 0; c < 3; c++) {
    const hist = new Array(256).fill(0);
    for (let i = 0; i < n; i++) hist[r.d[i * 4 + c]]++;
    let lo = 0, hi = 255, s = 0;
    while (lo < 255 && (s += hist[lo]) <= rand) lo++;
    s = 0;
    while (hi > 0 && (s += hist[hi]) <= rand) hi--;
    if (hi <= lo) continue;
    for (let i = 0; i < n; i++) out.d[i * 4 + c] = ((r.d[i * 4 + c] - lo) * 255) / (hi - lo);
  }
  return out;
}

/** »Farbe ersetzen«: alle Pixel, die höchstens `toleranz` von `alt` entfernt sind, werden `neu`. */
export function farbeErsetzen(r: Raster, alt: Rgb, neu: Rgb, toleranz: number): Raster {
  const out = kopie(r);
  for (let i = 0; i < r.w * r.h; i++) {
    if (farbAbstand([r.d[i * 4], r.d[i * 4 + 1], r.d[i * 4 + 2]], alt) > toleranz) continue;
    out.d[i * 4] = neu[0]; out.d[i * 4 + 1] = neu[1]; out.d[i * 4 + 2] = neu[2];
  }
  return out;
}

/** »Schärfen«: Kanten betonen (Pixel ×5 minus die vier Nachbarn). */
export function schaerfen(r: Raster): Raster {
  const out = kopie(r), p = (x: number, y: number, c: number) => r.d[(Math.min(r.h - 1, Math.max(0, y)) * r.w + Math.min(r.w - 1, Math.max(0, x))) * 4 + c];
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) for (let c = 0; c < 3; c++)
    out.d[(y * r.w + x) * 4 + c] = 5 * p(x, y, c) - p(x - 1, y, c) - p(x + 1, y, c) - p(x, y - 1, c) - p(x, y + 1, c);
  return out;
}

// ── Fälschungen ──────────────────────────────────────────────────────────────

function farbton(c: Rgb | number[]): { h: number; s: number; v: number } {
  const [r, g, b] = [c[0] / 255, c[1] / 255, c[2] / 255], mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx };
}
function ausHsv(h: number, s: number, v: number): Rgb {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/** Alle bläulichen, kräftigen Pixel bekommen einen anderen Farbton (Haare, Licht). */
function haarfarbe(r: Raster): Raster {
  const out = kopie(r);
  for (let i = 0; i < r.w * r.h; i++) {
    const t = farbton([r.d[i * 4], r.d[i * 4 + 1], r.d[i * 4 + 2]]);
    if (t.h > 170 && t.h < 250 && t.s > 0.25) {
      const c = ausHsv((t.h + 130) % 360, t.s, t.v);
      out.d[i * 4] = c[0]; out.d[i * 4 + 1] = c[1]; out.d[i * 4 + 2] = c[2];
    }
  }
  return out;
}

/** Schmaler gemacht: auf 82 % Breite gestaucht, Ränder mit der Randfarbe aufgefüllt. */
function schmaler(r: Raster): Raster {
  const w = Math.round(r.w * 0.82), s = skalieren(r, w, r.h), out = kopie(r), off = Math.floor((r.w - w) / 2);
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const sx = Math.max(0, Math.min(w - 1, x - off)), i = (y * w + sx) * 4, o = (y * r.w + x) * 4;
    out.d[o] = s.d[i]; out.d[o + 1] = s.d[i + 1]; out.d[o + 2] = s.d[i + 2];
  }
  return out;
}

/** »Beauty-Filter«: hautfarbene Pixel weichzeichnen und aufhellen. */
function beauty(r: Raster): Raster {
  const out = kopie(r), R = 4;
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const i = (y * r.w + x) * 4, t = farbton([r.d[i], r.d[i + 1], r.d[i + 2]]);
    if (!(t.h >= 5 && t.h <= 45 && t.s > 0.15 && t.v > 0.35)) continue;
    const s = [0, 0, 0];
    let n = 0;
    for (let yy = Math.max(0, y - R); yy <= Math.min(r.h - 1, y + R); yy++) for (let xx = Math.max(0, x - R); xx <= Math.min(r.w - 1, x + R); xx++) {
      const k = (yy * r.w + xx) * 4;
      if (farbAbstand([r.d[k], r.d[k + 1], r.d[k + 2]], [r.d[i], r.d[i + 1], r.d[i + 2]]) > 60) continue;
      s[0] += r.d[k]; s[1] += r.d[k + 1]; s[2] += r.d[k + 2]; n++;
    }
    for (let c = 0; c < 3; c++) out.d[i + c] = s[c] / n + 18;
  }
  return out;
}

/** Ein Aufkleber hineinkopiert: Pixi, 64 Pixel groß, unten rechts. */
function aufkleber(r: Raster): Raster {
  const out = kopie(r), p = pixi(64), x0 = r.w - 100, y0 = r.h - 96;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const i = (y * 64 + x) * 4, o = ((y0 + y) * r.w + x0 + x) * 4;
    // nur die Figur: Himmelsverlauf und Boden von Pixis Bild bleiben weg
    const t = y / 63, himmel: Rgb = [255 + (120 - 255) * t, 150 + (70 - 150) * t, 150 + (160 - 150) * t];
    const c: Rgb = [p.d[i], p.d[i + 1], p.d[i + 2]];
    if (farbAbstand(c, himmel) < 6 || farbAbstand(c, [90, 50, 120]) < 6 || farbAbstand(c, [70, 45, 95]) < 6) continue;
    out.d[o] = p.d[i]; out.d[o + 1] = p.d[i + 1]; out.d[o + 2] = p.d[i + 2];
  }
  return out;
}

/** Wärmer und bunter — wie ein Insta-Filter. */
function filter(r: Raster): Raster {
  const out = farbkorrektur(r, 6, 12, 45);
  for (let i = 0; i < r.w * r.h; i++) { out.d[i * 4] += 14; out.d[i * 4 + 2] -= 14; }
  return out;
}

export type Faelschung = { id: string; titel: string; machen: (r: Raster) => Raster; spur: string; frage: string };

export const FAELSCHUNGEN: Faelschung[] = [
  { id: "spiegeln", titel: "gespiegelt", machen: r => spiegeln(r, true),
    spur: "Schau auf das Schriftzeichen am Puzzleteil: Es ist spiegelverkehrt! Schrift verrät Spiegelungen oft.",
    frage: "Ist ein gespiegeltes Bild schon »gefälscht«? Wann wäre es schlimm (z. B. bei einer Landkarte, einem Tatort)?" },
  { id: "haare", titel: "Haarfarbe getauscht", machen: haarfarbe,
    spur: "Fast keine Spur — nur wer das Original kennt, merkt es. Gerade deshalb ist so etwas schwer zu erkennen.",
    frage: "Woher weißt du, wie etwas »wirklich« aussieht? Wo könntest du das Original finden (Bildrückwärtssuche)?" },
  { id: "schmal", titel: "schmaler gemacht", machen: schmaler,
    spur: "Runde Dinge (Augen, Kopf) wirken oval, alles ist etwas zu schmal. So werden Körper in Werbung und Social Media »schlanker« gemacht.",
    frage: "Wie fühlt man sich, wenn man sich mit bearbeiteten Körpern vergleicht? Sollten bearbeitete Fotos gekennzeichnet werden?" },
  { id: "beauty", titel: "Beauty-Filter", machen: beauty,
    spur: "Die Haut ist glatt wie Plastik und heller — feine Schattierungen sind weg.",
    frage: "Beauty-Filter sind in vielen Apps automatisch an. Ist das noch ein echtes Foto von dir?" },
  { id: "einfuegen", titel: "etwas hineinkopiert", machen: aufkleber,
    spur: "Pixi passt nicht dazu: anderer Stil, harte Kanten, falsches Licht. Hineinkopiertes verrät sich oft an Rändern und Schatten.",
    frage: "Mit KI kann man heute Dinge hineinsetzen, die perfekt passen. Woran erkennst du dann noch etwas?" },
  { id: "filter", titel: "Farbfilter", machen: filter,
    spur: "Alles wirkt wärmer und bunter als normal. Viele merken das gar nicht.",
    frage: "Ist ein Filter eine Fälschung oder nur Geschmack? Wo ist für dich die Grenze?" },
];
