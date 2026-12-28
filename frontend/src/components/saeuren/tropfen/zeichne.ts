/**
 * Zeichnet den Titrierstand: Stativ, Bürette mit Hahn, Erlenmeyerkolben auf dem Magnetrührer vor der Leuchtplatte.
 * Die Flüssigkeit kommt Punkt für Punkt aus `Mischung`: jede Stelle in der Farbe ihres eigenen pH-Werts.
 * Gezeichnet wird in festen Maßen (400 × 540), die Fläche skaliert.
 */
import { css, type RGB } from "@/lib/saeuren/indikatoren";
import type { Mischung } from "@/lib/saeuren/mischung";
import { LABOR } from "../stil";

export const W = 400, H = 540;
const BX = 200, SKALA_OBEN = 22, SKALA_UNTEN = 246; // Bürette
export const HAHN = { x: BX, y: 268 };
const SPITZE = 300;
const KO = { hals: 19, oben: 316, schulter: 352, boden: 462, breit: 84 }; // Kolben
const TISCH = 494;

export type Tropfen = { y: number; v: number };
export type Bild = {
  /** abgelesener Stand der Bürette, mL */ ml: number;
  /** 0 … 1 */ hahn: number;
  /** mL im Kolben */ volumen: number;
  tropfen: Tropfen[]; strahl: boolean;
  mischung: Mischung; farben: Uint8ClampedArray;
  /** Winkel des Rührfischs */ dreh: number; ruehrt: boolean;
  mittel: RGB;
};

/** Halbe Innenbreite des Kolbens in Höhe y */
const halb = (y: number) => {
  if (y < KO.schulter) return KO.hals;
  const t = (y - KO.schulter) / (KO.boden - KO.schulter);
  const w = KO.hals + (KO.breit - KO.hals) * t;
  const rest = KO.boden - y;
  return rest < 10 ? w - (10 - Math.sqrt(Math.max(0, 100 - (10 - rest) ** 2))) * 0.9 : w;
};
/** Füllhöhe: 20 mL stehen gut sichtbar, 70 mL reichen bis zur Schulter */
export const spiegel = (volumen: number) => KO.boden - 34 - 62 * Math.pow(Math.max(0, volumen - 20) / 50, 0.85);

let puffer: HTMLCanvasElement | null = null;
const PB = 132, PH = 84;

