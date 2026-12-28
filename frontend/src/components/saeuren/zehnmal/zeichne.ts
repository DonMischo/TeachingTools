/** Das Bild zu »Such das eine Ion«: Würfel aus Lösung, Vergleichsdinge im selben Maßstab, Maßbalken. */
import { DINGE, laenge, type Ding } from "@/lib/saeuren/wuerfel";
import { kugel } from "../Lupe";
import { LABOR, TEILCHEN } from "../stil";
import { rundeLaenge } from "./rechnen";

type G = CanvasRenderingContext2D;
const klemme = (x: number) => Math.max(0, Math.min(1, x));
const TAU = Math.PI * 2;

function ball(g: G, x: number, y: number, r: number, hell: string, dunkel: string) {
  const v = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  v.addColorStop(0, hell); v.addColorStop(1, dunkel);
  g.fillStyle = v; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}

function strich(g: G, farbe: string, dick: number, weg: () => void) {
  g.strokeStyle = farbe; g.lineWidth = dick; g.lineCap = "round"; g.beginPath(); weg(); g.stroke();
}

/** Breite je Höhe `s` */
const BREITE: Record<string, number> = { wasser: 1, dna: 1, virus: 1.1, bakterium: 1, blut: 1, haar: 1 };

/** Ein Ding in ein Feld der Größe `s` zeichnen; (x, y) ist die Mitte, `s` das Maß aus DINGE. */
function ding(g: G, id: string, x: number, y: number, s: number) {
  const r = s / 2;
  if (id === "wasser") {
    ball(g, x - r * 0.55, y + r * 0.3, r * 0.42, "#ffffff", "#7fa6b8");
    ball(g, x + r * 0.55, y + r * 0.3, r * 0.42, "#ffffff", "#7fa6b8");
    ball(g, x, y - r * 0.12, r * 0.68, "#ffb0a8", "#b3261c");
  } else if (id === "dna") {
    // Dicke s, Länge dreimal so lang
    const h = s * 3, oben = y + r - h, punkt = (t: number, v: number) => x + Math.sin(t * TAU * 1.5 + v) * r;
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      strich(g, ["#ffd166", "#7ee0a8", "#ff8a80", "#8ab8ff"][i % 4], s * 0.07, () => { g.moveTo(punkt(t, 0), oben + t * h); g.lineTo(punkt(t, Math.PI), oben + t * h); });
    }
    for (const [v, farbe] of [[0, "#c9a0ff"], [Math.PI, "#6fd0ff"]] as const)
      strich(g, farbe, s * 0.17, () => { for (let i = 0; i <= 60; i++) g.lineTo(punkt(i / 60, v), oben + (i / 60) * h); });
  } else if (id === "virus") {
    for (let i = 0; i < 18; i++) {
      const w = (i / 18) * TAU, ax = x + Math.cos(w) * r * 0.95, ay = y + Math.sin(w) * r * 0.95;
      strich(g, "#e58fd0", s * 0.035, () => { g.moveTo(x + Math.cos(w) * r * 0.7, y + Math.sin(w) * r * 0.7); g.lineTo(ax, ay); });
      ball(g, ax, ay, s * 0.05, "#ffd5f2", "#a33b86");
    }
    ball(g, x, y, r * 0.76, "#f3b6e2", "#6d2460");
    for (let i = 0; i < 9; i++) ball(g, x + Math.cos(i * 2.4) * r * 0.52 * ((i % 3) / 3 + 0.34), y + Math.sin(i * 2.4) * r * 0.52 * ((i % 3) / 3 + 0.34), s * 0.045, "#ffe3f7", "#b9559f");
  } else if (id === "bakterium") {
    const h = s * 0.4;
    for (let k = -1; k <= 1; k++)
      strich(g, "#8fe39b", Math.max(0.6, s * 0.012), () => { for (let i = 0; i <= 30; i++) g.lineTo(x - r + 2 - (i / 30) * s * 0.55, y + k * h * 0.22 + (k * i * s) / 260 + Math.sin(i * 0.5 + k) * s * 0.035); });
    for (let i = 0; i < 24; i++) {
      const px = x - r * 0.8 + (i % 12) * (s * 0.8) / 11, o = i < 12 ? -1 : 1;
      strich(g, "#b9f2c0", Math.max(0.5, s * 0.006), () => { g.moveTo(px, y + o * h * 0.45); g.lineTo(px + s * 0.015, y + o * h * 0.64); });
    }
    const v = g.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    v.addColorStop(0, "#c6f7c9"); v.addColorStop(1, "#1f6e3b");
    g.fillStyle = v; g.beginPath(); g.roundRect(x - r, y - h / 2, s, h, h / 2); g.fill();
    strich(g, "#3f9a5a", s * 0.02, () => { for (let i = 0; i <= 40; i++) g.lineTo(x - r * 0.6 + (i / 40) * s * 0.6, y + Math.sin(i * 0.7) * h * 0.16); });
  } else if (id === "blut") {
    const v = g.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, "#8a1420"); v.addColorStop(0.42, "#b8232f"); v.addColorStop(0.72, "#ff6b6b"); v.addColorStop(1, "#8f1620");
    g.fillStyle = v; g.beginPath(); g.ellipse(x, y, r, r * 0.92, 0, 0, TAU); g.fill();
    strich(g, "rgb(255 220 220 / 0.5)", s * 0.025, () => g.ellipse(x, y, r * 0.68, r * 0.6, 0, Math.PI * 1.05, Math.PI * 1.6));
  } else {
    // Haar: Dicke s, ein schräg angeschnittenes Stück mit Schuppen
    const l = s * 1.7;
    const v = g.createLinearGradient(0, y - r, 0, y + r);
    v.addColorStop(0, "#5a3a1e"); v.addColorStop(0.3, "#d9a66a"); v.addColorStop(1, "#3a2210");
    g.fillStyle = v; g.fillRect(x - l / 2, y - r, l, s);
    g.save(); g.beginPath(); g.rect(x - l / 2, y - r, l, s); g.clip();
    for (let i = 0; i < 9; i++) {
      const sx = x - l / 2 + (i * l) / 8;
      strich(g, "rgb(40 20 5 / 0.55)", s * 0.018, () => { g.moveTo(sx, y - r); g.quadraticCurveTo(sx + s * 0.22, y - r * 0.4, sx + s * 0.03, y); g.quadraticCurveTo(sx + s * 0.25, y + r * 0.5, sx - s * 0.02, y + r); });
    }
    g.restore();
    ball(g, x + l / 2, y, r, "#e8bd85", "#6b4522");
  }
}

