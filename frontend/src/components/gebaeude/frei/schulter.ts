/**
 * Kamera und Laufgefühl der freien Welt — derselbe Code für den TaskCrawler (FreiWelt.tsx) und das Bestiarium (drei/szene.ts, lauf.ts):
 *
 *   über die Schulter: Die Kamera steht hinter der Figur, etwas erhöht; W/S laufen in Blickrichtung, A/D drehen.
 *     Ziehen mit der Maus dreht und neigt, das Mausrad zoomt. Läuft die Figur einen Weg entlang, schwenkt die Kamera sacht hinter sie.
 *     Wände halten die Kamera auf (sie rückt sofort heran und federt langsam zurück), unter einer Decke schaut sie flacher.
 *   Draufsicht: schräg von Süden, weit oben, nach Norden ausgerichtet.
 *
 * Alle Maße in Metern; `m` sagt, wie viele Meter eine Welteinheit hat (TaskCrawler 1, Bestiarium 1,4 = ein Feld).
 */
import * as THREE from "three";

export { DREHEN, GEHEN, RENNEN, RUECKWAERTS } from "./tempo";
/** Blickwinkel der Kamera (Grad) */
export const SICHTFELD = 55;

/** Wie die Kamera der Figur folgt */
export interface Schulter {
  /** Blickrichtung (Bogenmaß): vorn ist (sin, cos) */
  blick: number;
  /** wie steil von oben (Bogenmaß) */
  neigung: number;
  /** Abstand zur Figur (m) */
  abstand: number;
  /** vor eine Wand gerückt: Anteil des Abstands (rückt sofort heran, federt langsam zurück) */
  kamAnteil: number;
}
export const neueSchulter = (): Schulter => ({ blick: 0, neigung: 0.34, abstand: 6.5, kamAnteil: 1 });

/** Zeiger gezogen (Bildschirmpixel): dreht und neigt die Kamera */
export function zieheSchulter(s: Schulter, dx: number, dy: number) {
  s.blick -= dx * 0.006;
  s.neigung = Math.max(0.05, Math.min(1.25, s.neigung + dy * 0.004));
}

/** Mausrad: näher heran oder weiter weg */
export function zoomeSchulter(s: Schulter, deltaY: number) {
  s.abstand = Math.max(3, Math.min(12, s.abstand * (deltaY > 0 ? 1.1 : 0.9)));
}

/** Läuft die Figur einen Weg entlang (Richtung vx, vz), schwenkt die Kamera sacht hinter sie */
export function schwenkeHinter(s: Schulter, vx: number, vz: number, dt: number) {
  let diff = Math.atan2(vx, vz) - s.blick;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  s.blick += diff * Math.min(1, dt * 1.6);
}

/** Was die Welt der Kamera sagt (Maße in m, Orte in Welteinheiten) */
export interface SchulterWelt {
  /** Meter je Welteinheit */
  m: number;
  /** bis zu dieser Höhe (m) versperren Wände der Kamera die Sicht (0 = gar nicht) */
  wandHoehe: number;
  /** Deckenhöhe hier (m); 0 = offener Himmel */
  decke: number;
  /** Abstand der Kamera zu Wandfeldern (m) */
  kameraRand: number;
  /** Höhe über dem Boden, auf die die Kamera zielt (m); sonst 2,1 (über dem Kopf der Figur des TaskCrawlers) */
  kopf?: number;
  /** wie weit (0…1) die Strecke von a nach b frei ist, mit Abstand `rand` zu Wänden (Welteinheiten) */
  frei?: (ax: number, az: number, bx: number, bz: number, rand: number) => number;
  /** schiebt einen Punkt mit Radius r aus den Wänden heraus (Welteinheiten) */
  schiebe?: (x: number, z: number, r: number) => [number, number];
}

const punkt = new THREE.Vector3(), kopf = new THREE.Vector3();

/**
 * Kamera über der Schulter der Figur bei (x, z) auf Bodenhöhe y (Welteinheiten). `auge` ist der nachgezogene Ort der Kamera
 * (bleibt von Bild zu Bild erhalten).
 */