function fluessigkeit(g: CanvasRenderingContext2D, bild: Bild) {
  const oben = spiegel(bild.volumen), { mischung: m, farben } = bild, n = farben.length / 3 - 1;
  puffer ??= document.createElement("canvas");
  if (puffer.width !== PB) { puffer.width = PB; puffer.height = PH; }
  const p = puffer.getContext("2d")!, daten = p.createImageData(PB, PH), breite = halb(KO.boden - 12);
  for (let j = 0; j < PH; j++) {
    const v = j / (PH - 1), y = oben + v * (KO.boden - oben), w = halb(Math.min(y, KO.boden - 10));
    const gy = v * (m.h - 1), iy = Math.min(m.h - 2, Math.floor(gy)), fy = gy - iy;
    for (let i = 0; i < PB; i++) {
      const u = Math.max(0, Math.min(1, 0.5 + ((i / (PB - 1) - 0.5) * 2 * breite) / (2 * w)));
      const gx = u * (m.w - 1), ix = Math.min(m.w - 2, Math.floor(gx)), fx = gx - ix, k = iy * m.w + ix;
      const a = (m.feld[k] * (1 - fx) + m.feld[k + 1] * fx) * (1 - fy) + (m.feld[k + m.w] * (1 - fx) + m.feld[k + m.w + 1] * fx) * fy;
      const c = Math.round(a * n) * 3, z = (j * PB + i) * 4;
      daten.data[z] = farben[c]; daten.data[z + 1] = farben[c + 1]; daten.data[z + 2] = farben[c + 2]; daten.data[z + 3] = 226;
    }
  }
  p.putImageData(daten, 0, 0);
  g.save();
  g.beginPath();
  g.moveTo(BX - halb(oben), oben);
  for (let y = oben; y <= KO.boden; y += 2) g.lineTo(BX - halb(y), y);
  for (let y = KO.boden; y >= oben; y -= 2) g.lineTo(BX + halb(y), y);
  g.closePath(); g.clip();
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.drawImage(puffer, BX - breite, oben, 2 * breite, KO.boden - oben);
  // Das Glas ist rund: Ränder dunkler, Licht von hinten in der Mitte
  const r = g.createLinearGradient(BX - KO.breit, 0, BX + KO.breit, 0);
  r.addColorStop(0, "rgb(0 20 40 / 0.34)"); r.addColorStop(0.2, "rgb(0 20 40 / 0.05)"); r.addColorStop(0.5, "rgb(255 255 255 / 0.1)");
  r.addColorStop(0.82, "rgb(0 20 40 / 0.04)"); r.addColorStop(1, "rgb(0 20 40 / 0.36)");
  g.fillStyle = r; g.fillRect(BX - KO.breit, oben, 2 * KO.breit, KO.boden - oben);
  g.restore();
  // Oberfläche
  const w = halb(oben), wirbel = bild.ruehrt ? 5 : 0;
  g.beginPath(); g.ellipse(BX, oben, w, Math.max(4, w * 0.13), 0, 0, Math.PI * 2);
  g.fillStyle = css(bild.mittel, 0.95); g.fill();
  g.fillStyle = "rgb(255 255 255 / 0.34)"; g.fill();
  if (wirbel) {
    g.beginPath(); g.ellipse(BX, oben + 2, w * 0.3, 2.6, 0, 0, Math.PI * 2);
    g.fillStyle = "rgb(0 30 50 / 0.14)"; g.fill();
    g.strokeStyle = "rgb(255 255 255 / 0.55)"; g.lineWidth = 1;
    g.beginPath(); g.ellipse(BX, oben + 1, w * 0.55, 3.6, 0, bild.dreh, bild.dreh + 2.4); g.stroke();
  }
}

function hintergrund(g: CanvasRenderingContext2D, b: number, h: number) {
  const wand = g.createLinearGradient(0, 0, 0, h);
  wand.addColorStop(0, LABOR.wand); wand.addColorStop(1, LABOR.wandHell);
  g.fillStyle = wand; g.fillRect(0, 0, b, h);
}

function leuchtplatte(g: CanvasRenderingContext2D) {
  const schein = g.createRadialGradient(BX, 260, 60, BX, 260, 330);
  schein.addColorStop(0, "rgb(214 236 248 / 0.42)"); schein.addColorStop(1, "rgb(214 236 248 / 0)");
  g.fillStyle = schein; g.fillRect(-400, -200, 1200, 1000);
  const p = g.createLinearGradient(0, 12, 0, TISCH);
  p.addColorStop(0, "#ffffff"); p.addColorStop(1, "#dfeaf1");
  g.fillStyle = p; g.beginPath(); g.roundRect(82, 12, 252, TISCH - 14, 14); g.fill();
  g.strokeStyle = LABOR.leuchteRand; g.lineWidth = 2; g.stroke();
}

function tisch(g: CanvasRenderingContext2D) {
  const t = g.createLinearGradient(0, TISCH, 0, H + 40);
  t.addColorStop(0, "#4b6373"); t.addColorStop(0.06, LABOR.tisch); t.addColorStop(1, LABOR.tischKante);
  g.fillStyle = t; g.fillRect(-600, TISCH, 1600, 400);
}

const metall = (g: CanvasRenderingContext2D, x: number, b: number) => {
  const v = g.createLinearGradient(x, 0, x + b, 0);
  v.addColorStop(0, "#5b6973"); v.addColorStop(0.35, "#dbe4ea"); v.addColorStop(0.6, "#93a2ad"); v.addColorStop(1, "#4d5a63");
  return v;
};

