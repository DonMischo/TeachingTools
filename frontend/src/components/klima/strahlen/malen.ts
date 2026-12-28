/** Die Bühne zeichnen: Weltraum, Himmel, Schichten, Moleküle, Wellenpakete, Landschaft. */
import { STRAHLEN, type StrahlId } from "@/lib/klima/strahlen";
import { BODEN, DUNST_Y, OZON_Y, SATELLIT, WOLKE_Y, type Molekuel, type Welt } from "./modell";

type G = CanvasRenderingContext2D;
/** Wellenlänge auf dem Bildschirm (nur zum Unterscheiden, nicht maßstäblich) */
const WELLE: Record<StrahlId, number> = { uvc: 4.5, uvb: 6, blau: 8, rot: 11, ir6: 15, ir10: 19, ir15: 25 };
const ATOM = { O: ["#ff9d8f", "#d6302b"], C: ["#8b929c", "#2f343c"], H: ["#ffffff", "#c5ced9"], N: ["#93b4ff", "#2f55c4"] } as const;
const bruch = (x: number) => x - Math.floor(x);

function schein(g: G, x: number, y: number, r: number, farbe: string, alpha = 1) {
  const v = g.createRadialGradient(x, y, 0, x, y, r);
  v.addColorStop(0, farbe); v.addColorStop(1, farbe + "00"); // gleiche Farbe, sonst dunkler Rand
  g.globalAlpha = alpha; g.fillStyle = v;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.globalAlpha = 1;
}