export function stelleSchulter(kamera: THREE.Camera, s: Schulter, auge: THREE.Vector3, x: number, z: number, y: number, dt: number, w: SchulterWelt) {
  const m = w.m;
  kopf.set(x, (w.kopf ?? 2.1) / m + y, z);
  const abstand = s.abstand / m;
  let flach = Math.cos(s.neigung) * abstand, steil = Math.sin(s.neigung) * abstand;
  const decke = w.decke / m, luft = 0.35 / m;
  // unter einer Decke flacher schauen statt höher steigen (gleicher Abstand);
  // wie weit die Decke die Kamera herunterdrückt (0…1): dann auch tiefer zielen, sonst füllt die Decke das halbe Bild
  let gedrueckt = 0;
  if (decke && kopf.y + steil > decke - luft) {
    gedrueckt = Math.min(1, (kopf.y + steil - (decke - luft)) / (3 / m));
    steil = Math.max(0.3 / m, decke - luft - kopf.y);
    flach = Math.sqrt(Math.max(0, abstand * abstand - steil * steil));
  }
  let anteil = 1;
  const unterWand = w.wandHoehe > 0 && !!w.frei && kopf.y + steil < (w.wandHoehe + 0.4) / m;
  if (unterWand) {
    anteil = w.frei!(x, z, x - Math.sin(s.blick) * flach, z - Math.cos(s.blick) * flach, w.kameraRand / m);
    anteil = Math.max(0, anteil - 0.05);
  }
  // vor eine Wand sofort heranrücken, danach sacht zurückfedern
  // (nicht ruckartig: schnell, aber stetig, damit die Kamera beim Streifen an der Wand nicht hin- und herspringt)
  s.kamAnteil = anteil < s.kamAnteil ? s.kamAnteil + (anteil - s.kamAnteil) * Math.min(1, dt * 14) : s.kamAnteil + (anteil - s.kamAnteil) * Math.min(1, dt * 2.5);
  const a = Math.max(0.12, s.kamAnteil);
  // nah herangerückt: etwas höher, damit die Figur nicht das ganze Bild füllt
  punkt.set(x - Math.sin(s.blick) * flach * a, kopf.y + steil * a + (1 - a) * (decke ? 0 : 0.9 / m), z - Math.cos(s.blick) * flach * a);
  // unter einer geschlossenen Decke bleiben
  if (decke) punkt.y = Math.min(punkt.y, decke - luft);
  auge.lerp(punkt, Math.min(1, dt * 14));
  if (unterWand) {
    // das Nachziehen darf nicht durch eine Ecke führen: verdeckt etwas den Blick zum Kopf, springt die Kamera auf ihren Platz
    if (w.frei!(x, z, auge.x, auge.z, 0.12 / m) < 1) auge.lerp(punkt, 0.45);
    if (w.schiebe) [auge.x, auge.z] = w.schiebe(auge.x, auge.z, Math.max(0.25, w.kameraRand - 0.05) / m);
  }
  kamera.position.copy(auge);
  kamera.lookAt(kopf.x, kopf.y - (1.1 / m) * gedrueckt, kopf.z);
}

/**
 * Draufsicht: schräg von Süden, weit oben, nach Norden ausgerichtet (der Abstand der Schulterkamera bestimmt die Höhe).
 * hoehe: Höhe als Vielfaches dieses Abstands; hang: wie weit die Kamera südlich steht, als Anteil ihrer Höhe (größer = flacher);
 * boden: Höhe des Bodens unter dem Blickpunkt (Welteinheiten), wenn das Gelände nicht flach ist
 */
export function stelleDraufsicht(kamera: THREE.Camera, s: Schulter, auge: THREE.Vector3, x: number, z: number, dt: number, m: number, hoehe = 3.3, hang = 0.62, boden = 0) {
  const weit = (s.abstand * hoehe) / m;
  punkt.set(x, boden + weit, z + weit * hang);
  auge.lerp(punkt, Math.min(1, dt * 10));
  kamera.position.copy(auge);
  kamera.lookAt(auge.x, boden + 0.6 / m, auge.z - weit * hang);
}
