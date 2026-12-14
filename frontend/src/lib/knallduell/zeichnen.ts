/**
 * Knall-Duell: das Spielfeld auf einem Canvas zeichnen — Rasen, Steinmauern,
 * Holzkisten, Knaller mit Zündschnur, Flammenkreuz und zwei runde Figuren.
 * Alles aus Formen gezeichnet, keine Bilder. Farben fest (Canvas kennt keine
 * CSS-Variablen); die Figuren unterscheiden sich zusätzlich durch Form der
 * Mütze und das Namensschild, nicht nur durch Farbe.
 */
import type { DuellStand } from "./typen";

export const SPALTEN = 13;
export const ZEILEN = 11;

export const FIGUR_FARBEN = [
  { haupt: "#2563eb", hell: "#60a5fa", dunkel: "#1e3a8a" },
  { haupt: "#e11d48", hell: "#fb7185", dunkel: "#881337" },
];

export type Pos = { x: number; y: number };

export interface ZeichenStand {
  stand: DuellStand;
  /** angezeigte (weich gleitende) Position je Figur */
  pos: Map<string, Pos>;
  /** ms seit Empfang des Stands — damit Zündschnüre weiterbrennen */
  seitEmpfang: number;
  /** ms seit Seitenstart, für Flackern und Blinken */
  zeit: number;
  /** schlicht: kleine Übersicht ohne Namen und Funken */
  klein?: boolean;
}

/** Bleibt die Spielzeit gerade stehen? (Frage offen und Pause an, oder Ende) */
export function uhrSteht(s: DuellStand): boolean {
  return s.phase === "ende" || (s.pause && (s.phase === "frage" || s.phase === "ergebnis"));
}

export function zeichne(ctx: CanvasRenderingContext2D, breite: number, hoehe: number, z: ZeichenStand) {
  const { stand, pos, seitEmpfang, zeit, klein } = z;
  const g = Math.floor(Math.min(breite / SPALTEN, hoehe / ZEILEN));
  const ox = Math.floor((breite - g * SPALTEN) / 2);
  const oy = Math.floor((hoehe - g * ZEILEN) / 2);
  ctx.clearRect(0, 0, breite, hoehe);
  ctx.save();
  ctx.translate(ox, oy);

  // Boden: Rasen im Schachbrett
  for (let y = 0; y < ZEILEN; y++) {
    for (let x = 0; x < SPALTEN; x++) {
      ctx.fillStyle = (x + y) % 2 ? "#4d8b3f" : "#56974a";
      ctx.fillRect(x * g, y * g, g, g);
    }
  }

  // Flammen unter Mauern und Figuren
  const flackern = 0.85 + 0.15 * Math.sin(zeit / 40);
  for (const [x, y] of stand.flammen) flamme(ctx, x * g, y * g, g, flackern);

  for (let y = 0; y < ZEILEN; y++) {
    const zeile = stand.feld[y] ?? "";
    for (let x = 0; x < SPALTEN; x++) {
      const c = zeile[x];
      if (c === "#") mauer(ctx, x * g, y * g, g);
      else if (c === "+") kiste(ctx, x * g, y * g, g);
    }
  }

  const laeuft = !uhrSteht(stand);
  for (const [x, y, rest] of stand.knaller) {
    const r = Math.max(0, rest - (laeuft ? seitEmpfang : 0));
    knaller(ctx, x * g, y * g, g, r, zeit, !!klein);
  }

  stand.figuren.forEach((f, i) => {
    const p = pos.get(f.key) ?? { x: f.x, y: f.y };
    // Nach einem Treffer blinkt die Figur
    if (f.schutz && Math.floor(zeit / 110) % 2 === 0) return;
    figur(ctx, p.x * g, p.y * g, g, i, f.schild, f.key === stand.du, f.bot);
    if (!klein) namensschild(ctx, p.x * g + g / 2, p.y * g - g * 0.12, g, f.name, i, f.key === stand.du);
  });
  ctx.restore();
}

function mauer(ctx: CanvasRenderingContext2D, x: number, y: number, g: number) {
  ctx.fillStyle = "#5b6170";
  ctx.fillRect(x, y, g, g);
  const b = Math.max(1, g * 0.08);
  ctx.fillStyle = "#7d8496";
  ctx.fillRect(x, y, g, b);
  ctx.fillRect(x, y, b, g);
  ctx.fillStyle = "#3b404c";
  ctx.fillRect(x, y + g - b, g, b);
  ctx.fillRect(x + g - b, y, b, g);
  // Fugen
  ctx.fillStyle = "#4a4f5c";
  ctx.fillRect(x + b, y + g / 2 - b / 2, g - 2 * b, b * 0.7);
  ctx.fillRect(x + g / 2 - b / 2, y + b, b * 0.7, g / 2 - b);
  ctx.fillRect(x + g / 4, y + g / 2, b * 0.7, g / 2 - b);
}

