/** Farben für Zeichnungen auf Canvas kommen aus den Theme-Variablen der Seite. */
export function farbe(el: Element, name: string, rueckfall = "currentColor"): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || rueckfall;
}

/** Gemeinsame Grundlage für Kurven-Vorschauen: Hintergrund, Raster, Verlauf Akzent → Info. */
export function plot(c: HTMLCanvasElement, f: (t: number) => number, span: number, lo: number, hi: number) {
  const g = c.getContext("2d");
  if (!g) return;
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  const fg = farbe(c, "--text");
  g.fillStyle = fg; g.globalAlpha = 0.05; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  const vals: number[] = [];
  for (let i = 0; i <= 96; i++) vals.push(f((i / 96) * span));
  let a = Math.min(lo, ...vals), b = Math.max(hi, ...vals);
  if (b - a < 1e-6) { a -= 1; b += 1; }
  const y0 = H - ((0 - a) / (b - a)) * H;
  if (y0 > 0 && y0 < H) { g.strokeStyle = fg; g.globalAlpha = 0.18; g.beginPath(); g.moveTo(0, y0); g.lineTo(W, y0); g.stroke(); g.globalAlpha = 1; }
  g.lineWidth = 2.5; g.lineJoin = "round";
  const v = g.createLinearGradient(0, 0, W, 0); v.addColorStop(0, farbe(c, "--accent")); v.addColorStop(1, farbe(c, "--info"));
  g.strokeStyle = v; g.beginPath();
  vals.forEach((y, i) => { const px = (i / 96) * W, py = H - ((y - a) / (b - a)) * (H - 6) - 3; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
  g.stroke();
}
