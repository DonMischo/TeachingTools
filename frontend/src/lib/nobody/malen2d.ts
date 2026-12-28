/** Die flache Zeichnung des Gartens: bis die 3D-Bühne geladen ist und für Geräte ohne WebGL 2. */
import { GLIEDER, GOLD_DAUER, type Koerper } from "./koerper";

const FELD = 12.8, SICHT = Math.PI / 3;

export function male2d(g: CanvasRenderingContext2D, b: Koerper) {
  const { width: W, height: H } = g.canvas, m = Math.min(W, H) / (2 * FELD), t = b.zeit;
  const X = (x: number) => W / 2 + x * m, Y = (y: number) => H / 2 - y * m;
  const kreis = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  g.globalCompositeOperation = "source-over";
  g.fillStyle = "#07110f"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#0d211d"; kreis(W / 2, H / 2, 12.4 * m);
  g.strokeStyle = "#2f5a50"; g.lineWidth = 0.18 * m; g.stroke();
  g.globalCompositeOperation = "lighter";
  const r = 3.4 * m * (1 + 0.08 * Math.sin(t * 2));
  const schein = g.createRadialGradient(X(b.lx), Y(b.ly), 0, X(b.lx), Y(b.ly), r);
  schein.addColorStop(0, `rgba(253,224,120,${0.95 * b.kraft})`); schein.addColorStop(0.16, `rgba(252,211,77,${0.55 * b.kraft})`); schein.addColorStop(1, "rgba(252,211,77,0)");
  g.fillStyle = schein; kreis(X(b.lx), Y(b.ly), r);
  const kurs = (-b.k * Math.PI) / 180, bx = X(b.x), by = Y(b.y);
  const blick = g.createRadialGradient(bx, by, 0, bx, by, 5 * m);
  blick.addColorStop(0, "rgba(150,240,220,.2)"); blick.addColorStop(1, "rgba(150,240,220,0)");
  g.fillStyle = blick; g.beginPath(); g.moveTo(bx, by); g.arc(bx, by, 5 * m, kurs - SICHT, kurs + SICHT); g.closePath(); g.fill();
  if (b.gold < GOLD_DAUER) {
    const p = b.gold / GOLD_DAUER;
    g.strokeStyle = `rgba(252,211,77,${1 - p})`; g.lineWidth = 0.4 * m; g.beginPath(); g.arc(bx, by, p * 14 * m, 0, 7); g.stroke();
  }
  g.globalCompositeOperation = "source-over";
  for (let i = GLIEDER - 1; i >= 0; i--) {
    g.fillStyle = i % 3 ? "#e09a86" : "#f0b49f";
    kreis(X(b.glieder[i].x), Y(b.glieder[i].y), 0.44 * (1 - (i / GLIEDER) * 0.65) * m);
  }
  const ax = bx + 0.2 * m * Math.cos(kurs), ay = by + 0.2 * m * Math.sin(kurs);
  g.fillStyle = "#fffdf5"; kreis(ax, ay, 0.24 * m);
  g.fillStyle = "#132"; kreis(ax + 0.08 * m * Math.cos(kurs), ay + 0.08 * m * Math.sin(kurs), 0.13 * m);
  if (b.nebel > 0.01) { g.fillStyle = `rgba(200,220,215,${b.nebel * 0.6})`; g.fillRect(0, 0, W, H); }
}
