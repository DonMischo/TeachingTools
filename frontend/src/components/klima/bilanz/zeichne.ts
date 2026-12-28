/** Der Schnitt durch die Erde: Weltraum, Lufthülle, Landschaft aus den sechs Flächen und die fließenden Pfeile. */
import { FLAECHEN, type FlaecheId, type Fluesse, type Regler } from "@/lib/klima/haushalt";
import { BODEN, pfeile, RAUM, schriftGroesse, WOLKE, type Art, type Pfeil } from "./pfeile";

/** Eine feste Pseudozufallsfolge für Sterne und Bäume */
const streu = (i: number) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

const TON: Record<Art, [band: string, punkt: string]> = {
  licht: ["rgb(255 210 60 / 0.55)", "#fff3b0"],
  waerme: ["rgb(235 90 40 / 0.55)", "#ffc08a"],
  luft: ["rgb(90 170 240 / 0.6)", "#eef4f8"],
};
const WOLKEN_ORTE = [0.24, 0.72, 0.5, 0.9, 0.08, 0.6, 0.36, 0.82, 0.16, 0.44];

function himmel(g: CanvasRenderingContext2D, b: number, h: number, r: Regler) {
  g.fillStyle = "#070d24"; g.fillRect(0, 0, b, h);
  g.fillStyle = "#cfd8ff";
  for (let i = 0; i < 70; i++) g.fillRect(streu(i) * b, streu(i + 100) * h * RAUM * 1.2, 1 + streu(i + 200), 1 + streu(i + 200));
  // Lufthülle, leicht gewölbt
  const luft = g.createLinearGradient(0, h * RAUM, 0, h * BODEN);
  luft.addColorStop(0, "rgb(70 130 220 / 0.15)"); luft.addColorStop(0.3, "rgb(80 145 225 / 0.7)"); luft.addColorStop(1, "#a9d4f2");
  const bogen = () => {
    g.beginPath(); g.moveTo(0, h * (RAUM + 0.07));
    g.quadraticCurveTo(b / 2, h * (RAUM - 0.07), b, h * (RAUM + 0.07));
    g.lineTo(b, h); g.lineTo(0, h); g.closePath();
  };
  bogen(); g.fillStyle = luft; g.fill();
  // Dunst: je mehr Treibhausgase, desto dichter
  const dunst = g.createLinearGradient(0, h * RAUM, 0, h * BODEN);
  const d = Math.min(1, r.gase / 60);
  dunst.addColorStop(0, "rgb(255 150 90 / 0)"); dunst.addColorStop(1, `rgb(235 140 80 / ${0.6 * d})`);
  bogen(); g.fillStyle = dunst; g.fill();
  // Sonne, größer bei mehr Kraft
  const rad = Math.min(b, h) * 0.075 * (r.sonne / 100), sx = b * 0.07, sy = h * 0.09;
  const glut = g.createRadialGradient(sx, sy, rad * 0.3, sx, sy, rad * 2.6);
  glut.addColorStop(0, "rgb(255 220 110 / 0.9)"); glut.addColorStop(1, "rgb(255 180 60 / 0)");
  g.fillStyle = glut; g.beginPath(); g.arc(sx, sy, rad * 2.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffe27a"; g.beginPath(); g.arc(sx, sy, rad, 0, Math.PI * 2); g.fill();
}

function wolken(g: CanvasRenderingContext2D, b: number, h: number, r: Regler, zeit: number) {
  const n = Math.round((r.wolken / 100) * 5);
  g.fillStyle = "rgb(245 248 255 / 0.82)";
  for (let i = 0; i < n; i++) {
    const x = WOLKEN_ORTE[i] * b + Math.sin(zeit * 0.4 + i) * 6, y = (WOLKE + (streu(i + 40) - 0.5) * 0.07) * h, s = b * 0.035;
    g.beginPath();
    g.ellipse(x, y, s * 1.7, s * 0.55, 0, 0, Math.PI * 2);
    g.ellipse(x - s * 0.5, y - s * 0.35, s * 0.8, s * 0.55, 0, 0, Math.PI * 2);
    g.ellipse(x + s * 0.55, y - s * 0.25, s * 0.65, s * 0.45, 0, 0, Math.PI * 2);
    g.fill();
  }
}

function stueck(g: CanvasRenderingContext2D, id: FlaecheId, x: number, w: number, y: number, t: number, zeit: number) {
  const dreieck = (a: number, b: number, c: number, d: number, e: number, f: number) => {
    g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.closePath(); g.fill();
  };
  g.fillStyle = FLAECHEN.find(f => f.id === id)!.farbe;
  g.fillRect(x, y, w + 1, t);
  if (id === "meer") {
    g.strokeStyle = "rgb(200 232 255 / 0.6)"; g.lineWidth = 1.5;
    for (let j = 0; j < 4; j++) {
      g.beginPath();
      for (let i = 0; i <= w; i += 4) {
        const py = y + 4 + (j * t) / 4.5 + Math.sin(i / 11 + zeit * 2.4 + j * 2) * 2;
        if (i) g.lineTo(x + i, py); else g.moveTo(x, py);
      }
      g.stroke();
    }
  } else if (id === "eis") {
    g.fillStyle = "#ffffff";
    for (let i = 0; i < w; i += 22) dreieck(x + i, y + 1, x + Math.min(w, i + 11), y - 8 - streu(i) * 8, x + Math.min(w, i + 24), y + 1);
    g.fillStyle = "#a9cfe6"; g.fillRect(x, y + t * 0.45, w, 3);
  } else if (id === "wueste") {
    g.fillStyle = "#eecb86";
    for (let i = 0; i < w; i += 34) { g.beginPath(); g.ellipse(x + Math.min(w - 2, i + 17), y + 2, Math.min(20, w / 2), 9, 0, Math.PI, 0); g.fill(); }
    g.strokeStyle = "#c49450"; g.lineWidth = 1;
    for (let i = 8; i < w - 14; i += 26) { g.beginPath(); g.moveTo(x + i, y + t * 0.5); g.quadraticCurveTo(x + i + 7, y + t * 0.4, x + i + 14, y + t * 0.5); g.stroke(); }
  } else if (id === "wald") {
    for (let i = 3, k = 0; i < w - 2; i += 9, k++) {
      const hoch = 14 + streu(k) * 12, px = x + i, fuss = y + 4 + (k % 3) * 4;
      g.fillStyle = "#4a3320"; g.fillRect(px - 1, fuss - 4, 2, 6);
      g.fillStyle = k % 2 ? "#1f5230" : "#2a6a3a"; dreieck(px - 6, fuss - 2, px, fuss - hoch, px + 6, fuss - 2);
    }
  } else if (id === "gras") {
    for (let i = 0, k = 0; i < w; i += 13, k++) {
      g.fillStyle = ["#a7c35a", "#d7b95a", "#7da443"][k % 3];
      dreieck(x + i, y, x + Math.min(w, i + 13), y, x + Math.min(w, i + 4), y + t);
    }
  } else {
    for (let i = 0, k = 0; i < w - 3; i += 13, k++) {
      const hoch = 11 + streu(k + 7) * 14, px = x + i + 1, br = Math.min(10, w - i);
      g.fillStyle = "#d9d3c7"; g.fillRect(px, y - hoch + 4, br, hoch);
      g.fillStyle = "#9c4232"; dreieck(px - 1, y - hoch + 4, px + br / 2, y - hoch - 3, px + br + 1, y - hoch + 4);
      g.fillStyle = "#ffd873"; g.fillRect(px + 3, y - hoch + 8, 3, 3);
    }
  }
}

function pfeil(g: CanvasRenderingContext2D, p: Pfeil, phase: number) {
  const [band, punkt] = TON[p.art];
  const dx = p.x1 - p.x0, dy = p.y1 - p.y0, l = Math.hypot(dx, dy);
  const spitze = Math.min(l * 0.4, p.breite * 0.8 + 7), halb = p.breite / 2;
  g.save();
  g.translate(p.x0, p.y0); g.rotate(Math.atan2(dy, dx));
  g.beginPath();
  g.moveTo(0, -halb); g.lineTo(l - spitze, -halb); g.lineTo(l - spitze, -halb - 4); g.lineTo(l, 0);
  g.lineTo(l - spitze, halb + 4); g.lineTo(l - spitze, halb); g.lineTo(0, halb); g.closePath();
  g.fillStyle = band; g.fill();
  const n = Math.max(3, Math.round(l / 22)), reihen = Math.max(1, Math.round(p.breite / 11));
  for (let j = 0; j < reihen; j++) {
    g.fillStyle = p.art === "luft" && j % 2 === 0 ? "#6fc0ff" : punkt;
    for (let i = 0; i < n; i++) {
      const u = ((i + j * 0.37) / n + phase * (110 / l)) % 1;
      const schlaengelt = p.art === "waerme" ? Math.sin(u * l / 6) * 1.5 : 0;
      g.beginPath();
      g.arc(u * (l - spitze), -halb + ((j + 0.5) * p.breite) / reihen + schlaengelt, Math.min(2.4, p.breite / 3 + 0.6), 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

export function zeichneErde(g: CanvasRenderingContext2D, b: number, h: number, r: Regler, f: Fluesse, phase: number, zahlen: boolean) {
  himmel(g, b, h, r);
  let x = 0;
  const y = h * BODEN;
  for (const { id } of FLAECHEN) {
    const w = (r.flaechen[id] / 100) * b;
    if (w > 0.5) stueck(g, id, x, w, y, h - y, phase * 3);
    x += w;
  }
  wolken(g, b, h, r, phase);
  const bild = pfeile(f, b, h);
  for (const p of bild.pfeile) pfeil(g, p, phase);
  if (!zahlen) return;
  g.font = `700 ${schriftGroesse(b)}px system-ui, sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  for (const s of bild.schilder) {
    const art = bild.pfeile.find(p => p.id === s.id)?.art ?? "licht";
    g.fillStyle = "rgb(8 14 32 / 0.85)";
    g.beginPath(); g.roundRect(s.x - s.b / 2, s.y - s.h / 2, s.b, s.h, s.h / 2); g.fill();
    g.fillStyle = art === "licht" ? "#ffe680" : art === "waerme" ? "#ffb08a" : "#cbe6ff";
    g.fillText(s.text, s.x, s.y + 0.5);
  }
}
