/** Gemeinsames Licht über Rinde und Faltern: Randabdunklung und weiche Blattschatten (mit »multiply«). */
import { rng } from "@/lib/bausteine/rng";

/** So weit dürfen die Blattschatten wandern (Bühneneinheiten) */
const WEG = 24;

function fleck(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, winkel: number, deckung: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(winkel);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(20,30,10,${deckung})`);
  g.addColorStop(1, "rgba(20,30,10,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

export function lichtFuer(breite: number, hoehe: number) {
  const rand = document.createElement("canvas");
  rand.width = breite;
  rand.height = hoehe;
  const r = rand.getContext("2d")!;
  const g = r.createRadialGradient(breite / 2, hoehe / 2, Math.min(breite, hoehe) * 0.35,
    breite / 2, hoehe / 2, Math.hypot(breite, hoehe) / 2);
  g.addColorStop(0, "rgba(15,10,0,0)");
  g.addColorStop(1, "rgba(15,10,0,0.14)");
  r.fillStyle = g;
  r.fillRect(0, 0, breite, hoehe);

  const laub = document.createElement("canvas");
  laub.width = breite + 2 * WEG;
  laub.height = hoehe + 2 * WEG;
  const l = laub.getContext("2d")!;
  const z = rng(5);
  for (let i = 0; i < 5; i++) {
    fleck(l, z() * laub.width, z() * laub.height, breite * (0.14 + 0.1 * z()), breite * (0.07 + 0.05 * z()),
      z() * Math.PI, 0.09);
  }

  /** t in Millisekunden; 0 = stehendes Licht */
  return (ctx: CanvasRenderingContext2D, t: number) => {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(laub, -WEG + WEG * Math.sin(t / 7000), -WEG + WEG * Math.sin(t / 9000));
    ctx.drawImage(rand, 0, 0);
    ctx.restore();
  };
}
