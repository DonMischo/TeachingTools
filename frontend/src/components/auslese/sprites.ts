/** Falterbilder, einmal gemalt und gemerkt: Jagd, Rinde und Schaukasten zeigen dieselben. */
import { hash } from "@/lib/bausteine/rng";
import { malFalter } from "@/lib/auslese/falter";
import { spannweite, type Genom } from "@/lib/auslese/werte";
import { aussehen } from "@/lib/auslese/zucht";

const GEMERKT = 200;
const bilder = new Map<string, HTMLCanvasElement>();
const schatten = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

function leinwand(breite: number, hoehe: number) {
  const c = document.createElement("canvas");
  c.width = breite;
  c.height = hoehe;
  return c;
}

export function falterBild(g: Genom, pixel: number): HTMLCanvasElement {
  const a = aussehen(g);
  const schluessel = JSON.stringify(a) + pixel;
  let bild = bilder.get(schluessel);
  if (bild) return bild;
  bild = leinwand(pixel, pixel);
  const ctx = bild.getContext("2d");
  if (!ctx) return bild;
  // Sprenkel aus den gerundeten Merkmalen: gleiche Gene, gleiches Bild
  const seed = hash([a.hell, a.ton, a.zeichnung, a.groesse].map(w => Math.round(w * 100)).concat(a.binde ? 1 : 0));
  const daten = ctx.createImageData(pixel, pixel);
  daten.data.set(malFalter(a, pixel, seed));
  ctx.putImageData(daten, 0, 0);
  if (bilder.size >= GEMERKT) bilder.delete(bilder.keys().next().value!);
  bilder.set(schluessel, bild);
  return bild;
}

/** Dunkler Umriss, klein gemalt: beim Hochziehen wird er weich (ctx.filter fehlt in Safari). */
function schattenBild(bild: HTMLCanvasElement) {
  let s = schatten.get(bild);
  if (s) return s;
  const kante = Math.max(1, Math.round(bild.width / 4));
  s = leinwand(kante, kante);
  const ctx = s.getContext("2d")!;
  ctx.drawImage(bild, 0, 0, kante, kante);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, kante, kante);
  schatten.set(bild, s);
  return s;
}

/** Kantenlänge des Bildes auf der Rinde, in Bühneneinheiten */
export const falterKante = (g: Genom, einheit: number) => (spannweite(aussehen(g).groesse) * einheit) / 0.94;

/** Für die Rinde 1,5-fach gemalt und verkleinert: schärfer */
export const jagdBild = (g: Genom, einheit: number) => falterBild(g, Math.round(falterKante(g, einheit) * 1.5));

/** Malt eine Generation Bild für Bild vor, damit der erste Flug nicht ruckelt. Rückgabe bricht ab. */
export function maleVor(pop: Genom[], einheit: number) {
  let i = 0;
  const male = () => {
    jagdBild(pop[i++], einheit);
    if (i < pop.length) timer = window.setTimeout(male, 0);
  };
  let timer = window.setTimeout(male, 0);
  return () => window.clearTimeout(timer);
}

/** Falter samt Kontaktschatten auf die Rinde setzen. */
export function setzeFalter(
  ctx: CanvasRenderingContext2D, g: Genom, einheit: number,
  x: number, y: number, winkel: number, alpha = 1, quetsch = 1,
) {
  const kante = falterKante(g, einheit);
  const bild = jagdBild(g, einheit);
  const male = (b: HTMLCanvasElement, versatz: number, deckung: number) => {
    ctx.save();
    ctx.globalAlpha = alpha * deckung;
    ctx.translate(x + versatz, y + versatz);
    ctx.rotate(winkel);
    ctx.scale(quetsch, 1);
    ctx.drawImage(b, -kante / 2, -kante / 2, kante, kante);
    ctx.restore();
  };
  // ganz schwach, sonst verrät der Schatten einen getarnten Falter
  male(schattenBild(bild), 2, 0.22);
  male(bild, 0, 1);
}
