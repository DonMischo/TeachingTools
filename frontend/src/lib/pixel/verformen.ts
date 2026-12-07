/**
 * Pixel-Studio: Auswahl drehen und verformen — auf Palettenwerten (0 = durchsichtig), ohne Mischfarben.
 *
 * Drehen »glatt« folgt RotSprite: erst dreimal Scale2x (8-fach, Kanten bleiben pixelig-rund), dann
 * mit nächstem Nachbarn drehen und in der Mitte jedes Zielpixels abtasten. Vielfache von 90° sind exakt.
 * Verformen: »kippen« dreht die Fläche in 3D um die senkrechte (y), die waagrechte (x) und die Blick-Achse
 * (z), alles in einem Schritt und mit Perspektive — die nahe Seite wird größer, die ferne kleiner. »bogen« und »welle« biegen die Achse:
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
/**
 * 3D annehmen: flach (Blatt), gewölbt (Kreis → Kugel), Block (Quadrat → Würfel), auto wählt nach der Form;
 * »ansichten« baut den Körper aus einem Vorder- und einem Seitenbild (braucht das Seitenbild, sonst flach)
 */
export type Koerper = "flach" | "gewoelbt" | "block" | "auto" | "ansichten";
type Huelle = Exclude<Koerper, "flach" | "ansichten">;
export const KOERPER: { id: Koerper; label: string; text: string }[] = [
  { id: "flach", label: "flach", text: "wie ein Blatt Papier" },
  { id: "auto", label: "automatisch", text: "fast rechteckig → Block, sonst gewölbt" },
  { id: "gewoelbt", label: "gewölbt", text: "nach innen dicker: ein Kreis wird eine Kugel" },
  { id: "block", label: "Block", text: "um die kürzere Seite herausgezogen: ein Quadrat wird ein Würfel" },
  { id: "ansichten", label: "Vorder- + Seitenbild", text: "das aktuelle Bild ist vorn, ein zweites Bild die Seite; dazwischen entstehen die Übergänge" },
];
export interface VerformOptionen {
  art: VerformArt;
  /** bogen/welle: die Achse, die gebogen wird (kippen nimmt alle drei Winkel) */
  achse: "x" | "y";
  /** kippen: Winkel um die senkrechte Achse y in Grad (wie eine Tür); bogen/welle: Ausschlag in Pixeln */
  wert: number;
  /** kippen: Winkel um die waagrechte Achse x (wie eine Klappe) */
  kippX: number;
  /** kippen: Winkel in der Bildebene (z) */
  kippZ: number;
  /** kippen: welcher Körper hinter dem Bild angenommen wird */
  koerper: Koerper;
  /** welle: Zahl der Wellen über die Breite */
  wellen: number;
}
export const STANDARD_VERFORMEN: VerformOptionen = { art: "kippen", achse: "y", wert: 0, kippX: 0, kippZ: 0, koerper: "flach", wellen: 1 };

/** ändert die Verformung etwas? */
export const verformAktiv = (o: VerformOptionen) => o.wert !== 0 || (o.art === "kippen" && (o.kippX !== 0 || o.kippZ !== 0));
/** dieselbe Art ohne Ausschlag */
export const verformNull = (o: VerformOptionen): VerformOptionen => ({ ...o, wert: 0, kippX: 0, kippZ: 0 });

/** auf ein Teil anwenden (gibt ein neues, ggf. größeres Teil zurück) */
export function verformen(t: Teil, o: VerformOptionen, seite?: Teil | null): Teil {
  if (!verformAktiv(o)) return { teil: t.teil.slice(), w: t.w, h: t.h };
  if (o.art === "kippen") return o.koerper === "ansichten" && seite ? ansichtenDrehen(t, seite, o.wert, o.kippX, o.kippZ) : drehen3d(t, o.wert, o.kippX, o.kippZ, o.koerper);
  // für Achse x die Rolle von Breite und Höhe tauschen: transponieren, wie Achse y rechnen, zurück
  if (o.achse === "x") return transponiert(verformen(transponiert(t), { ...o, achse: "y" }));
  return biegenY(t, o);
}