function kiste(ctx: CanvasRenderingContext2D, x: number, y: number, g: number) {
  const r = g * 0.06;
  ctx.fillStyle = "#b9783b";
  ctx.fillRect(x + r, y + r, g - 2 * r, g - 2 * r);
  ctx.strokeStyle = "#7c4a1e";
  ctx.lineWidth = Math.max(1, g * 0.07);
  ctx.strokeRect(x + r * 1.5, y + r * 1.5, g - 3 * r, g - 3 * r);
  ctx.beginPath();
  ctx.moveTo(x + r * 2, y + r * 2);
  ctx.lineTo(x + g - r * 2, y + g - r * 2);
  ctx.moveTo(x + g - r * 2, y + r * 2);
  ctx.lineTo(x + r * 2, y + g - r * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(x + r * 2, y + r * 2, g - 4 * r, g * 0.08);
}

function flamme(ctx: CanvasRenderingContext2D, x: number, y: number, g: number, f: number) {
  const cx = x + g / 2, cy = y + g / 2;
  const grad = ctx.createRadialGradient(cx, cy, g * 0.05, cx, cy, g * 0.62 * f);
  grad.addColorStop(0, "#fffbe0");
  grad.addColorStop(0.35, "#ffd23f");
  grad.addColorStop(0.7, "#ff7a1a");
  grad.addColorStop(1, "rgba(220,40,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(x - g * 0.1, y - g * 0.1, g * 1.2, g * 1.2);
}

function knaller(ctx: CanvasRenderingContext2D, x: number, y: number, g: number, restMs: number, zeit: number, klein: boolean) {
  const cx = x + g / 2, cy = y + g / 2;
  // Je näher die Zündung, desto schneller pulsiert er
  const puls = 1 + 0.08 * Math.sin(zeit / Math.max(40, restMs / 8));
  const w = g * 0.34 * puls, h = g * 0.62 * puls;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + h / 2, w * 0.8, g * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = restMs < 600 && Math.floor(zeit / 80) % 2 ? "#ff6b6b" : "#d62828";
  ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
  ctx.fillStyle = "#f8f1e5";
  ctx.fillRect(cx - w / 2, cy - h * 0.1, w, h * 0.16);
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.fillRect(cx - w / 2 + w * 0.12, cy - h / 2, w * 0.14, h);
  // Zündschnur wird kürzer
  const anteil = Math.min(1, restMs / 2400);
  const lx = cx + g * 0.18 * anteil, ly = cy - h / 2 - g * 0.18 * anteil;
  ctx.strokeStyle = "#3b2f2f";
  ctx.lineWidth = Math.max(1, g * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.quadraticCurveTo(cx + g * 0.02, cy - h / 2 - g * 0.12 * anteil, lx, ly);
  ctx.stroke();
  if (!klein) {
    for (let i = 0; i < 4; i++) {
      const a = zeit / 60 + i * 1.7;
      ctx.fillStyle = i % 2 ? "#ffd23f" : "#fff6c2";
      ctx.fillRect(lx + Math.cos(a) * g * 0.07, ly + Math.sin(a * 1.3) * g * 0.07, g * 0.05, g * 0.05);
    }
  }
}

function figur(ctx: CanvasRenderingContext2D, x: number, y: number, g: number, i: number, schild: boolean, du: boolean, bot: boolean) {
  const farbe = FIGUR_FARBEN[i % 2];
  const cx = x + g / 2, cy = y + g * 0.56;
  const r = g * 0.32;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(cx, y + g * 0.9, r * 0.9, g * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  if (du) {
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = Math.max(1.5, g * 0.05);
    ctx.beginPath();
    ctx.ellipse(cx, y + g * 0.9, r * 1.05, g * 0.11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Körper
  const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  grad.addColorStop(0, farbe.hell);
  grad.addColorStop(1, farbe.haupt);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = farbe.dunkel;
  ctx.lineWidth = Math.max(1, g * 0.04);
  ctx.stroke();
  // Mütze: Figur 1 mit Bommel, Figur 2 mit Zacke — auch ohne Farbe zu unterscheiden
  ctx.fillStyle = farbe.dunkel;
  ctx.beginPath();
  if (i % 2 === 0) {
    ctx.arc(cx, cy - r * 0.55, r * 0.62, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(cx, cy - r * 1.2, r * 0.22, 0, Math.PI * 2);
  } else {
    ctx.moveTo(cx - r * 0.65, cy - r * 0.5);
    ctx.lineTo(cx - r * 0.3, cy - r * 1.25);
    ctx.lineTo(cx, cy - r * 0.75);
    ctx.lineTo(cx + r * 0.3, cy - r * 1.25);
    ctx.lineTo(cx + r * 0.65, cy - r * 0.5);
    ctx.closePath();
  }
  ctx.fill();
  // Gesicht
  ctx.fillStyle = "#fff";
  const ay = cy - r * 0.05;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * r * 0.33, ay, r * 0.2, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#111827";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    if (bot) ctx.rect(cx + s * r * 0.33 - r * 0.08, ay - r * 0.08, r * 0.16, r * 0.16);
    else ctx.arc(cx + s * r * 0.33, ay + r * 0.04, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  if (schild) {
    ctx.strokeStyle = "rgba(125,211,252,0.9)";
    ctx.lineWidth = Math.max(2, g * 0.07);
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.15, r * 1.35, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function namensschild(ctx: CanvasRenderingContext2D, cx: number, y: number, g: number, name: string, i: number, du: boolean) {
  const text = du ? `${name} (du)` : name;
  ctx.font = `bold ${Math.max(9, Math.round(g * 0.26))}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + g * 0.2;
  const h = g * 0.34;
  ctx.fillStyle = "rgba(15,23,42,0.75)";
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, y - h, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = i % 2 ? "#fecdd3" : "#bfdbfe";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, y - h / 2 + 0.5);
}
