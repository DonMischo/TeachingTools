/** Der Wald auf den Platten: Wie viel von jeder Art zu sehen ist, sagt allein ihr Bestand (100 = Anfang). */
import { ARTEN, type Art, type WaldBild } from "./live";
import { brombeere, buche, gras, GROESSE, luecke, PAPIER, pilz, PLATTE, stumpf, tier, tinte, wuerfel, type G, type TierArt } from "./schnitt";

export const BREIT = 1600, HOCH = 900;
/** So viele Figuren stehen für den Anfangsbestand, und so viele passen höchstens ins Bild. */
export const ZAHL: Record<Art, [number, number]> = { gras: [62, 150], brombeere: [7, 14], buche: [7, 13], maus: [5, 11], hase: [4, 9], reh: [3, 7], fuchs: [2, 5], luchs: [1, 4] };
export function figuren(art: Art, stand: number): number {
  const [start, max] = ZAHL[art];
  return stand <= 0 ? 0 : Math.min(max, Math.max(1, Math.round((start * stand) / 100)));
}

/** Feste Plätze: gut verteilt, und wer dazukommt, verschiebt niemanden. */
const goldig = (i: number, saat: number) => (i * 0.618034 + saat * 0.37) % 1;
const REIHE: Record<TierArt, [number, number]> = { maus: [838, 34], hase: [752, 70], reh: [652, 60], fuchs: [742, 70], luchs: [690, 60] };
const LUECKE: Record<TierArt, [number, number]> = { maus: [250, 850], hase: [560, 800], reh: [1130, 760], fuchs: [840, 825], luchs: [1400, 800] };

function huegel(g: G, y: number, hoch: number, saat: number, ton: number, baeume: boolean) {
  const r = wuerfel(saat), a = r() * 6, h = (x: number) => y - hoch * (0.5 + 0.32 * Math.sin(x / 260 + a) + 0.18 * Math.sin(x / 97 + a * 2));
  g.fillStyle = g.strokeStyle = PAPIER; g.lineWidth = 7;
  const p = new Path2D();
  p.moveTo(-20, HOCH);
  for (let x = -20; x <= BREIT + 20; x += 10) {
    if (baeume) { const k = 14 + r() * 22; p.lineTo(x, h(x)); p.lineTo(x + 5, h(x) - k); } else p.lineTo(x, h(x));
  }
  p.lineTo(BREIT + 20, HOCH); p.closePath();
  g.stroke(p); g.fill(p); g.fillStyle = tinte("gruen", ton); g.fill(p);
}

function sonne(g: G, duerre: boolean) {
  const [x, y, r] = duerre ? [1130, 225, 165] : [1240, 165, 62];
  g.fillStyle = tinte("rot", duerre ? 1 : 0.95); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = tinte("rot"); g.lineCap = "round";
  const n = duerre ? 40 : 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, l = (duerre ? 60 : 26) * (i % 2 ? 1 : 0.55);
    g.lineWidth = duerre ? 7 : 5; g.beginPath(); g.moveTo(x + Math.cos(a) * (r + 16), y + Math.sin(a) * (r + 16)); g.lineTo(x + Math.cos(a) * (r + 16 + l), y + Math.sin(a) * (r + 16 + l)); g.stroke();
  }
}

