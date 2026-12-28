/**
 * Der Wilson-Zyklus als Film: neun Einstellungen mit Zeitraffer, Kamerafahrt und Untertitel. Reine Daten, mit Tests.
 */
import * as THREE from "three";
import type { Einstellung } from "@/lib/blockbild/buehne";
import { KOLLISION, bogenAbstand, kanteB } from "@/lib/wilson/modell";
import { TIEF, raumX } from "./masse";

interface Blick { /** Ort im Querschnitt, km */ x: (t: number) => number; /** Höhe des Ziels im Raum */ y: number; sicht: number; winkel: number; neigung: number }
export interface Aufnahme { dauer: number; von: number; bis: number; a: Blick; b: Blick; text: string }

const mitte = () => 0, bogen = (t: number) => kanteB(Math.min(t, KOLLISION)) + bogenAbstand() * .55;
const b = (x: Blick["x"], y: number, sicht: number, winkel: number, neigung: number): Blick => ({ x, y, sicht, winkel, neigung });

export const FILM: Aufnahme[] = [
  { dauer: 9, von: 0, bis: 25, a: b(mitte, -2.0, 11.4, -.42, .42), b: b(mitte, -2.5, 8.2, -.16, .24), text: "Ein Superkontinent deckt den Mantel zu wie eine Decke. Darunter staut sich Wärme, heißes Gestein steigt auf." },
  { dauer: 10, von: 25, bis: 55, a: b(mitte, -1.0, 5.6, -.30, .34), b: b(mitte, -.7, 4.4, .22, .52), text: "Die Kruste wölbt sich, dehnt sich und reißt. Zwischen zwei Schultern bricht ein Graben ein." },
  { dauer: 9, von: 55, bis: 88, a: b(mitte, -.7, 4.4, .22, .52), b: b(mitte, -1.0, 6.4, -.12, .40), text: "Meerwasser läuft in den Graben. Am Rücken steigt Magma auf und erstarrt zu neuem Meeresboden." },
  { dauer: 12, von: 88, bis: 246, a: b(mitte, -1.4, 8.6, -.12, .62), b: b(mitte, -2.0, 11.2, -.30, .50), text: "Der Ozean wird breiter, etwa 3 cm im Jahr. Die Magnetstreifen wachsen auf beiden Seiten gleich." },
  { dauer: 11, von: 250, bis: 296, a: b(bogen, -2.4, 7.4, -.34, .20), b: b(bogen, -2.6, 6.2, -.20, .16), text: "Alter Meeresboden ist kalt und schwer. An der Tiefseerinne taucht er in den Mantel ab." },
  { dauer: 9, von: 296, bis: 332, a: b(bogen, -.5, 4.6, -.50, .30), b: b(bogen, -.2, 3.9, -.74, .40), text: "In rund 110 km Tiefe gibt die Platte Wasser ab. Der Mantel darüber schmilzt, ein Vulkanbogen entsteht." },
  { dauer: 9, von: 332, bis: 399, a: b(mitte, -2.0, 11.0, -.40, .46), b: b(mitte, -1.7, 8.8, -.22, .36), text: "Der Rücken ist verschluckt, neuer Boden entsteht nicht mehr. Der Ozean schrumpft." },
  { dauer: 11, von: 400, bis: 452, a: b(() => 100, -.6, 6.8, -.10, .28), b: b(() => 100, .0, 5.6, -.42, .30), text: "Die Kontinente stoßen zusammen. Die Kruste faltet sich auf, darunter reißt die Platte ab." },
  { dauer: 11, von: 452, bis: 556, a: b(() => 100, .0, 5.6, -.42, .30), b: b(mitte, -2.0, 11.4, -.42, .42), text: "Regen, Eis und Flüsse tragen das Gebirge ab. Ein Superkontinent bleibt übrig und der Zyklus beginnt von vorn." },
];
export const FILM_DAUER = FILM.reduce((s, a) => s + a.dauer, 0);

const weich = (x: number) => x * x * (3 - 2 * x);
/** Filmzeit in Sekunden → Zeit im Modell, Kamera und Untertitel */
export function filmBei(sekunde: number): { nr: number; t: number; text: string; blick: Einstellung } {
  let s = ((sekunde % FILM_DAUER) + FILM_DAUER) % FILM_DAUER, nr = 0; while (nr < FILM.length - 1 && s >= FILM[nr].dauer) s -= FILM[nr++].dauer;
  const f = FILM[nr], q = Math.min(1, s / f.dauer), k = weich(q), t = f.von + (f.bis - f.von) * q, m = (u: number, v: number) => u + (v - u) * k;
  return { nr, t, text: f.text, blick: { ziel: new THREE.Vector3(raumX(m(f.a.x(t), f.b.x(t))), m(f.a.y, f.b.y), -TIEF * .22), sicht: m(f.a.sicht, f.b.sicht), winkel: m(f.a.winkel, f.b.winkel), neigung: m(f.a.neigung, f.b.neigung) } };
}
