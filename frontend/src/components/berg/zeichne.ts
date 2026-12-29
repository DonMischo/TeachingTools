/** Energiediagramm mit Kugeln, live aus derselben Landschaft wie das 3D-Relief: Ersatz ohne 3D und Bahn beim Rennen. */
import { PASS, PASS_KAT } from "@/lib/berg/landschaft";
import type { Schar } from "@/lib/berg/teilchen";

const BOGEN = ["#1f4a58", "#2f7480", "#7fa48c", "#dba848", "#d8694f", "#efdcbc"];
const glut = (e: number) => e < .5 ? "#7fb2ff" : e < 1.2 ? "#ffd27a" : e < 2.2 ? "#ffb13d" : "#fff1cf";

export function zeichneBerg(c: HTMLCanvasElement | null, s: Schar, o: { beschriften?: boolean; zahlen?: boolean } = {}) {
  const g = c?.getContext?.("2d"); if (!c || !g) return; const b = c.clientWidth, h = c.clientHeight, d = Math.min(2, window.devicePixelRatio || 1); if (!b || !h) return;
  if (c.width !== Math.round(b * d) || c.height !== Math.round(h * d)) { c.width = Math.round(b * d); c.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0);
  const l = s.land, { ea, dH } = l.art, oben = ea + 2.4, unten = Math.min(0, dH) - 1.6, X = (x: number) => (x + 2.75) / 5.5 * b, Y = (e: number) => h - 6 - (e - unten) / (oben - unten) * (h - 12);
  const warm = Math.max(0, Math.min(1, (s.T - .5) / 1.8)), v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, "#0a1020"); v.addColorStop(1, `rgb(${18 + 70 * warm} ${30 + 6 * warm} ${52 - 14 * warm})`); g.fillStyle = v; g.fillRect(0, 0, b, h);
  // Papierschichten unter der Linie
  const p = l.profil(PASS, 161); g.save(); g.beginPath(); g.moveTo(0, h); for (const [x, e] of p) g.lineTo(X(x), Y(e)); g.lineTo(b, h); g.closePath(); g.clip();
  for (let k = Math.floor(unten); k < oben; k++) { const t = (k - unten) / (oben - unten) * (BOGEN.length - 1), i = Math.min(BOGEN.length - 1, Math.floor(t + .5)); g.fillStyle = BOGEN[i]; g.fillRect(0, Y(k + 1), b, Y(k) - Y(k + 1) + 1); g.fillStyle = "rgb(0 0 0 / .28)"; g.fillRect(0, Y(k) - 1, b, 1); } g.restore();
  const linie = (q: [number, number][], farbe: string, w: number, strich: number[] = []) => { g.beginPath(); q.forEach(([x, e], i) => i ? g.lineTo(X(x), Y(e)) : g.moveTo(X(x), Y(e))); g.strokeStyle = farbe; g.lineWidth = w; g.setLineDash(strich); g.stroke(); g.setLineDash([]); };
  linie(p, "#fff4dd", 2); if (l.auf > .1) linie(l.profil(PASS_KAT, 161), "#fff4dd", 2, [5, 5]);
  const r = Math.max(2.2, Math.min(4, b / 170)); g.globalCompositeOperation = "source-over";
  for (let i = 0; i < s.n; i++) { const x = X(s.x[i]), y = Y(l.hoehe(s.x[i], s.z[i])) - r, blitz = Math.max(0, 1 - s.frisch[i] / 4); g.beginPath(); g.arc(x, y, r * (1 + blitz), 0, 7); g.fillStyle = s.fest[i] ? "#8b94a5" : glut((s.vx[i] ** 2 + s.vz[i] ** 2) / 2); g.fill(); }
  if (!o.beschriften) return;
  g.font = `700 ${b < 480 ? 11 : 13}px system-ui, sans-serif`; g.textBaseline = "middle"; const gp = l.gipfel(PASS);
  const text = (t: string, x: number, y: number, a: CanvasTextAlign = "center") => { g.textAlign = a; g.lineWidth = 3.5; g.strokeStyle = "rgb(8 14 26 / .85)"; g.strokeText(t, x, y); g.fillStyle = "#fff"; g.fillText(t, x, y); };
  const pfeil = (x: number, von: number, bis: number) => { const a = Y(von), z = Y(bis), v2 = Math.sign(z - a); g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, a); g.lineTo(x, z - v2 * 6); g.stroke(); g.beginPath(); g.moveTo(x, z); g.lineTo(x - 5, z - v2 * 8); g.lineTo(x + 5, z - v2 * 8); g.fill(); };
  linie([[-2.7, 0], [2.7, 0]], "rgb(255 255 255 / .6)", 1, [3, 4]); pfeil(X(gp.x), 0, gp.e); text(o.zahlen === false ? "Eₐ" : `Eₐ = ${ea.toLocaleString("de-DE")}`, X(gp.x) + 9, Y(gp.e * .5), "left");
  if (Math.abs(dH) > .2) { pfeil(X(2.5), 0, dH); text(o.zahlen === false ? "ΔH" : `ΔH = ${dH > 0 ? "+" : "−"}${Math.abs(dH).toLocaleString("de-DE")}`, X(2.5) - 9, Y(dH / 2), "right"); }
  text("Ausgangsstoffe", X(-1.95), Y(-.9)); text("Produkte", X(1.7), dH > .2 ? Y(dH) - 26 : Y(dH - .9));
}