export function maleWald(g: G, w: WaldBild, takt: number) {
  g.setTransform(g.canvas.width / BREIT, 0, 0, g.canvas.height / HOCH, 0, 0);
  g.fillStyle = PAPIER; g.fillRect(0, 0, BREIT, HOCH);
  const { stand } = w, gruen = Math.min(1.5, (stand.gras + stand.brombeere + stand.buche) / 300), n = (a: Art) => figuren(a, stand[a]);
  sonne(g, w.duerre);
  huegel(g, 430, 120, 3, 0.1 + 0.16 * gruen, true);
  huegel(g, 500, 110, 8, 0.14 + 0.26 * gruen, true);
  huegel(g, 590, 60, 5, 0.04 + 0.1 * gruen, false);

  const dinge: [number, () => void][] = [];
  const baeume = n("buche");
  for (let i = 0; i < ZAHL.buche[1]; i++) {
    const hinten = i % 3 === 1, x = 70 + goldig(i, 1) * 1460, y = hinten ? 560 + (i % 4) * 8 : 612 + (i % 5) * 13, s = hinten ? 0.92 : 1.24;
    if (i < baeume) dinge.push([y, () => buche(g, x, y, s, i, takt, hinten ? 0.66 : 1)]);
    else if (i < ZAHL.buche[0]) dinge.push([y, () => stumpf(g, x, y, s * 1.1)]);
  }
  for (let i = 0; i < n("brombeere"); i++) {
    const x = 60 + goldig(i, 2.3) * 1480, y = 668 + (i % 4) * 34;
    dinge.push([y, () => brombeere(g, x, y, 0.86 + (i % 3) * 0.12, i, takt)]);
  }
  for (let i = 0; i < n("gras"); i++) {
    const y = 625 + goldig(i, 5.1) * 275, x = -10 + goldig(i * 7, 0.6) * 1620;
    dinge.push([y, () => gras(g, x, y, 0.5 + (y - 600) / 420, i, takt, y < 680 ? 0.72 : 1)]);
  }
  for (const art of Object.keys(REIHE) as TierArt[]) {
    for (let i = 0; i < n(art); i++) {
      const [y0, dy] = REIHE[art], y = y0 + goldig(i, art.length + 1) * dy, x = 110 + goldig(i * 5 + ARTEN.indexOf(art) * 3, 1.3) * 1380; // gemeinsame Folge: Nachbarn verschiedener Arten stehen auseinander
      dinge.push([y, () => tier(g, art, x, y, GROESSE[art] * (0.92 + (y - 640) / 700), (i + art.length) % 2 === 0, takt, i)]);
    }
  }
  for (let i = 0; i < Math.min(18, w.pilze); i++) {
    const x = 50 + goldig(i, 3.2) * 1500, y = 842 + (i % 3) * 18;
    dinge.push([y, () => pilz(g, x, y, 0.95, i)]);
  }
  dinge.sort((a, b) => a[0] - b[0]).forEach(d => d[1]());
  // Eine Art fehlt: Ihr Umriss bleibt weiß, der Druck läuft um ihn herum. Er liegt über allem, damit ihn niemand übersieht.
  for (const art of Object.keys(LUECKE) as TierArt[]) if (stand[art] <= 0) luecke(g, art, ...LUECKE[art], GROESSE[art] * (art === "maus" ? 1.9 : 1.35), art === "reh" || art === "luchs");
}

/** Das kleine Blatt auf dem Handy: die eigene Art, so viele wie der Bestand hergibt. Hochformat-tauglich, 800 × 560. */
export const KLEIN = [800, 560] as const;
export function maleEigenes(g: G, art: Art | "pilz", wert: number, takt: number) {
  const [B, H] = KLEIN;
  g.setTransform(g.canvas.width / B, 0, 0, g.canvas.height / H, 0, 0);
  g.fillStyle = PAPIER; g.fillRect(0, 0, B, H);
  const k = wert <= 0 ? 1 : Math.min(9, Math.max(1, Math.round(wert / 34)));
  const ordne = (i: number, breite: number): [number, number, number] => {
    const reihe = i === 0 ? 0 : i < 4 ? 1 : 2, x = i === 0 ? 400 : i < 4 ? [150, 655, 400][i - 1] : [80, 270, 530, 725, 400][i - 4];
    return [x + (i ? (breite * ((i * 37) % 11 - 5)) / 60 : 0), [505, 415, 345][reihe], [1, 0.62, 0.42][reihe]];
  };
  g.fillStyle = tinte("gruen", 0.2); g.beginPath(); g.moveTo(0, 330); g.quadraticCurveTo(400, 270, 800, 335); g.lineTo(800, H); g.lineTo(0, H); g.fill();
  const bild = Array.from({ length: k }, (_, i) => i).reverse();
  if (art === "pilz") { [[400, 500, 5.4], [165, 480, 2.6], [660, 490, 3]].forEach(([x, y, s], i) => pilz(g, x, y, s, i)); return; }
  for (const i of bild) {
    const [x, y, s] = ordne(i, 60);
    if (art === "gras") for (let j = 0; j < 3; j++) gras(g, x + (j - 1) * 90 * s, y + 25, 3.6 * s, i * 3 + j, takt, i > 3 ? 0.6 : 1);
    else if (art === "brombeere") brombeere(g, x, y + 20, 3 * s, i, takt, i > 3 ? 0.6 : 1);
    else if (art === "buche") buche(g, x, y + 25, 1.12 * s, i, takt, i > 3 ? 0.6 : 1);
    else tier(g, art, x + (art === "maus" ? 40 * s : 0), y, (art === "maus" ? 4.6 : art === "hase" ? 3 : 2.35) * s, i % 2 === 1, takt, i * 3, tinte(PLATTE[art], i > 3 ? 0.62 : 1));
  }
}