function stativ(g: CanvasRenderingContext2D) {
  g.fillStyle = "rgb(0 0 0 / 0.3)"; g.beginPath(); g.ellipse(74, TISCH + 15, 58, 7, 0, 0, 7); g.fill();
  g.fillStyle = "#2c3a44"; g.beginPath(); g.roundRect(22, TISCH + 2, 100, 11, 4); g.fill();
  g.fillStyle = "#5a6d7a"; g.fillRect(26, TISCH + 2, 92, 2);
  g.fillStyle = metall(g, 56, 9); g.fillRect(56, -20, 9, TISCH + 24);
  g.fillStyle = "#3b4a55"; g.beginPath(); g.roundRect(50, 118, 21, 26, 4); g.fill();
  const arm = g.createLinearGradient(0, 126, 0, 136);
  arm.addColorStop(0, "#dbe4ea"); arm.addColorStop(1, "#5b6973");
  g.fillStyle = arm; g.fillRect(70, 127, 108, 8);
  g.fillStyle = "#c0563b"; g.beginPath(); g.roundRect(176, 121, 9, 20, 3); g.fill(); g.beginPath(); g.roundRect(215, 121, 9, 20, 3); g.fill();
  g.strokeStyle = "#8d9ba5"; g.lineWidth = 4; g.beginPath(); g.moveTo(180, 121); g.lineTo(180, 114); g.lineTo(220, 114); g.lineTo(220, 121); g.stroke();
}

export const pegel = (ml: number) => SKALA_OBEN + (SKALA_UNTEN - SKALA_OBEN) * (ml / 50);

function buerette(g: CanvasRenderingContext2D, bild: Bild) {
  const o = pegel(Math.min(50, bild.ml));
  g.fillStyle = "rgb(170 214 236 / 0.55)"; g.fillRect(BX - 9, o, 18, SKALA_UNTEN + 12 - o);
  g.beginPath(); g.ellipse(BX, o, 9, 2.6, 0, 0, Math.PI); g.fillStyle = "rgb(96 158 190 / 0.75)"; g.fill();
  g.fillStyle = "rgb(170 214 236 / 0.6)"; g.fillRect(BX - 3, SKALA_UNTEN + 12, 6, SPITZE - SKALA_UNTEN - 14);
  const s = g.createLinearGradient(BX - 11, 0, BX + 11, 0);
  s.addColorStop(0, "rgb(84 118 138 / 0.65)"); s.addColorStop(0.2, "rgb(255 255 255 / 0.85)"); s.addColorStop(0.4, "rgb(255 255 255 / 0.05)");
  s.addColorStop(0.8, "rgb(255 255 255 / 0.25)"); s.addColorStop(1, "rgb(84 118 138 / 0.65)");
  g.fillStyle = s; g.fillRect(BX - 11, -10, 22, SKALA_UNTEN + 20);
  g.beginPath(); g.moveTo(BX - 11, SKALA_UNTEN + 10); g.quadraticCurveTo(BX - 4, SKALA_UNTEN + 14, BX - 4, HAHN.y - 6); g.lineTo(BX + 4, HAHN.y - 6);
  g.quadraticCurveTo(BX + 4, SKALA_UNTEN + 14, BX + 11, SKALA_UNTEN + 10); g.closePath(); g.fill();
  g.strokeStyle = "#7f9cae"; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(BX - 11, -10); g.lineTo(BX - 11, SKALA_UNTEN + 10); g.moveTo(BX + 11, -10); g.lineTo(BX + 11, SKALA_UNTEN + 10); g.stroke();
  // Auslauf
  g.beginPath(); g.moveTo(BX - 4, HAHN.y + 8); g.lineTo(BX - 2.2, SPITZE); g.lineTo(BX + 2.2, SPITZE); g.lineTo(BX + 4, HAHN.y + 8); g.closePath();
  g.fillStyle = "rgb(210 230 240 / 0.8)"; g.fill(); g.stroke();
  g.strokeStyle = "#38505f"; g.fillStyle = "#22343f"; g.font = "700 10px system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
  for (let ml = 0; ml <= 50; ml++) {
    const y = pegel(ml), l = ml % 10 === 0 ? 11 : ml % 5 === 0 ? 8 : 4.5;
    g.lineWidth = ml % 5 === 0 ? 1.1 : 0.6;
    g.beginPath(); g.moveTo(BX + 11, y); g.lineTo(BX + 11 - l, y); g.stroke();
    if (ml % 10 === 0) g.fillText(String(ml), BX + 15, y + 0.5);
  }
  // Hahn: das Küken dreht sich mit der Öffnung
  g.fillStyle = "#f3f7f9"; g.strokeStyle = "#7f9cae"; g.lineWidth = 1.2;
  g.beginPath(); g.roundRect(BX - 9, HAHN.y - 7, 18, 15, 5); g.fill(); g.stroke();
  g.save(); g.translate(HAHN.x, HAHN.y); g.rotate((-bild.hahn * Math.PI) / 2);
  const k = g.createLinearGradient(0, -6, 0, 6); k.addColorStop(0, "#5fb0ff"); k.addColorStop(1, "#1c5fae");
  g.fillStyle = k; g.beginPath(); g.roundRect(-24, -4.5, 48, 9, 4.5); g.fill();
  g.fillStyle = "rgb(255 255 255 / 0.5)"; g.beginPath(); g.roundRect(-21, -3, 42, 2, 1); g.fill();
  g.restore();
}