function transponiert({ teil, w, h }: Teil): Teil {
  const n = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) n[x * h + y] = teil[y * w + x];
  return { teil: n, w: h, h: w };
}

type M3 = number[][];
const mal = (a: M3, b: M3): M3 => a.map(z => [0, 1, 2].map(j => z[0] * b[0][j] + z[1] * b[1][j] + z[2] * b[2][j]));

/**
 * 3D-Drehung der Fläche mit Perspektive (Kamera im Abstand 2,5 × Größe): erst `umZ` in der Bildebene, dann
 * `umY` um die senkrechte, dann `umX` um die waagrechte Achse. Positive Winkel holen die rechte bzw. untere
 * Seite nach hinten. Über 90° sieht man die Rückseite (gespiegelt).
 */
/** Bilder der Objektachsen x, y, z nach der Drehung (erst z, dann y, dann x) */
function achsen(umY: number, umX: number, umZ: number) {
  const r = (g: number) => [Math.cos(g * Math.PI / 180), Math.sin(g * Math.PI / 180)];
  const [cy, sy] = r(umY), [cx, sx] = r(umX), [cz, sz] = r(umZ);
  const R = mal(mal([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], [[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]]), [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]);
  return { ex: [R[0][0], R[1][0], R[2][0]], ey: [R[0][1], R[1][1], R[2][1]], nv: [R[0][2], R[1][2], R[2][2]] };
}

export function drehen3d(t: Teil, umY: number, umX = 0, umZ = 0, koerper: Koerper = "flach"): Teil {
  const { ex, ey, nv } = achsen(umY, umX, umZ);
  if (koerper !== "flach" && koerper !== "ansichten") return koerperDrehen(t, ex, ey, nv, koerper);
  const D = 2.5 * Math.max(t.w, t.h), hw = t.w / 2, hh = t.h / 2;
  // Ausdehnung der projizierten Ecken (symmetrisch, damit die Mitte bleibt)
  let um = 0, vm = 0;
  for (const xs of [-hw, hw]) for (const ys of [-hh, hh]) {
    const k = D / (D + xs * ex[2] + ys * ey[2]);
    um = Math.max(um, Math.abs((xs * ex[0] + ys * ey[0]) * k)); vm = Math.max(vm, Math.abs((xs * ex[1] + ys * ey[1]) * k));
  }
  const W = Math.max(1, Math.ceil(um - 1e-9) * 2), H = Math.max(1, Math.ceil(vm - 1e-9) * 2), n = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // Sehstrahl von der Kamera (0, 0, −D) durch (u, v, 0) mit der gedrehten Ebene schneiden
    const u = x + 0.5 - W / 2, v = y + 0.5 - H / 2, nd = nv[0] * u + nv[1] * v + nv[2] * D;
    if (Math.abs(nd) < 1e-9) continue;
    const s = nv[2] * D / nd;
    if (s <= 0) continue;
    const P = [s * u, s * v, s * D - D];
    const ix = Math.floor(P[0] * ex[0] + P[1] * ex[1] + P[2] * ex[2] + hw), iy = Math.floor(P[0] * ey[0] + P[1] * ey[1] + P[2] * ey[2] + hh);
    if (ix >= 0 && iy >= 0 && ix < t.w && iy < t.h) n[y * W + x] = t.teil[iy * t.w + ix];
  }
  return { teil: n, w: W, h: H };
}

/**
 * Halbe Dicke je Pixel für den angenommenen Körper. »gewölbt«: aus dem Abstand zum Rand (Chamfer 1/√2);
 * mit R = größter Abstand wird die Dicke √(d·(2R − d)) — beim Kreis genau eine Kugel. »block«: überall
 * die halbe kürzere Seite des Inhalts — beim Quadrat ein Würfel.
 */
