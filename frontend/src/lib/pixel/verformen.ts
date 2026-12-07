/**
 * Pixel-Studio: Auswahl drehen und verformen — auf Palettenwerten (0 = durchsichtig), ohne Mischfarben.
 *
 * Drehen »glatt« folgt RotSprite: erst dreimal Scale2x (8-fach, Kanten bleiben pixelig-rund), dann
 * mit nächstem Nachbarn drehen und in der Mitte jedes Zielpixels abtasten. Vielfache von 90° sind exakt.
 * Verformen: »kippen« dreht die Fläche in 3D um die senkrechte (y) oder waagrechte (x) Achse, mit
 * Perspektive — die nahe Seite wird größer, die ferne kleiner. »bogen« und »welle« biegen die Achse:
 * Spalten (Achse x) bzw. Zeilen (Achse y) werden gegeneinander verschoben.
 */

export interface Teil { teil: Uint8Array; w: number; h: number }

/** Scale2x (EPX) auf Palettenwerten */
export function scale2x({ teil: z, w, h }: Teil): Teil {
  const n = new Uint8Array(w * h * 4), W = w * 2;
  const at = (x: number, y: number) => z[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1);
    let e0 = p, e1 = p, e2 = p, e3 = p;
    if (c === a && c !== d && a !== b) e0 = a;
    if (a === b && a !== c && b !== d) e1 = b;
    if (d === c && d !== b && c !== a) e2 = c;
    if (b === d && b !== a && d !== c) e3 = d;
    n[(2 * y) * W + 2 * x] = e0; n[(2 * y) * W + 2 * x + 1] = e1; n[(2 * y + 1) * W + 2 * x] = e2; n[(2 * y + 1) * W + 2 * x + 1] = e3;
  }
  return { teil: n, w: W, h: h * 2 };
}

/** um `grad` im Uhrzeigersinn drehen; das Ergebnis ist so groß wie das gedrehte Rechteck */
export function drehenTeil(t: Teil, grad: number, glatt = true): Teil {
  const g = ((grad % 360) + 360) % 360, rad = g * Math.PI / 180;
  // Rundungsfehler bei 90°-Vielfachen vermeiden
  const c = g % 90 === 0 ? Math.round(Math.cos(rad)) : Math.cos(rad), s = g % 90 === 0 ? Math.round(Math.sin(rad)) : Math.sin(rad);
  const W = Math.max(1, Math.round(Math.abs(t.w * c) + Math.abs(t.h * s))), H = Math.max(1, Math.round(Math.abs(t.w * s) + Math.abs(t.h * c)));
  let q = t, f = 1;
  if (glatt && g % 90 !== 0) while (f < 8 && q.w * q.h * 4 <= 4_200_000) { q = scale2x(q); f *= 2; }
  const n = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x + 0.5 - W / 2, v = y + 0.5 - H / 2;
    // rückwärts drehen (gegen den Uhrzeigersinn)
    const sx = (u * c + v * s + t.w / 2) * f, sy = (-u * s + v * c + t.h / 2) * f;
    const ix = Math.floor(sx), iy = Math.floor(sy);
    if (ix >= 0 && iy >= 0 && ix < q.w && iy < q.h) n[y * W + x] = q.teil[iy * q.w + ix];
  }
  return { teil: n, w: W, h: H };
}

export type VerformArt = "kippen" | "bogen" | "welle";
export interface VerformOptionen {
  art: VerformArt;
  /** kippen: Drehachse; bogen/welle: die Achse, die gebogen wird */
  achse: "x" | "y";
  /** kippen: Winkel in Grad (−80…80); bogen/welle: Ausschlag in Pixeln */
  wert: number;
  /** welle: Zahl der Wellen über die Breite */
  wellen: number;
}
export const STANDARD_VERFORMEN: VerformOptionen = { art: "kippen", achse: "y", wert: 0, wellen: 1 };

/** auf ein Teil anwenden (gibt ein neues, ggf. größeres Teil zurück) */
export function verformen(t: Teil, o: VerformOptionen): Teil {
  if (!o.wert) return { teil: t.teil.slice(), w: t.w, h: t.h };
  // für Achse x die Rolle von Breite und Höhe tauschen: transponieren, wie Achse y rechnen, zurück
  if (o.achse === "x") return transponiert(verformen(transponiert(t), { ...o, achse: "y" }));
  return o.art === "kippen" ? kippenY(t, o.wert) : biegenY(t, o);
}

function transponiert({ teil, w, h }: Teil): Teil {
  const n = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) n[x * h + y] = teil[y * w + x];
  return { teil: n, w: h, h: w };
}

/** 3D-Drehung um die senkrechte Achse mit Perspektive: Kamera im Abstand 2,5 × Größe */
function kippenY(t: Teil, grad: number): Teil {
  const a = Math.max(-85, Math.min(85, grad)) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const D = 2.5 * Math.max(t.w, t.h), hw = t.w / 2, hh = t.h / 2;
  // Ausdehnung der projizierten Ecken (symmetrisch, damit die Mitte bleibt)
  let um = 0, vm = 0;
  for (const xs of [-hw, hw]) for (const ys of [-hh, hh]) {
    const k = D / (D + xs * s);
    um = Math.max(um, Math.abs(xs * c * k)); vm = Math.max(vm, Math.abs(ys * k));
  }
  const W = Math.max(1, Math.ceil(um) * 2), H = Math.max(1, Math.ceil(vm) * 2), n = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x + 0.5 - W / 2, v = y + 0.5 - H / 2, nenner = c * D - u * s;
    if (nenner <= 0) continue;
    const xs = u * D / nenner, ys = v * (D + xs * s) / D;
    const ix = Math.floor(xs + hw), iy = Math.floor(ys + hh);
    if (ix >= 0 && iy >= 0 && ix < t.w && iy < t.h) n[y * W + x] = t.teil[iy * t.w + ix];
  }
  return { teil: n, w: W, h: H };
}

/** Zeilen waagrecht verschieben: Bogen (Parabel, Mitte am weitesten) oder Welle (Sinus) entlang y */
function biegenY(t: Teil, o: VerformOptionen): Teil {
  const k = Math.round(o.wert), betrag = Math.abs(k);
  const versatz = (y: number) => {
    const r = (y + 0.5) / t.h;
    return o.art === "bogen" ? Math.round(k * (1 - (2 * r - 1) ** 2)) + (k < 0 ? betrag : 0)
      : Math.round(k * Math.sin(2 * Math.PI * Math.max(0.5, o.wellen) * r)) + betrag;
  };
  const W = t.w + (o.art === "bogen" ? betrag : 2 * betrag), n = new Uint8Array(W * t.h);
  for (let y = 0; y < t.h; y++) {
    const d = versatz(y);
    for (let x = 0; x < t.w; x++) n[y * W + x + d] = t.teil[y * t.w + x];
  }
  return { teil: n, w: W, h: t.h };
}
