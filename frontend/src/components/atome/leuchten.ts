/** Gemeinsames Zeichnen für die dunklen Bühnen der Atom-Werkstatt: weiche Leuchtflecken, Kugeln, Schilder. */

export const GRUND = "#0a1022";
/** Ladungen: immer mit + und − beschriftet, die Farbe ist nur Beiwerk. Dieselben Töne wie in »Säuren und Basen«. */
export const PLUS = "#ffc24d", MINUS = "#5fd39a", WOLKE = "#6f9bff";

const vorrat = new Map<string, HTMLCanvasElement>();
/** Ein vorgezeichneter Leuchtfleck (64 px); viel billiger als ein Verlauf je Bild. */
function fleck(farbe: string): HTMLCanvasElement {
  let c = vorrat.get(farbe);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    if (g) {
      const v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      v.addColorStop(0, `${farbe}ff`); v.addColorStop(0.35, `${farbe}90`); v.addColorStop(0.7, `${farbe}2c`); v.addColorStop(1, `${farbe}00`);
      g.fillStyle = v; g.fillRect(0, 0, 64, 64);
    }
    vorrat.set(farbe, c);
  }
  return c;
}
export function schein(g: CanvasRenderingContext2D, farbe: string, x: number, y: number, r: number, staerke = 1) {
  if (staerke <= 0.01 || r <= 0) return;
  g.globalAlpha = Math.min(1, staerke);
  g.drawImage(fleck(farbe), x - r, y - r, 2 * r, 2 * r);
  g.globalAlpha = 1;
}
const kugeln = new Map<string, HTMLCanvasElement>();
/** Eine Kugel mit Glanzlicht, ebenfalls vorgezeichnet. */
export function kugel(g: CanvasRenderingContext2D, farbe: string, x: number, y: number, r: number) {
  let c = kugeln.get(farbe);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 96;
    const k = c.getContext("2d");
    if (k) {
      k.beginPath(); k.arc(48, 48, 46, 0, 7); k.fillStyle = farbe; k.fill();
      const v = k.createRadialGradient(34, 30, 2, 48, 48, 50);
      v.addColorStop(0, "#ffffffb0"); v.addColorStop(0.3, "#ffffff22"); v.addColorStop(0.65, "#00000000"); v.addColorStop(1, "#00000090");
      k.fillStyle = v; k.fill();
    }
    kugeln.set(farbe, c);
  }
  g.drawImage(c, x - r, y - r, 2 * r, 2 * r);
}
export function schrift(g: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, farbe = "#eef3ff", fett = true) {
  g.font = `${fett ? "bold " : ""}${px}px system-ui`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = farbe;
  g.fillText(text, x, y);
}
/** Grund mit leichtem Schimmer in der Mitte */
export function grund(g: CanvasRenderingContext2D, b: number, h: number, ton = "#1d3a78") {
  g.globalCompositeOperation = "source-over";
  g.fillStyle = GRUND; g.fillRect(0, 0, b, h);
  schein(g, ton, b / 2, h / 2, Math.max(b, h) * 0.75, 0.45);
}