function kolben(g: CanvasRenderingContext2D) {
  const umriss = () => {
    g.beginPath();
    g.moveTo(BX - KO.hals - 3, KO.oben); g.quadraticCurveTo(BX - KO.hals, KO.oben + 3, BX - KO.hals, KO.oben + 8);
    g.lineTo(BX - KO.hals, KO.schulter);
    g.lineTo(BX - KO.breit + 3, KO.boden - 12); g.quadraticCurveTo(BX - KO.breit - 1, KO.boden + 2, BX - KO.breit + 14, KO.boden + 2);
    g.lineTo(BX + KO.breit - 14, KO.boden + 2); g.quadraticCurveTo(BX + KO.breit + 1, KO.boden + 2, BX + KO.breit - 3, KO.boden - 12);
    g.lineTo(BX + KO.hals, KO.schulter); g.lineTo(BX + KO.hals, KO.oben + 8); g.quadraticCurveTo(BX + KO.hals, KO.oben + 3, BX + KO.hals + 3, KO.oben);
  };
  const s = g.createLinearGradient(BX - KO.breit, 0, BX + KO.breit, 0);
  s.addColorStop(0, "rgb(84 118 138 / 0.4)"); s.addColorStop(0.09, "rgb(255 255 255 / 0.55)"); s.addColorStop(0.2, "rgb(255 255 255 / 0.03)");
  s.addColorStop(0.85, "rgb(255 255 255 / 0.03)"); s.addColorStop(0.95, "rgb(255 255 255 / 0.34)"); s.addColorStop(1, "rgb(84 118 138 / 0.4)");
  umriss(); g.fillStyle = s; g.fill();
  g.strokeStyle = "#7f9cae"; g.lineWidth = 1.8; g.stroke();
  g.beginPath(); g.ellipse(BX, KO.oben, KO.hals + 3, 4, 0, 0, 7); g.stroke();
  // Glanzlicht an der Schräge
  g.strokeStyle = "rgb(255 255 255 / 0.8)"; g.lineWidth = 3; g.lineCap = "round";
  g.beginPath(); g.moveTo(BX - KO.hals - 9, KO.schulter + 26); g.lineTo(BX - KO.breit + 22, KO.boden - 26); g.stroke();
  g.lineCap = "butt";
}