export function dicken(t: Teil, koerper: Huelle): Float32Array {
  const { teil: z, w, h } = t, n = w * h, d = new Float32Array(n);
  let x0 = w, x1 = -1, y0 = h, y1 = -1, belegt = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (z[y * w + x]) { belegt++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (!belegt) return d;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const art = koerper === "auto" ? (belegt / (bw * bh) >= 0.9 ? "block" : "gewoelbt") : koerper;
  if (art === "block") { for (let i = 0; i < n; i++) if (z[i]) d[i] = Math.min(bw, bh) / 2; return d; }
  const INF = 1e9, S = Math.SQRT2;
  for (let i = 0; i < n; i++) d[i] = z[i] ? INF : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[y * w + x])
    d[y * w + x] = Math.min(d[y * w + x], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + S, at(x + 1, y - 1) + S);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) if (d[y * w + x])
    d[y * w + x] = Math.min(d[y * w + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + S, at(x - 1, y + 1) + S);
  // Abstand von der Pixelmitte zum Rand: am Rand ½
  let R = 0;
  for (let i = 0; i < n; i++) if (z[i]) { d[i] -= 0.5; R = Math.max(R, d[i]); }
  for (let i = 0; i < n; i++) if (z[i]) d[i] = Math.max(0.5, Math.sqrt(d[i] * (2 * R - d[i])));
  return d;
}

/**
 * Körper drehen: jedes Pixel ist eine Säule von −Dicke bis +Dicke in der Farbe des Pixels (das Bild geht
 * wie ein Dia durch den Körper). Gezeichnet wird nur die Hülle — Deckel und Seitenwände —, je Pixel in
 * halben Schritten, mit Tiefenpuffer und Perspektive.
 */
function koerperDrehen(t: Teil, ex: number[], ey: number[], nv: number[], koerper: Huelle): Teil {
  const { teil: z, w, h } = t, d = dicken(t, koerper);
  let dm = 0.5;
  for (let i = 0; i < d.length; i++) dm = Math.max(dm, d[i]);
  // Kamera weiter weg als beim Blatt: sonst wirkt die Vorderseite eines Blocks deutlich größer als das Bild
  const D = 6 * Math.max(w, h, 2 * dm), hw = w / 2, hh = h / 2;
  const proj = (x: number, y: number, q: number) => {
    const P0 = x * ex[0] + y * ey[0] + q * nv[0], P1 = x * ex[1] + y * ey[1] + q * nv[1], P2 = x * ex[2] + y * ey[2] + q * nv[2], k = D / (D + P2);
    return [P0 * k, P1 * k, P2];
  };
  let um = 0, vm = 0;
  for (const x of [-hw, hw]) for (const y of [-hh, hh]) for (const q of [-dm, dm]) { const [u, v] = proj(x, y, q); um = Math.max(um, Math.abs(u)); vm = Math.max(vm, Math.abs(v)); }
  const W = Math.max(1, Math.ceil(um - 1e-9) * 2), H = Math.max(1, Math.ceil(vm - 1e-9) * 2);
  const n = new Uint8Array(W * H), tiefe = new Float32Array(W * H).fill(Infinity);
  const dd = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = z[y * w + x];
    if (!c) continue;
    const di = d[y * w + x], nb = Math.min(dd(x - 1, y), dd(x + 1, y), dd(x, y - 1), dd(x, y + 1));
    // nur die Hülle: Deckel vorn/hinten oder eine Wand, wo die Nachbarsäule dünner ist (|q| ≥ m); das Innere wird übersprungen
    const m = Math.min(di - 0.75, nb), q0 = -di + 0.25;
    for (let q = q0; q < di; q += 0.5) {
      if (Math.abs(q) < m) { q = q0 + Math.ceil((m - q0) / 0.5) * 0.5 - 0.5; continue; }
      for (const oy of [0.25, 0.75]) for (const ox of [0.25, 0.75]) {
        const [u, v, tz] = proj(x + ox - hw, y + oy - hh, q);
        const X = Math.floor(u + W / 2), Y = Math.floor(v + H / 2);
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const i = Y * W + X;
        if (tz < tiefe[i]) { tiefe[i] = tz; n[i] = c; }
      }
    }
  }
  return { teil: n, w: W, h: H };
}

