/**
 * Zeichnen auf Canvas: Wellenform, Spektrum, Wavetable-Zyklus und Pianorolle.
 * Farben kommen aus den Theme-Variablen der Seite (`farbe`), nie als feste Werte.
 */
import type { Stereo } from "./core";

/** Wert einer CSS-Variable am Element, mit Rückfall. */
export function farbe(el: Element, name: string, rueckfall = "currentColor"): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || rueckfall;
}

/** Passt die Pixelgröße an die angezeigte Größe an und liefert den Zeichenkontext. */
export function anpassen(c: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(c.clientWidth * dpr));
  const h = Math.max(1, Math.round(c.clientHeight * dpr));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c.getContext("2d");
}

/** Farbverlauf Akzent → Info (ein Verlauf für Welle, Spektrum und Zyklus). */
function verlauf(g: CanvasRenderingContext2D, c: HTMLCanvasElement, senkrecht = false) {
  const v = senkrecht ? g.createLinearGradient(0, c.height, 0, 0) : g.createLinearGradient(0, 0, c.width, 0);
  v.addColorStop(0, farbe(c, "--accent"));
  v.addColorStop(1, farbe(c, "--info"));
  return v;
}

function mittellinie(g: CanvasRenderingContext2D, c: HTMLCanvasElement) {
  g.strokeStyle = farbe(c, "--border");
  g.globalAlpha = 0.6;
  g.beginPath(); g.moveTo(0, c.height / 2); g.lineTo(c.width, c.height / 2); g.stroke();
  g.globalAlpha = 1;
}

export function zeichneWelle(c: HTMLCanvasElement, st: Stereo | null): void {
  const g = anpassen(c);
  if (!g) return;
  g.clearRect(0, 0, c.width, c.height);
  mittellinie(g, c);
  if (!st) return;
  const n = st.l.length, step = n / c.width, mid = c.height / 2;
  g.fillStyle = verlauf(g, c);
  for (let x = 0; x < c.width; x++) {
    let lo = 1, hi = -1;
    const a = Math.floor(x * step), b = Math.min(n, Math.max(a + 1, Math.floor((x + 1) * step)));
    const stride = Math.max(1, Math.floor((b - a) / 24));
    for (let i = a; i < b; i += stride) { const v = st.l[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    g.fillRect(x, mid - hi * mid * 0.95, 1, Math.max(1, (hi - lo) * mid * 0.95));
  }
}

export function zeichneSpektrum(c: HTMLCanvasElement, daten: Uint8Array | null, sr: number): void {
  const g = anpassen(c);
  if (!g) return;
  g.clearRect(0, 0, c.width, c.height);
  if (!daten) return;
  const bars = 40, nyq = sr / 2, bw = c.width / bars;
  g.fillStyle = verlauf(g, c, true);
  for (let b = 0; b < bars; b++) {
    const f0 = 40 * Math.pow(16000 / 40, b / bars), f1 = 40 * Math.pow(16000 / 40, (b + 1) / bars);
    const i0 = Math.floor((f0 / nyq) * daten.length), i1 = Math.max(i0 + 1, Math.ceil((f1 / nyq) * daten.length));
    let m = 0;
    for (let i = i0; i < i1; i++) m = Math.max(m, daten[i]);
    const h = (m / 255) ** 1.5 * c.height;
    g.fillRect(b * bw + 1, c.height - h, bw - 2, h);
  }
}

/** Ein Zyklus der Wavetable (1024 Werte). */
export function zeichneZyklus(c: HTMLCanvasElement, zyklus: ArrayLike<number> | null): void {
  if (!c.clientWidth) return;
  const g = anpassen(c);
  if (!g) return;
  g.clearRect(0, 0, c.width, c.height);
  mittellinie(g, c);
  if (!zyklus) return;
  g.strokeStyle = verlauf(g, c);
  g.lineWidth = 2 * (window.devicePixelRatio || 1);
  g.beginPath();
  for (let i = 0; i <= 1024; i++) {
    const x = (i / 1024) * c.width, y = c.height / 2 - zyklus[i % 1024] * c.height * 0.42;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
}

export type Spur = { name: string; noten: { s: number; d: number; m: number }[] };
export const SPUR_HOEHE = 30;
export const SPUR_KOPF = 18;

/** Spurfarbe aus dem Namen: gleiche Spur, gleiche Farbe in Rolle und Mischpult. */
export const spurFarbe = (name: string) => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 90% 62%)`;
};

export function zeichneRolle(c: HTMLCanvasElement, spuren: Spur[], dauer: number, bpm: number): void {
  const g = anpassen(c);
  if (!g || !c.clientWidth) return;
  const dpr = c.width / c.clientWidth;
  g.clearRect(0, 0, c.width, c.height);
  const W = c.width, spb = 60 / bpm;
  const fg = farbe(c, "--text"), muted = farbe(c, "--text-muted");
  g.font = `${10 * dpr}px system-ui`;
  g.textBaseline = "top";
  for (let b = 0; b * spb * 4 < dauer; b++) {
    const x = ((b * 4 * spb) / dauer) * W;
    g.fillStyle = fg;
    g.globalAlpha = b % 4 === 0 ? 0.16 : 0.06;
    g.fillRect(x, 0, 1, c.height);
    g.globalAlpha = 1;
    if (b % 2 === 0) { g.fillStyle = muted; g.fillText(String(b + 1), x + 4 * dpr, 3 * dpr); }
  }
  spuren.forEach((lane, li) => {
    const y0 = (SPUR_KOPF + li * SPUR_HOEHE) * dpr;
    if (li % 2) { g.fillStyle = fg; g.globalAlpha = 0.03; g.fillRect(0, y0, W, SPUR_HOEHE * dpr); g.globalAlpha = 1; }
    if (!lane.noten.length) return;
    const ms = lane.noten.map(n => n.m);
    const lo = Math.min(...ms), hi = Math.max(...ms), span = Math.max(1, hi - lo);
    g.fillStyle = spurFarbe(lane.name);
    for (const n of lane.noten) {
      const x = (n.s / dauer) * W, w = Math.max(1.5 * dpr, (n.d / dauer) * W - 1);
      const y = hi === lo ? y0 + (SPUR_HOEHE * dpr) / 2 - 3 * dpr : y0 + (1 - (n.m - lo) / span) * (SPUR_HOEHE - 8) * dpr + 2 * dpr;
      g.fillRect(x, y, w, hi === lo ? 6 * dpr : 4 * dpr);
    }
  });
}

export const formatZeit = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const dateiName = (s: string) => s.replace(/[^\w.-]+/g, "_");