/** Sichtbarkeit: unter 3 px und weit über der Bildhöhe verschwindet ein Ding. */
export const deckkraft = (px: number, h: number) => klemme((px - 3) / 3) * klemme((h * 2.6 - px) / (h * 1.8));

export function zeichneBild(g: G, b: number, h: number, kante: number, oh: boolean, zeit: number) {
  const grund = g.createRadialGradient(b * 0.3, h * 0.45, 0, b * 0.4, h * 0.5, Math.max(b, h));
  grund.addColorStop(0, "#10344a"); grund.addColorStop(0.55, "#081b29"); grund.addColorStop(1, "#02080d");
  g.fillStyle = grund; g.fillRect(0, 0, b, h);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgb(150 215 240 / ${0.05 + 0.1 * ((i * 0.37) % 1)})`;
    g.beginPath(); g.arc(((i * 0.61803 + zeit * 0.004) % 1) * b, ((i * 0.75488 + 0.01 * Math.sin(zeit + i)) % 1) * h, 1 + (i % 3), 0, TAU); g.fill();
  }

  const s = Math.min(h * 0.46, b * 0.36), massstab = s / kante, boden = h * 0.76, x0 = b * 0.07, y0 = boden - s;
  const tiefe = s * 0.28;

  // Dinge stehen rechts vom Würfel auf demselben Boden; die Riesen liegen blass dahinter.
  let x = x0 + s + tiefe + b * 0.04;
  const sichtbar = DINGE.map(d => ({ d, px: d.nm * massstab })).map(e => ({ ...e, a: deckkraft(e.px, h) })).filter(e => e.a > 0.01);
  const plaetze = sichtbar.map(e => {
    const breit = e.px * BREITE[e.d.id] * (e.d.id === "haar" ? 1.7 : 1);
    const platz = { ...e, x: x + Math.min(breit, b * 0.4) / 2 };
    x += (Math.min(breit, b * 0.4) + b * 0.05) * e.a;
    return platz;
  });
  for (const p of [...plaetze].reverse()) {
    g.save(); g.globalAlpha = p.a * (p.px > s * 1.4 ? 0.6 : 1);
    ding(g, p.d.id, p.x, boden - p.px * (p.d.id === "bakterium" ? 0.2 : 0.5), p.px);
    g.restore();
  }

  // Würfel: Rückseite, Seiten, Inhalt, Vorderkanten
  const vorn: [number, number][] = [[x0, y0], [x0 + s, y0], [x0 + s, boden], [x0, boden]];
  const hinten = vorn.map(([px, py]) => [px + tiefe + (x0 + s / 2 - px) * 0.14, py - tiefe * 0.7 + (y0 + s / 2 - py) * 0.14] as [number, number]);
  const flaeche = (p: [number, number][], farbe: string) => { g.fillStyle = farbe; g.beginPath(); p.forEach(([px, py]) => g.lineTo(px, py)); g.closePath(); g.fill(); };
  const licht = oh ? "90 160 255" : "110 225 255";
  flaeche(hinten, `rgb(${licht} / 0.07)`);
  flaeche([vorn[0], vorn[1], hinten[1], hinten[0]], `rgb(${licht} / 0.16)`);
  flaeche([vorn[1], vorn[2], hinten[2], hinten[1]], `rgb(${licht} / 0.1)`);
  const kantenlinie = (p: [number, number][], farbe: string) => strich(g, farbe, 1.5, () => { p.forEach(([px, py]) => g.lineTo(px, py)); g.closePath(); });
  g.shadowColor = `rgb(${licht})`; g.shadowBlur = 14;
  kantenlinie(hinten, `rgb(${licht} / 0.35)`);
  vorn.forEach((p, i) => strich(g, `rgb(${licht} / 0.45)`, 1.5, () => { g.moveTo(p[0], p[1]); g.lineTo(hinten[i][0], hinten[i][1]); }));
  g.shadowBlur = 0;
  const innen = g.createRadialGradient(x0 + s / 2, y0 + s / 2, 0, x0 + s / 2, y0 + s / 2, s * 0.8);
  innen.addColorStop(0, `rgb(${licht} / 0.2)`); innen.addColorStop(1, `rgb(${licht} / 0.04)`);
  g.fillStyle = innen; g.fillRect(x0, y0, s, s);

  // Wasser-Moleküle: erst einzeln, im großen Würfel nur noch Nebel
  const wr = Math.max(0.7, 0.14 * massstab), viele = Math.min(420, Math.round(55 * (kante / 1.2) ** 3));
  g.fillStyle = "rgb(170 225 245 / 0.28)";
  for (let i = 0; i < viele; i++) {
    const px = x0 + wr + ((i * 0.61803) % 1) * (s - 2 * wr) + Math.sin(zeit + i) * 1.5, py = y0 + wr + ((i * 0.75488) % 1) * (s - 2 * wr) + Math.cos(zeit * 0.8 + i) * 1.5;
    g.beginPath(); g.arc(px, py, Math.min(wr, s * 0.08), 0, TAU); g.fill();
  }
  const art = oh ? "oh" : "h3o", ix = x0 + s * (0.5 + 0.22 * Math.sin(zeit * 0.43)), iy = y0 + s * (0.5 + 0.2 * Math.sin(zeit * 0.57 + 1));
  const ir = Math.max(6, Math.min(s * 0.16, 0.14 * massstab)), schein = g.createRadialGradient(ix, iy, 0, ix, iy, ir * 3.2);
  schein.addColorStop(0, TEILCHEN[art].fuell); schein.addColorStop(1, "rgb(0 0 0 / 0)");
  g.globalAlpha = 0.55 + 0.15 * Math.sin(zeit * 3); g.fillStyle = schein; g.beginPath(); g.arc(ix, iy, ir * 3.2, 0, TAU); g.fill(); g.globalAlpha = 1;
  kugel(g, ix, iy, ir, art, oh ? "OH⁻" : "H₃O⁺");
  g.shadowColor = `rgb(${licht})`; g.shadowBlur = 16;
  kantenlinie(vorn, `rgb(${licht} / 0.85)`);
  g.shadowBlur = 0;

  // Namen unter den Dingen, ohne sich zu überschneiden
  g.textAlign = "center"; g.textBaseline = "top"; g.font = "600 11px system-ui, sans-serif";
  let zeile = 0;
  for (const p of plaetze) {
    if (p.px < 8 || p.x > b - 20) continue;
    const t = kurz(p.d), halb = g.measureText(t).width / 2;
    g.globalAlpha = p.a; g.fillStyle = LABOR.schrift;
    g.fillText(t, Math.min(b - halb - 4, p.x), boden + 6 + (zeile++ % 3) * 13);
    g.globalAlpha = 1;
  }

  const balken = rundeLaenge(kante), bp = balken * massstab, by = h - 10;
  strich(g, LABOR.akzent, 3, () => { g.moveTo(x0, by - 5); g.lineTo(x0, by); g.lineTo(x0 + bp, by); g.lineTo(x0 + bp, by - 5); });
  g.fillStyle = LABOR.akzent; g.textBaseline = "bottom"; g.textAlign = "left"; g.font = "800 12px system-ui, sans-serif";
  g.fillText(laenge(balken), x0 + bp + 8, by + 4);
  g.textAlign = "center"; g.fillText(`Kante ${laenge(kante)}`, x0 + s / 2, y0 - tiefe * 0.7 - 6 + s * 0.07);
}

const kurz = (d: Ding) => d.name.replace(/ \(.*\)/, "").replace("Rotes ", "");