/**
 * Zwei Ansichten (»visual hull«): Das Vorderbild gibt Breite und Höhe, das Seitenbild (gleiche Zeilen) die
 * Tiefe — ein Würfelchen ist da, wo beide Bilder an dieser Stelle belegt sind. Jede sichtbare Fläche nimmt die
 * Farbe der Ansicht, zu der sie zeigt: Seitenwände das Seitenbild, alle anderen das Vorderbild. Ohne
 * Perspektive (parallel), damit 0° genau das Vorderbild und +90° um y genau das Seitenbild zeigt.
 */
export function ansichtenDrehen(front: Teil, seite: Teil, umY: number, umX = 0, umZ = 0): Teil {
  const { w, h } = front, sh = Math.min(h, seite.h);
  let s0 = seite.w, s1 = -1;
  for (let y = 0; y < sh; y++) for (let j = 0; j < seite.w; j++) if (seite.teil[y * seite.w + j]) { s0 = Math.min(s0, j); s1 = Math.max(s1, j); }
  if (s1 < 0) return drehen3d(front, umY, umX, umZ);
  // Drehpunkt auf ganzen Pixeln, damit 0° und 90° Pixel genau auf Pixel legen (auch bei ungerader Größe)
  const T = s1 - s0 + 1, hw = Math.floor(w / 2), hh = Math.floor(h / 2), hd = Math.floor(T / 2), { ex, ey, nv } = achsen(umY, umX, umZ);
  const F = (x: number, y: number) => front.teil[y * w + x];
  const S = (k: number, y: number) => (y < sh ? seite.teil[y * seite.w + s0 + k] : 0);
  // Tiefe k = 0 ist die linke Spalte des Seitenbilds: bei +90° um y zeigt sie nach links, also z = hd − k − ½
  const drin = (x: number, y: number, k: number) => x >= 0 && y >= 0 && k >= 0 && x < w && y < h && k < T && !!F(x, y) && !!S(k, y);
  // Richtung zur Kamera in Objektkoordinaten
  const zuKamera = [-ex[2], -ey[2], -nv[2]];
  const RICHT: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const proj = (x: number, y: number, z: number) => [x * ex[0] + y * ey[0] + z * nv[0], x * ex[1] + y * ey[1] + z * nv[1], x * ex[2] + y * ey[2] + z * nv[2]];
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const x of [-hw, w - hw]) for (const y of [-hh, h - hh]) for (const z of [hd - T, hd]) {
    const [u, v] = proj(x, y, z);
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  // Ursprung auf ganze Pixel legen: bei 0° landet jedes Pixel genau auf sich selbst
  const U = Math.floor(u0 + 1e-6), V = Math.floor(v0 + 1e-6);
  const W = Math.max(1, Math.ceil(u1 - 1e-6) - U), H = Math.max(1, Math.ceil(v1 - 1e-6) - V);
  const n = new Uint8Array(W * H), tiefe = new Float32Array(W * H).fill(Infinity);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!F(x, y)) continue;
    for (let k = 0; k < T; k++) {
      if (!S(k, y)) continue;
      // die offene Seite, die am meisten zur Kamera zeigt, bestimmt die Farbe; ganz innen: nichts zeichnen
      let best = -2, farbe = 0;
      for (const [dx, dy, dz] of RICHT) {
        if (drin(x + dx, y + dy, k - dz)) continue;
        const s = dx * zuKamera[0] + dy * zuKamera[1] + dz * zuKamera[2];
        if (s > best) { best = s; farbe = dx ? S(k, y) : F(x, y); }
      }
      if (!farbe) continue;
      for (const oz of [0.25, 0.75]) for (const oy of [0.25, 0.75]) for (const ox of [0.25, 0.75]) {
        const [u, v, tz] = proj(x + ox - hw, y + oy - hh, hd - k - 1 + oz);
        const X = Math.floor(u - U), Y = Math.floor(v - V);
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const i = Y * W + X;
        if (tz < tiefe[i]) { tiefe[i] = tz; n[i] = farbe; }
      }
    }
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