function ruehrer(g: CanvasRenderingContext2D, bild: Bild) {
  g.fillStyle = "rgb(0 0 0 / 0.35)"; g.beginPath(); g.ellipse(BX, TISCH + 17, 112, 8, 0, 0, 7); g.fill();
  const k = g.createLinearGradient(0, KO.boden + 2, 0, TISCH + 14);
  k.addColorStop(0, "#f4f8fa"); k.addColorStop(0.16, "#cfdbe3"); k.addColorStop(1, "#8398a6");
  g.fillStyle = k; g.beginPath(); g.roundRect(BX - 100, KO.boden + 4, 200, TISCH + 10 - KO.boden, 7); g.fill();
  g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(BX - 94, KO.boden + 3, 188, 5, 2.5); g.fill();
  g.fillStyle = "#26343e"; g.beginPath(); g.arc(BX + 66, KO.boden + 28, 9, 0, 7); g.fill();
  g.strokeStyle = "#e9f1f5"; g.lineWidth = 2;
  const w = bild.ruehrt ? 0.6 : -2.4; g.beginPath(); g.moveTo(BX + 66, KO.boden + 28); g.lineTo(BX + 66 + 7 * Math.cos(w), KO.boden + 28 + 7 * Math.sin(w)); g.stroke();
  g.fillStyle = bild.ruehrt ? "#35d07f" : "#5b6b75"; g.beginPath(); g.arc(BX + 44, KO.boden + 28, 3, 0, 7); g.fill();
  if (bild.ruehrt) { g.fillStyle = "rgb(53 208 127 / 0.3)"; g.beginPath(); g.arc(BX + 44, KO.boden + 28, 7, 0, 7); g.fill(); }
  g.fillStyle = "#33454f"; g.font = "700 9px system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("Rührer", BX - 84, KO.boden + 28);
}

export function zeichneStand(g: CanvasRenderingContext2D, b: number, h: number, bild: Bild) {
  hintergrund(g, b, h);
  const f = Math.min(b / 330, h / H);
  g.save();
  g.translate(b / 2 - BX * f, h - H * f); g.scale(f, f);
  leuchtplatte(g); tisch(g); stativ(g); buerette(g, bild); ruehrer(g, bild);
  fluessigkeit(g, bild);
  // Rührfisch
  const lang = 15 * Math.abs(Math.cos(bild.dreh)) + 4;
  g.fillStyle = "rgb(0 20 30 / 0.25)"; g.beginPath(); g.ellipse(BX, KO.boden - 2, lang + 3, 2.4, 0, 0, 7); g.fill();
  g.fillStyle = "#fbfdfe"; g.strokeStyle = "#8fa6b5"; g.lineWidth = 1; g.beginPath(); g.roundRect(BX - lang, KO.boden - 8, 2 * lang, 7, 3.5); g.fill(); g.stroke();
  const tropf = css([120, 190, 222], 0.95);
  if (bild.strahl) { g.strokeStyle = tropf; g.lineWidth = 2.4; g.beginPath(); g.moveTo(BX, SPITZE); g.lineTo(BX, spiegel(bild.volumen)); g.stroke(); }
  else for (const t of bild.tropfen) {
    g.fillStyle = tropf; g.beginPath(); g.moveTo(BX, t.y - 6); g.quadraticCurveTo(BX + 3.8, t.y, BX, t.y + 3.4); g.quadraticCurveTo(BX - 3.8, t.y, BX, t.y - 6); g.fill();
    g.fillStyle = "rgb(255 255 255 / 0.85)"; g.beginPath(); g.arc(BX - 0.9, t.y - 0.2, 0.9, 0, 7); g.fill();
  }
  kolben(g);
  g.restore();
}

/** Punkt auf der Fläche in Maße der Zeichnung umrechnen (für den Griff am Hahn). */
export function zuBild(b: number, h: number, x: number, y: number): [number, number] {
  const f = Math.min(b / 330, h / H);
  return [(x - (b / 2 - BX * f)) / f, (y - (h - H * f)) / f];
}
export const START_Y = SPITZE + 3;
