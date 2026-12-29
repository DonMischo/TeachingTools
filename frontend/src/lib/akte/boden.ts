/** Der Boden des Hofs als Leinwand: Tore, Ringe, Zettel und Straßenschrift. Hof und Plan benutzen dieselbe Zeichnung. */
import type { Choreo, Hof, Schrift } from "./choreo";
import { zufallsquelle } from "@/lib/bausteine/zufall";
import { KORALLE, TINTE } from "./farben";

/** Bildpunkte je Meter */
export const DICHTE = 60;
const FONT = `900 100px "Arial Narrow", "Roboto Condensed", "Helvetica Neue", Impact, system-ui, sans-serif`;

export function maleBoden(g: CanvasRenderingContext2D, c: Choreo, hof: Hof) {
  const S = DICHTE, X = (x: number) => (x + hof.b / 2) * S, Z = (z: number) => (z + hof.t / 2) * S, W = hof.b * S, H = hof.t * S;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = "butt";
  const schraffur = () => { g.strokeStyle = KORALLE; g.globalAlpha = .3; g.lineWidth = .11 * S; g.beginPath(); for (let i = -H; i < W; i += .46 * S) { g.moveTo(i, H); g.lineTo(i + H, 0); } g.stroke(); g.globalAlpha = 1; };
  if (c.feld) {
    const f = c.feld; g.save(); g.beginPath(); g.rect(X(f.x), Z(f.z), f.b * S, f.t * S); g.clip(); schraffur(); g.restore();
    g.strokeStyle = KORALLE; g.lineWidth = .13 * S; g.strokeRect(X(f.x), Z(f.z), f.b * S, f.t * S);
  }
  if (c.ringe.length) {
    c.lagen.forEach((da, m) => {
      if (!da) return; g.save();
      c.ringe.forEach((r, k) => { g.beginPath(); if (!(m >> k & 1)) g.rect(0, 0, W, H); g.arc(X(r.x), Z(r.z), r.r * S, 0, Math.PI * 2); g.clip("evenodd"); }); schraffur(); g.restore();
    });
    g.strokeStyle = TINTE; g.lineWidth = .16 * S; for (const r of c.ringe) { g.beginPath(); g.arc(X(r.x), Z(r.z), r.r * S, 0, Math.PI * 2); g.stroke(); }
  }
  for (const l of c.linien) {
    g.strokeStyle = l.art === "tor" ? KORALLE : TINTE; g.lineWidth = (l.art === "tor" ? .26 : .1) * S; g.beginPath(); g.moveTo(X(l.x1), Z(l.z1)); g.lineTo(X(l.x2), Z(l.z2)); g.stroke();
  }
  for (const k of c.karten) {
    const b = Math.max(1.15, .42 * k.text.length + .5) * S, h = 1.02 * S, x = X(k.x) - b / 2, y = Z(k.z) - h / 2;
    g.fillStyle = "#fffaf0"; g.fillRect(x, y, b, h); g.strokeStyle = TINTE; g.lineWidth = .06 * S; g.strokeRect(x, y, b, h); g.fillStyle = KORALLE; g.fillRect(x, y, b, .17 * S);
  }
  const schreibe = (s: Schrift) => {
    g.font = FONT; const f = s.gr * S / 72, breit = g.measureText(s.text).width * f * .82, eng = s.max ? Math.min(1, s.max * S / breit) : 1; g.save();
    let x = X(s.x) - (s.anker === "mitte" ? breit * eng / 2 : s.anker === "rechts" ? breit * eng : 0); x = Math.min(W - breit * eng - .3 * S, Math.max(.3 * S, x));
    g.translate(x, Z(s.z)); g.scale(f * .82 * eng, f * Math.max(.72, eng) * 1.06);
    g.fillStyle = s.farbe === "akzent" ? KORALLE : TINTE; g.globalAlpha = s.farbe === "blass" ? .32 : 1; g.textBaseline = "alphabetic"; g.fillText(s.text, 0, 0); g.restore();
  };
  c.schriften.forEach(schreibe); c.karten.forEach(k => schreibe({ text: k.text, x: k.x, z: k.z + .43, gr: .62, farbe: "tinte", anker: "mitte" }));
  // Abgelaufene Farbe: kleine Fehlstellen
  g.globalCompositeOperation = "destination-out"; const r = zufallsquelle(77); g.globalAlpha = .75; g.beginPath();
  for (let i = 0; i < hof.b * hof.t * 5; i++) { const x = r() * W, y = r() * H, a = (.012 + r() * r() * .05) * S; g.moveTo(x + a, y); g.arc(x, y, a, 0, 7); }
  g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
}
