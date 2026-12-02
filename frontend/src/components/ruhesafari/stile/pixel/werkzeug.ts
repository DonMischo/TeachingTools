/** Kleine Zeichenhelfer für den Pixel-Stil: alles auf ganze Pixel. */
import type { Palette } from "./typen";

export function rechteck(ctx: CanvasRenderingContext2D, x: number, y: number, b: number, h: number, farbe: string) {
  ctx.fillStyle = farbe;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(b), Math.round(h));
}

/** Sprite-Zeilen direkt auf die Fläche (für Bäume, Büsche im Hintergrund). */
export function sprite(ctx: CanvasRenderingContext2D, zeilen: string[], palette: Palette, x: number, y: number) {
  zeilen.forEach((z, j) => {
    for (let i = 0; i < z.length; i++) {
      const f = palette[z[i]];
      if (f) rechteck(ctx, x + i, y + j, 1, 1, f);
    }
  });
}

/** Verlauf in Bändern mit Schachbrett-Übergang (Dithering) zwischen zwei Farben. */
export function verlauf(ctx: CanvasRenderingContext2D, y0: number, y1: number, b: number, oben: string, unten: string, stufen = 5) {
  const farben = Array.from({ length: stufen }, (_, i) => mische(oben, unten, i / (stufen - 1)));
  const hoehe = (y1 - y0) / stufen;
  farben.forEach((f, i) => {
    const ya = Math.round(y0 + i * hoehe);
    const yb = Math.round(y0 + (i + 1) * hoehe);
    rechteck(ctx, 0, ya, b, yb - ya, f);
    if (i > 0) {
      ctx.fillStyle = farben[i - 1];
      for (let x = 0; x < b; x += 2) ctx.fillRect(x + (ya % 2), ya, 1, 1);
    }
  });
}

/** Ausgefüllte Fläche unter einer Linie y = f(x). */
export function flaeche(ctx: CanvasRenderingContext2D, b: number, unten: number, f: (x: number) => number, farbe: string) {
  ctx.fillStyle = farbe;
  for (let x = 0; x < b; x++) {
    const y = Math.round(f(x));
    ctx.fillRect(x, y, 1, unten - y);
  }
}

export function kreis(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, farbe: string) {
  ctx.fillStyle = farbe;
  for (let y = -r; y <= r; y++) {
    const w = Math.round(Math.sqrt(r * r - y * y));
    ctx.fillRect(Math.round(cx - w), Math.round(cy + y), 2 * w + 1, 1);
  }
}

export function mische(a: string, b: string, t: number): string {
  const ha = parseInt(a.slice(1), 16);
  const hb = parseInt(b.slice(1), 16);
  const k = (s: number) => [(s >> 16) & 255, (s >> 8) & 255, s & 255];
  const [r1, g1, b1] = k(ha);
  const [r2, g2, b2] = k(hb);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `#${((1 << 24) | (m(r1, r2) << 16) | (m(g1, g2) << 8) | m(b1, b2)).toString(16).slice(1)}`;
}

/** Fester Pseudo-Zufall, damit der Hintergrund bei jedem Zeichnen gleich aussieht. */
export function zufall(saat: number) {
  let s = saat;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
