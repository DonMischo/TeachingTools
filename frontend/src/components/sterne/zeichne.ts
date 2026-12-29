/** Gezeichnete Ansicht: dieselbe Szene als Scheiben, zum Umschalten und als Ersatz ohne 3D. */
import { css } from "@/lib/sterne/modell";
import type { Ansicht } from "@/lib/sterne/szene";

export function zeichne(c: HTMLCanvasElement, a: Ansicht) {
  const b = c.clientWidth, h = c.clientHeight, px = Math.min(2, devicePixelRatio || 1); if (!b || !h) return; if (c.width !== Math.round(b * px)) { c.width = Math.round(b * px); c.height = Math.round(h * px); }
  const x = c.getContext("2d"); if (!x) return; x.setTransform(px, 0, 0, px, 0, 0); x.fillStyle = "rgb(8 10 20)"; x.fillRect(0, 0, b, h);
  const weite = Math.max(1, 1.45 / (b / h)) * (a.weite ?? 3), k = h / weite / a.blick, X = (v: number) => b / 2 + (v - a.mitte) * k, kreis = (cx: number, r: number, f: string | CanvasGradient) => { x.fillStyle = f; x.beginPath(); x.arc(cx, h / 2, r, 0, 7); x.fill(); };
  const schrift = (t: string, cx: number, y: number) => { x.font = "600 13px system-ui, sans-serif"; const w = x.measureText(t).width / 2 + 6, m = Math.max(w, Math.min(b - w, cx)); x.fillStyle = "rgb(255 255 255 / .9)"; x.fillRect(m - w, y - 15, w * 2, 20); x.fillStyle = "rgb(17 24 39)"; x.textAlign = "center"; x.fillText(t, m, y); };
  if (a.nebel) { const r = a.nebel.R * k * [.75, .2 + .6 * Math.sqrt(a.nebel.anteil), .1 + .75 * Math.sqrt(a.nebel.anteil)][a.nebel.art], g = x.createRadialGradient(X(0), h / 2, r * .1, X(0), h / 2, r * 1.15), [i, m, u] = [["rgb(240 170 100)", "rgb(150 80 60)", "rgb(60 70 110 / 0)"], ["rgb(40 90 140)", "rgb(60 190 180)", "rgb(230 80 50 / 0)"], ["rgb(255 220 180)", "rgb(230 110 70)", "rgb(90 120 220 / 0)"]][a.nebel.art]; g.addColorStop(0, i); g.addColorStop(.7, m); g.addColorStop(1, u); kreis(X(0), r * 1.15, g); }
  for (const q of a.ringe ?? []) { const r = q.R * k; if (r > b * 2) continue; x.strokeStyle = "rgb(140 180 255 / .8)"; x.beginPath(); x.arc(X(0), h / 2, r, 0, 7); x.stroke(); }
  for (const q of a.koerper) {
    const r = Math.max(1.2, q.R * k), cx = X(q.x), f = q.art === "planet" ? "rgb(70 130 200)" : css(q.T);
    if (q.art === "loch") { kreis(cx, r * 3, "rgb(240 140 50)"); kreis(cx, r * 1.9, "rgb(8 10 20)"); kreis(cx, r, "rgb(0 0 0)"); } else { if (r < b) { const g = x.createRadialGradient(cx, h / 2, r * .9, cx, h / 2, r * 1.5); g.addColorStop(0, f); g.addColorStop(1, "rgb(0 0 0 / 0)"); x.globalAlpha = .45; kreis(cx, r * 1.5, g); x.globalAlpha = 1; } kreis(cx, r, f); }
    if (q.art === "neutron") { x.fillStyle = "rgb(150 190 255 / .5)"; for (const s of [1, -1]) { x.beginPath(); x.moveTo(cx, h / 2); x.lineTo(cx + s * r * 4, h / 2 - s * r * 6); x.lineTo(cx + s * r * 6, h / 2 - s * r * 4); x.fill(); } }
    if (a.schnitt != null && q === a.koerper[0]) { x.fillStyle = "rgb(200 95 25)"; x.beginPath(); x.moveTo(cx, h / 2); x.arc(cx, h / 2, r * .97, -1.2, 1.2); x.fill(); x.fillStyle = "rgb(245 170 60)"; x.beginPath(); x.moveTo(cx, h / 2); x.arc(cx, h / 2, r * .7, -1.2, 1.2); x.fill(); kreis(cx, r * .25, "rgb(255 250 225)"); }
    if (q.name && cx > -r && cx < b + r) schrift(q.name, cx, Math.max(18, h / 2 - r - 8));
  }
  for (const q of a.ringe ?? []) { const r = q.R * k; if (r > 20 && r < h) schrift(q.name, X(0) + r * .7, h / 2 + r * .7); }
  if (a.schnitt != null) for (const [n, r] of [["Kern", 0], ["Strahlungszone", .48], ["Konvektionszone", .85]] as const) schrift(n, X(0) + r * a.koerper[0].R * k * .8, h / 2 + 4 + (r ? (r > .6 ? 44 : -40) : 0));
}