function atom(g: G, x: number, y: number, r: number, art: keyof typeof ATOM) {
  const v = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  v.addColorStop(0, ATOM[art][0]); v.addColorStop(1, ATOM[art][1]);
  g.fillStyle = v;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

/** `s` Maßstab, `q` Auslenkung der Schwingung (−1 … 1) */
function molekuel(g: G, m: Molekuel, s: number, q: number) {
  const r = 6 * s, h = 3.8 * s;
  switch (m.art) {
    case "n2": case "o2": {
      const a = m.art === "n2" ? "N" : "O", d = r * 0.75 + q * 2 * s;
      atom(g, -d, 0, r, a); atom(g, d, 0, r, a); break;
    }
    case "h2o":
      atom(g, -r - q * s, r * 0.7 - q * 3 * s, h, "H"); atom(g, r + q * s, r * 0.7 - q * 3 * s, h, "H"); atom(g, 0, q * 1.5 * s, r, "O"); break;
    case "co2":
      atom(g, -1.6 * r, -q * 3 * s, r, "O"); atom(g, 1.6 * r, -q * 3 * s, r, "O"); atom(g, 0, q * 3.5 * s, r * 0.95, "C"); break;
    case "ch4": {
      const d = r + q * 2 * s;
      atom(g, -d, -d * 0.6, h, "H"); atom(g, d, -d * 0.6, h, "H"); atom(g, 0, 0, r, "C"); atom(g, -d * 0.5, d, h, "H"); atom(g, d * 0.8, d * 0.7, h, "H"); break;
    }
    case "o3":
      atom(g, -1.3 * r, r * 0.6 - q * 3 * s, r, "O"); atom(g, 1.3 * r, r * 0.6 - q * 3 * s, r, "O"); atom(g, 0, -r * 0.2 + q * 2 * s, r, "O"); break;
  }
}

function paket(g: G, x: number, y: number, dx: number, dy: number, strahl: StrahlId, s: number, t: number) {
  const farbe = STRAHLEN.find(x => x.id === strahl)!.farbe, l = WELLE[strahl] * s, lang = Math.max(30 * s, l * 2.2);
  const n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
  schein(g, x, y, 17 * s, farbe, 0.45);
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const u = i / 40, d = (u - 0.5) * lang;
    const a = Math.sin(Math.PI * u) * 5.5 * s * Math.sin((d / l) * Math.PI * 2 - t * 14);
    const px = x + ux * d - uy * a, py = y + uy * d + ux * a;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.lineCap = "round"; g.lineJoin = "round";
  g.strokeStyle = farbe; g.lineWidth = 3.6 * s; g.stroke();
  g.strokeStyle = "#ffffff"; g.lineWidth = 1.1 * s; g.stroke();
}

function wolke(g: G, x: number, y: number, r: number, hell: number) {
  schein(g, x, y, r * 2.6, "#e8f1ff", 0.35 + hell * 0.6);
  const v = g.createLinearGradient(0, y - r, 0, y + r * 0.8);
  v.addColorStop(0, "#ffffff"); v.addColorStop(1, "#aebfd6");
  g.globalAlpha = 0.86; g.fillStyle = v;
  g.beginPath();
  for (const [dx, dy, k] of [[-1.35, 0.25, 0.55], [-0.6, -0.1, 0.82], [0.25, -0.3, 0.95], [1.05, 0.05, 0.7], [1.55, 0.3, 0.42], [0, 0.3, 0.7]]) {
    g.moveTo(x + dx * r + r * k, y + dy * r);
    g.arc(x + dx * r, y + dy * r, r * k, 0, Math.PI * 2);
  }
  g.fill();
  g.globalAlpha = 1;
}

export function male(g: G, b: number, h: number, w: Welt, ruhig: boolean) {
  const s = Math.max(0.7, Math.min(b, h) / 480), t = ruhig ? 0 : w.t, boden = BODEN * h;
  const himmel = g.createLinearGradient(0, 0, 0, boden);
  for (const [stelle, farbe] of [[0, "#03040d"], [0.16, "#0a1236"], [0.4, "#1d4484"], [0.72, "#4d8bcb"], [1, "#a9d4ef"]] as const) himmel.addColorStop(stelle, farbe);
  g.fillStyle = himmel; g.fillRect(0, 0, b, h);
  g.fillStyle = "#ffffff";
  for (let i = 1; i <= 50; i++) {
    g.globalAlpha = 0.3 + 0.6 * bruch(i * 0.37);
    g.fillRect(bruch(i * 0.618034) * b, bruch(i * 0.754877) * h * 0.2, 1.4 * s, 1.4 * s);
  }
  g.globalAlpha = 1;
  schein(g, b * 0.04, h * 0.02, 110 * s, "#ffb02e", 0.8);
  schein(g, b * 0.04, h * 0.02, 44 * s, "#fff6c8");

  if (w.an.includes("o3")) {
    const oben = (OZON_Y - 0.08) * h, v = g.createLinearGradient(0, oben, 0, (OZON_Y + 0.08) * h);
    v.addColorStop(0, "rgba(120,110,255,0)"); v.addColorStop(0.5, "rgba(150,135,255,0.45)"); v.addColorStop(1, "rgba(120,110,255,0)");
    g.fillStyle = v; g.fillRect(0, oben, b, 0.16 * h);
  }
  if (w.an.includes("staub")) {
    for (let i = 1; i <= 110; i++) {
      g.globalAlpha = 0.25 + 0.4 * bruch(i * 0.23);
      g.fillStyle = "#e3c394";
      g.fillRect(bruch(i * 0.618034 + t * 0.004) * b, (DUNST_Y - 0.09 + 0.18 * bruch(i * 0.754877)) * h, 2.2 * s, 2.2 * s);
    }
    g.globalAlpha = 1;
    for (const x of [0.2, 0.55, 0.85]) schein(g, x * b, DUNST_Y * h, 0.2 * b, "#c9a36e", 0.3 + w.detektor.dunst * 0.4);
  }

  // Satellit mit Messgerät
  const sx = b * 0.84, sy = SATELLIT * h;
  if (w.detektor.satellit) schein(g, sx, sy, 46 * s, "#7cf3ff", w.detektor.satellit / 0.6);
  g.fillStyle = "#3566b8"; g.fillRect(sx - 30 * s, sy - 6 * s, 18 * s, 12 * s); g.fillRect(sx + 12 * s, sy - 6 * s, 18 * s, 12 * s);
  g.fillStyle = "#d9dee8"; g.fillRect(sx - 10 * s, sy - 9 * s, 20 * s, 18 * s);
  g.fillStyle = w.detektor.satellit ? "#8ff7ff" : "#48536b"; g.beginPath(); g.arc(sx, sy + 10 * s, 5 * s, 0, Math.PI * 2); g.fill();

  // Berge, Wiese, warme Oberfläche
  const huegel = (hoehe: number, versatz: number, farbe: string) => {
    g.fillStyle = farbe; g.beginPath(); g.moveTo(0, boden);
    for (let i = 0; i <= 24; i++) g.lineTo((i / 24) * b, boden - hoehe * h * (0.55 + 0.45 * Math.sin(i * 0.55 + versatz)));
    g.lineTo(b, boden); g.closePath(); g.fill();
  };
  huegel(0.075, 1, "#4d6f8f"); huegel(0.045, 3.4, "#2f6050");
  const erde = g.createLinearGradient(0, boden, 0, h);
  erde.addColorStop(0, "#4f8a3c"); erde.addColorStop(0.15, "#6b4a2b"); erde.addColorStop(1, "#2a1a0e");
  g.fillStyle = erde; g.fillRect(0, boden, b, h - boden);
  g.save(); g.translate(b / 2, boden + 3 * s); g.scale(1, 0.14);
  schein(g, 0, 0, b * 0.6, "#ff8a2a", 0.25 + 0.7 * w.waerme);
  g.restore();

  // Messplatte am Boden und Thermometer
  const px = b * 0.62, py = boden + 6 * s;
  if (w.detektor.boden) schein(g, px, py, 48 * s, "#fff1a8", w.detektor.boden / 0.6);
  g.fillStyle = w.detektor.boden ? "#fff6c0" : "#8d99ab";
  g.beginPath(); g.ellipse(px, py, 30 * s, 6 * s, 0, 0, Math.PI * 2); g.fill();
  const tx = b * 0.1, fuss = boden + 16 * s, lang = 46 * s;
  g.lineCap = "round";
  g.strokeStyle = "#f4f6fa"; g.lineWidth = 8 * s; g.beginPath(); g.moveTo(tx, fuss); g.lineTo(tx, fuss - lang); g.stroke();
  g.strokeStyle = "#e0432f"; g.lineWidth = 3.5 * s; g.beginPath(); g.moveTo(tx, fuss); g.lineTo(tx, fuss - lang * (0.15 + 0.8 * w.waerme)); g.stroke();
  g.fillStyle = "#e0432f"; g.beginPath(); g.arc(tx, fuss + 2 * s, 6.5 * s, 0, Math.PI * 2); g.fill();

  for (const m of w.molekuele) {
    const x = m.x * b + (ruhig ? 0 : Math.sin(t * 0.5 + m.nr) * 4 * s), y = m.y * h + (ruhig ? 0 : Math.cos(t * 0.4 + m.nr * 2) * 3 * s);
    if (m.erregt) schein(g, x, y, 30 * s, STRAHLEN.find(x => x.id === m.welle)!.farbe, Math.min(1, m.erregt));
    g.save(); g.translate(x, y); g.rotate(Math.sin(m.nr * 2.7 + t * 0.2) * 0.7);
    molekuel(g, m, s, m.erregt ? Math.sin(w.t * 28) * Math.min(1, m.erregt) : 0);
    g.restore();
  }

  if (w.an.includes("wolke")) {
    const r = Math.min(34 * s, b * 0.075);
    for (const [x, dy] of [[0.16, 0.01], [0.48, -0.015], [0.8, 0.012]]) wolke(g, x * b, (WOLKE_Y + dy) * h, r, w.detektor.wolke);
  }

  for (const p of w.photonen) if (p.warten <= 0) {
    const gerade = !p.neu && !p.erledigt;
    const dx = gerade ? (p.mx - p.x0) * b : p.vx * b, dy = gerade ? (p.bei - p.y0) * h : p.vy * h;
    paket(g, p.x * b, p.y * h, dx, dy, p.strahl, s, w.t);
  }
}
