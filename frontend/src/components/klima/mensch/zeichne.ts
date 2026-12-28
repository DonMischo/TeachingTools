/** Die Badewanne: Der Hahn ist der Ausstoß, der Abfluss sind Meer und Pflanzen, der Wasserstand ist das CO₂. */

/** ppm am Wannenboden und am Rand */
const LEER = 150, VOLL = 700;
const W = 400, H = 300;
const RAND = 96, BODEN = 236, LINKS = 56, RECHTS = 304;
export const pegel = (ppm: number) => BODEN - Math.min(1, Math.max(0, (ppm - LEER) / (VOLL - LEER))) * (BODEN - RAND);

export type Wannenbild = { ppm: number; ausstoss: number; abfluss: number; zeit: number };

export function zeichneWanne(g: CanvasRenderingContext2D, b: number, h: number, w: Wannenbild) {
  const m = Math.min(b / W, h / H);
  const wand = g.createLinearGradient(0, 0, 0, h);
  wand.addColorStop(0, "#1c3550"); wand.addColorStop(1, "#0f2033");
  g.fillStyle = wand; g.fillRect(0, 0, b, h);
  g.strokeStyle = "rgb(255 255 255 / 0.07)"; g.lineWidth = 1;
  for (let x = 0; x < b; x += 34 * m) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 34 * m) { g.beginPath(); g.moveTo(0, y); g.lineTo(b, y); g.stroke(); }
  g.save();
  g.translate((b - W * m) / 2, (h - H * m) / 2); g.scale(m, m);
  g.fillStyle = "#22384a"; g.fillRect(-200, 270, W + 400, 200);

  const wanne = () => {
    g.beginPath(); g.moveTo(LINKS, RAND); g.lineTo(RECHTS, RAND);
    g.quadraticCurveTo(RECHTS, BODEN, RECHTS - 40, BODEN); g.lineTo(LINKS + 40, BODEN);
    g.quadraticCurveTo(LINKS, BODEN, LINKS, RAND); g.closePath();
  };
  // Füße
  g.fillStyle = "#c9a14a";
  for (const x of [LINKS + 34, RECHTS - 34]) { g.beginPath(); g.moveTo(x - 10, BODEN); g.lineTo(x + 10, BODEN); g.lineTo(x, 270); g.closePath(); g.fill(); }
  wanne(); g.fillStyle = "rgb(230 242 250 / 0.14)"; g.fill();

  // Wasser
  const oben = pegel(w.ppm);
  g.save(); wanne(); g.clip();
  const wasser = g.createLinearGradient(0, oben, 0, BODEN);
  wasser.addColorStop(0, "#7fd0e8"); wasser.addColorStop(1, "#23648f");
  g.beginPath(); g.moveTo(LINKS, BODEN);
  for (let x = LINKS; x <= RECHTS; x += 4) g.lineTo(x, oben + Math.sin(x / 17 + w.zeit * 3) * 2.2);
  g.lineTo(RECHTS, BODEN); g.closePath(); g.fillStyle = wasser; g.fill();
  g.fillStyle = "rgb(255 255 255 / 0.5)";
  for (let i = 0; i < 14; i++) {
    const y = BODEN - (((i * 37 + w.zeit * 22) % Math.max(1, BODEN - oben)));
    g.beginPath(); g.arc(LINKS + 30 + ((i * 53) % (RECHTS - LINKS - 60)), y, 1.6, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  wanne(); g.strokeStyle = "#eef5fa"; g.lineWidth = 5; g.stroke();

  // Marken
  g.font = "700 11px system-ui, sans-serif"; g.textBaseline = "middle"; g.textAlign = "right";
  for (const [ppm, jahr] of [[278, 1750], [427, 2025]] as const) {
    const y = pegel(ppm);
    g.setLineDash([5, 4]); g.strokeStyle = "#ffd873"; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(LINKS + 6, y); g.lineTo(RECHTS - 6, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = "rgb(8 18 30 / 0.85)"; g.fillRect(RECHTS - 100, y - 8, 90, 16);
    g.fillStyle = "#ffe7a3"; g.fillText(`${ppm} (${jahr})`, RECHTS - 14, y);
  }

  // Hahn mit Strahl
  g.strokeStyle = "#d7dee6"; g.lineWidth = 14; g.lineCap = "round";
  g.beginPath(); g.moveTo(20, 30); g.lineTo(100, 30); g.quadraticCurveTo(112, 30, 112, 52); g.stroke();
  const strahl = Math.max(0, w.ausstoss) / 4.3;
  if (strahl > 0.2) {
    g.strokeStyle = "rgb(230 130 80 / 0.85)"; g.lineWidth = strahl; g.lineCap = "butt";
    g.beginPath(); g.moveTo(112, 58); g.lineTo(112, oben); g.stroke();
    g.setLineDash([6, 10]); g.lineDashOffset = -w.zeit * 90; g.strokeStyle = "#ffe0c2"; g.lineWidth = Math.max(1, strahl / 3);
    g.stroke(); g.setLineDash([]);
  }
  // Entnahme: Der Mensch holt mehr heraus, als er hineingibt
  if (w.ausstoss < -0.2) {
    g.setLineDash([6, 6]); g.lineDashOffset = w.zeit * 60; g.strokeStyle = "#9be08a"; g.lineWidth = Math.max(2, -w.ausstoss / 2);
    g.beginPath(); g.moveTo(180, oben); g.lineTo(180, 34); g.lineTo(240, 34); g.stroke(); g.setLineDash([]);
  }
  // Überlaufen
  if (w.ppm > VOLL) {
    g.fillStyle = "rgb(127 208 232 / 0.8)";
    for (const x of [LINKS - 7, RECHTS + 3]) g.fillRect(x, RAND, 5, 270 - RAND);
  }
  // Abfluss zu Meer und Pflanzen
  g.strokeStyle = "#8696a6"; g.lineWidth = 9; g.lineJoin = "round";
  g.beginPath(); g.moveTo(250, BODEN + 4); g.lineTo(250, 254); g.lineTo(340, 254); g.stroke();
  if (Math.abs(w.abfluss) > 0.3) {
    g.setLineDash([5, 8]); g.lineDashOffset = -Math.sign(w.abfluss) * w.zeit * 60; g.strokeStyle = "#7fd0e8"; g.lineWidth = Math.min(7, Math.abs(w.abfluss) / 4 + 1);
    g.stroke(); g.setLineDash([]);
  }
  g.fillStyle = "#23648f"; g.beginPath(); g.ellipse(366, 270, 34, 12, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#4a3320"; g.fillRect(364, 222, 5, 40);
  g.fillStyle = "#3f8f52";
  for (const [x, y, r] of [[366, 214, 17], [354, 226, 12], [379, 227, 12]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.restore();
}
