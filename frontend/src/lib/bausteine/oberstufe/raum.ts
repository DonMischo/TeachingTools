/**
 * Vektoren im Raum und was der 3D-Raum zeichnen kann. Koordinaten wie in der
 * Schule: x₁ nach vorn, x₂ nach rechts, x₃ nach oben.
 */
export type V3 = [number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mal = (k: number, a: V3): V3 => [k * a[0], k * a[1], k * a[2]];
export const skalar = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const kreuz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const betrag = (a: V3) => Math.hypot(...a);
export const einheit = (a: V3): V3 => { const l = betrag(a); return l ? mal(1 / l, a) : [0, 0, 0]; };
export const spat = (a: V3, b: V3, c: V3) => skalar(kreuz(a, b), c);
export const null3 = (a: V3) => betrag(a) < 1e-9;
export const kollinear = (a: V3, b: V3) => null3(kreuz(a, b));
const GRAD = 180 / Math.PI;
const klemm = (x: number) => Math.max(-1, Math.min(1, x));

/** Winkel zwischen zwei Vektoren, 0° bis 180° */
export const winkel = (a: V3, b: V3) => Math.acos(klemm(skalar(a, b) / (betrag(a) * betrag(b)))) * GRAD;
/** Schnittwinkel von Geraden oder von Ebenen (über die Normalen), 0° bis 90° */
export const spitz = (a: V3, b: V3) => Math.acos(klemm(Math.abs(skalar(a, b)) / (betrag(a) * betrag(b)))) * GRAD;
/** Schnittwinkel Gerade–Ebene */
export const winkelGE = (r: V3, n: V3) => 90 - spitz(r, n);

export type Gerade = { p: V3; r: V3 };
/** Ebene n · x = d */
export type Ebene = { n: V3; d: number };
export const auf = (g: Gerade, t: number) => add(g.p, mal(t, g.r));
export const ebeneAus = (p: V3, u: V3, v: V3): Ebene => { const n = kreuz(u, v); return { n, d: skalar(n, p) }; };

/** Parameter von q auf g, null wenn q nicht darauf liegt */
export function punktprobe(g: Gerade, q: V3): number | null {
  const w = sub(q, g.p);
  if (!null3(kreuz(w, g.r))) return null;
  return skalar(w, g.r) / skalar(g.r, g.r);
}

export type Lage = "identisch" | "parallel" | "schneiden" | "windschief";
export function lage(g: Gerade, h: Gerade): { art: Lage; s?: V3; t?: number; u?: number } {
  const w = sub(h.p, g.p), c = kreuz(g.r, h.r);
  if (null3(c)) return { art: null3(kreuz(w, g.r)) ? "identisch" : "parallel" };
  if (Math.abs(skalar(w, c)) > 1e-9) return { art: "windschief" };
  const t = skalar(kreuz(w, h.r), c) / skalar(c, c), u = skalar(kreuz(w, g.r), c) / skalar(c, c);
  return { art: "schneiden", s: auf(g, t), t, u };
}

export type LageGE = "enthalten" | "parallel" | "schneiden";
export function schnittGE(g: Gerade, e: Ebene): { art: LageGE; s?: V3; t?: number } {
  const k = skalar(g.r, e.n), rest = e.d - skalar(g.p, e.n);
  if (Math.abs(k) < 1e-9) return { art: Math.abs(rest) < 1e-9 ? "enthalten" : "parallel" };
  const t = rest / k;
  return { art: "schneiden", s: auf(g, t), t };
}

/** Schnittgerade zweier Ebenen, null wenn parallel oder gleich */
export function schnittEE(a: Ebene, b: Ebene): Gerade | null {
  const r = kreuz(a.n, b.n), q = skalar(r, r);
  if (q < 1e-12) return null;
  return { p: mal(1 / q, kreuz(sub(mal(a.d, b.n), mal(b.d, a.n)), r)), r };
}

export const abstandPE = (p: V3, e: Ebene) => Math.abs(skalar(p, e.n) - e.d) / betrag(e.n);
export const abstandPG = (p: V3, g: Gerade) => betrag(kreuz(sub(p, g.p), g.r)) / betrag(g.r);
export const lotfussE = (p: V3, e: Ebene): V3 => add(p, mal((e.d - skalar(p, e.n)) / skalar(e.n, e.n), e.n));
export const lotfussG = (p: V3, g: Gerade): V3 => auf(g, skalar(sub(p, g.p), g.r) / skalar(g.r, g.r));
export const spiegel = (p: V3, e: Ebene): V3 => { const l = lotfussE(p, e); return add(l, sub(l, p)); };

/** Stück einer Geraden im Würfel [−w; w]³ (x₃ ab `unten`), null wenn sie ihn verfehlt */
export function imKasten(g: Gerade, w: number, unten = -w): [V3, V3] | null {
  let a = -Infinity, b = Infinity;
  for (let i = 0; i < 3; i++) {
    const u = i === 2 ? unten : -w;
    if (Math.abs(g.r[i]) < 1e-12) { if (g.p[i] < u - 1e-9 || g.p[i] > w + 1e-9) return null; continue; }
    const s = (u - g.p[i]) / g.r[i], t = (w - g.p[i]) / g.r[i];
    a = Math.max(a, Math.min(s, t)); b = Math.min(b, Math.max(s, t));
  }
  return a < b ? [auf(g, a), auf(g, b)] : null;
}

/** Ausschnitt einer Ebene im Würfel als Vieleck, Ecken der Reihe nach */
export function ebeneImKasten(e: Ebene, w: number, unten = -w): V3[] {
  const lo: V3 = [-w, -w, unten], hi: V3 = [w, w, w], ecken: V3[] = [];
  for (let achse = 0; achse < 3; achse++) {
    const [i, j] = [0, 1, 2].filter(k => k !== achse);
    if (Math.abs(e.n[achse]) < 1e-12) continue;
    for (const a of [lo[i], hi[i]]) for (const b of [lo[j], hi[j]]) {
      const p: V3 = [0, 0, 0];
      p[i] = a; p[j] = b;
      p[achse] = (e.d - e.n[i] * a - e.n[j] * b) / e.n[achse];
      if (p[achse] >= lo[achse] - 1e-9 && p[achse] <= hi[achse] + 1e-9 && !ecken.some(q => betrag(sub(p, q)) < 1e-6)) ecken.push(p);
    }
  }
  if (ecken.length < 3) return [];
  const m = mal(1 / ecken.length, ecken.reduce(add));
  const u = einheit(sub(ecken[0], m)), v = einheit(kreuz(e.n, u));
  return ecken.map(p => [Math.atan2(skalar(sub(p, m), v), skalar(sub(p, m), u)), p] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}

/* ── Zeichnen ──────────────────────────────────────────── */

export type Ding =
  | { art: "punkt"; p: V3; farbe: string; name?: string; r?: number; lot?: boolean }
  | { art: "pfeil"; von: V3; nach: V3; farbe: string; name?: string }
  | { art: "strecke"; von: V3; nach: V3; farbe: string; gestrichelt?: boolean; dick?: number; name?: string }
  | { art: "gerade"; g: Gerade; farbe: string; name?: string }
  | { art: "ebene"; e: Ebene; farbe: string; name?: string }
  | { art: "flaeche"; ecken: V3[]; farbe: string; deckkraft?: number }
  /** Drehkörper um die x₂-Achse: Punkte (x | Radius); `eckig` lässt die Kanten scharf */
  | { art: "dreh"; profil: [number, number][]; farbe: string; deckkraft?: number; eckig?: boolean }
  | { art: "turm"; p: V3; b: number; h: number; hell?: boolean }
  | { art: "modell"; typ: "drohne" | "paket" | "flugzeug" | "laser" | "ziel"; p: V3; richtung?: V3; farbe: string; name?: string };

/** Kavalierperspektive für die Ersatzzeichnung: x₁ schräg nach vorn links. */
export const schraeg = (p: V3): [number, number] => [p[1] - 0.42 * p[0], -p[2] + 0.36 * p[0]];
