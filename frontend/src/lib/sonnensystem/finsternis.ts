/**
 * Finsternisse: Wessen Schatten trifft wen?
 *
 * Zwei Nutzer, eine Geometrie:
 *  - der Kalender sucht die echten Finsternisse (Orte aus himmel.ts),
 *  - die »Finsternis-Regie« stellt Mond und Mondbahn von Hand ein.
 * Beide fragen `sonnenfinsternis` und `mondfinsternis`; die rechnen nur mit den
 * Orten von Sonne und Mond (km, vom Erdmittelpunkt aus) und echten Radien.
 */
import type { Vec3 } from "./bahnen";
import { KM_JE_AE } from "./daten";
import {
  ERDRADIUS, MONDRADIUS, SONNENRADIUS, HORIZONT, alsVektor, blick, kurz, mond, naechstePhase, ortsVektor, sonne, zumAequator, type Ort,
} from "./himmel";

const GRAD = Math.PI / 180;
const laenge = (v: Vec3) => Math.hypot(...v);
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mal = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const winkelZwischen = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, mal(a, b) / laenge(a) / laenge(b)))) / GRAD;

export type SonnenArt = "keine" | "partiell" | "ringfoermig" | "total";
export type MondArt = "keine" | "halbschatten" | "partiell" | "total";

export interface Sonnenfinsternis {
  art: SonnenArt;
  /** Abstand der Schattenachse vom Erdmittelpunkt, in Erdradien */
  gamma: number;
  /** Radius des Kernschattens am Boden, km; negativ: die Spitze endet vorher (Ring) */
  kern: number;
  /** Radius des Halbschattens, km */
  halb: number;
}

/** Trifft der Mondschatten die Erde? */
export function sonnenfinsternis(m: Vec3, s: Vec3): Sonnenfinsternis {
  const weg = minus(m, s), D = laenge(weg);
  const d: Vec3 = [weg[0] / D, weg[1] / D, weg[2] / D];
  const laengs = -mal(m, d);            // vom Mond bis neben den Erdmittelpunkt
  const quer = Math.hypot(...minus(m, [d[0] * -laengs, d[1] * -laengs, d[2] * -laengs]));
  const boden = laengs - Math.sqrt(Math.max(0, ERDRADIUS ** 2 - quer ** 2));
  const fKern = Math.asin((SONNENRADIUS - MONDRADIUS) / D), fHalb = Math.asin((SONNENRADIUS + MONDRADIUS) / D);
  const kern = MONDRADIUS / Math.cos(fKern) - boden * Math.tan(fKern);
  const halb = MONDRADIUS / Math.cos(fHalb) + laengs * Math.tan(fHalb);
  const gamma = quer / ERDRADIUS;
  const art: SonnenArt = laengs < 0 || gamma * ERDRADIUS > 0.9972 * ERDRADIUS + halb ? "keine"
    : gamma > 0.9972 ? "partiell" : kern > 0 ? "total" : "ringfoermig";
  return { art, gamma, kern, halb };
}

export interface Mondfinsternis {
  art: MondArt;
  /** Wie weit der Mond in den Kernschatten taucht, in Monddurchmessern (≥ 1: ganz) */
  groesse: number;
  /** alles in Grad am Himmel: Abstand Mondmitte–Schattenmitte, Radien von Kern-, Halbschatten und Mond */
  abstand: number; kern: number; halb: number; mondR: number;
}

/** Läuft der Mond durch den Erdschatten? */
export function mondfinsternis(m: Vec3, s: Vec3): Mondfinsternis {
  const abstand = winkelZwischen(m, [-s[0], -s[1], -s[2]]);
  // Die Lufthülle macht den Erdschatten rund ein Prozent größer.
  const erde = 1.01 * Math.asin(ERDRADIUS / laenge(m)) / GRAD + Math.asin(ERDRADIUS / laenge(s)) / GRAD;
  const sonneR = Math.asin(SONNENRADIUS / laenge(s)) / GRAD, mondR = Math.asin(MONDRADIUS / laenge(m)) / GRAD;
  const kern = erde - sonneR, halb = erde + sonneR;
  const groesse = (kern + mondR - abstand) / (2 * mondR);
  const art: MondArt = groesse >= 1 ? "total" : groesse > 0 ? "partiell" : halb + mondR > abstand ? "halbschatten" : "keine";
  return { art, groesse, abstand, kern, halb, mondR };
}

/** Anteil der Sonnenfläche, den der Mond verdeckt (0 … 1); Radien und Abstand in derselben Einheit. */
export function bedeckung(abstand: number, sonneR: number, mondR: number): number {
  if (abstand >= sonneR + mondR) return 0;
  if (abstand <= Math.abs(sonneR - mondR)) return mondR >= sonneR ? 1 : (mondR / sonneR) ** 2;
  const a = (abstand ** 2 + sonneR ** 2 - mondR ** 2) / (2 * abstand * sonneR);
  const b = (abstand ** 2 + mondR ** 2 - sonneR ** 2) / (2 * abstand * mondR);
  const linse = sonneR ** 2 * Math.acos(a) + mondR ** 2 * Math.acos(b)
    - 0.5 * Math.sqrt((-abstand + sonneR + mondR) * (abstand + sonneR - mondR) * (abstand - sonneR + mondR) * (abstand + sonneR + mondR));
  return linse / (Math.PI * sonneR ** 2);
}

// ── Kalender: die echten Finsternisse ──

export interface Finsternis {
  was: "sonne" | "mond";
  art: Exclude<SonnenArt | MondArt, "keine">;
  /** Höhepunkt als julianischer Tag (UT) */
  jd: number;
}

/** Kleinster Wert von f in jd ± weite (goldener Schnitt). */
function kleinstes(f: (jd: number) => number, mitte: number, weite: number): number {
  let a = mitte - weite, b = mitte + weite;
  const g = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i < 40; i++) {
    const c = b - g * (b - a), d = a + g * (b - a);
    if (f(c) < f(d)) b = d; else a = c;
  }
  return (a + b) / 2;
}

const lage = (jd: number): [Vec3, Vec3] => [alsVektor(mond(jd)), alsVektor(sonne(jd))];

/** Alle Finsternisse zwischen zwei Zeitpunkten, der Reihe nach. */
export function finsternisse(von: number, bis: number): Finsternis[] {
  const alle: Finsternis[] = [];
  for (let t = naechstePhase(von, 0); t < bis; t = naechstePhase(t + 1, 0)) {
    if (Math.abs(mond(t).breite) > 2) continue;
    const jd = kleinstes(x => sonnenfinsternis(...lage(x)).gamma, t, 0.2);
    const { art } = sonnenfinsternis(...lage(jd));
    if (art !== "keine") alle.push({ was: "sonne", art, jd });
  }
  for (let t = naechstePhase(von, 180); t < bis; t = naechstePhase(t + 1, 180)) {
    if (Math.abs(mond(t).breite) > 2) continue;
    const jd = kleinstes(x => mondfinsternis(...lage(x)).abstand, t, 0.2);
    const { art } = mondfinsternis(...lage(jd));
    if (art !== "keine") alle.push({ was: "mond", art, jd });
  }
  return alle.sort((a, b) => a.jd - b.jd);
}

export interface Ortsblick {
  jd: number;
  /** Sonne: verdeckter Anteil der Fläche. Mond: Tiefe im Kernschatten (wie `groesse`, höchstens 1). */
  anteil: number;
  /** Höhe von Sonne bzw. Mond über dem Horizont */
  hoehe: number;
  azimut: number;
}

/** Was von einer Finsternis an einem Ort zu sehen ist: der beste Augenblick, oder null. */
export function amOrt(f: Finsternis, ort: Ort): Ortsblick | null {
  let best: Ortsblick | null = null;
  for (let i = -120; i <= 120; i++) {
    const jd = f.jd + (i * 2) / 1440;
    const ziel = f.was === "sonne" ? sonne(jd) : mond(jd);
    const b = blick(ziel, ort, jd);
    if (b.hoehe < HORIZONT) continue;
    let anteil: number;
    if (f.was === "sonne") {
      const o = ortsVektor(ort, jd);
      const s = minus(zumAequator(alsVektor(ziel), jd), o), m = minus(zumAequator(alsVektor(mond(jd)), jd), o);
      anteil = bedeckung(winkelZwischen(s, m), Math.asin(SONNENRADIUS / laenge(s)) / GRAD, Math.asin(MONDRADIUS / laenge(m)) / GRAD);
    } else {
      anteil = Math.min(1, mondfinsternis(...lage(jd)).groesse);
    }
    if (anteil > 0 && (!best || anteil > best.anteil)) best = { jd, anteil, ...b };
  }
  return best;
}

// ── Die Regie: selbst eine Finsternis stellen ──

export const MOND_NAH = 356_500;
export const MOND_FERN = 406_700;
/** So stark ist der Abstand Erde–Mond auf der Bühne gestaucht (die Kugeln stimmen). */
export const STAUCHUNG = 5;

export interface Regie {
  /** Wo der Mond auf der Bühne steht: 0° vor der Sonne (Neumond), 180° dahinter (Vollmond) */
  mond: number;
  /** Richtung des aufsteigenden Knotens gegen die Sonne; läuft in einem Jahr einmal herum */
  knoten: number;
  /** Neigung der Mondbahn gegen die Erdbahn, Grad */
  neigung: number;
  /** 0 = erdnah, 1 = erdfern */
  fern: number;
}
export const REGIE_START: Regie = { mond: 60, knoten: 90, neigung: 5.1, fern: 0.3 };

/**
 * Bühnenwinkel → echter Winkel. Die Bühne staucht den Mondabstand fünffach, die
 * Schattenbreite aber nicht. Damit der Schatten auf der Bühne genau dann trifft,
 * wenn er auch in der Rechnung trifft, zählt der Winkel dicht an Neu- und
 * Vollmond nur ein Fünftel — nebenbei wird das Einstellen dort feiner.
 */
export const echterWinkel = (b: number) => b - (((1 - 1 / STAUCHUNG) / 2) / GRAD) * Math.sin(2 * b * GRAD);

export interface RegieBild {
  /** km vom Erdmittelpunkt; die Sonne steht auf der x-Achse */
  m: Vec3; s: Vec3;
  /** Höhe des Mondes über der Erdbahnebene, in Erdradien */
  hoehe: number;
  sonne: Sonnenfinsternis;
  mond: Mondfinsternis;
}

export function regieBild(r: Regie): RegieBild {
  const km = MOND_NAH + r.fern * (MOND_FERN - MOND_NAH);
  const z = km * Math.sin(r.neigung * GRAD) * Math.sin((r.mond - r.knoten) * GRAD);
  const flach = Math.sqrt(km * km - z * z), w = echterWinkel(r.mond) * GRAD;
  const m: Vec3 = [flach * Math.cos(w), flach * Math.sin(w), z], s: Vec3 = [KM_JE_AE, 0, 0];
  return { m, s, hoehe: z / ERDRADIUS, sonne: sonnenfinsternis(m, s), mond: mondfinsternis(m, s) };
}

/** Steht der Mond (auf der Bühne) vor der Erde? */
export const beiNeumond = (r: Regie) => Math.abs(kurz(r.mond)) <= 6;

/** Gäbe es mit dieser Bahnneigung in jedem Monat eine Sonnenfinsternis, egal wie die Bahn liegt? */
export const jedenMonat = (neigung: number) =>
  regieBild({ mond: 0, knoten: 90, neigung, fern: 0.5 }).sonne.art !== "keine";

/** Alle Neu- und Vollmonde eines Zeitraums mit ihrem Abstand von der Erdbahnebene, für das »Jahr im Überblick«. */
export interface Termin { jd: number; was: "neu" | "voll"; breite: number; finsternis: Finsternis | null }
export function termine(von: number, bis: number): Termin[] {
  const f = finsternisse(von, bis), alle: Termin[] = [];
  for (const [was, ziel] of [["neu", 0], ["voll", 180]] as const)
    for (let t = naechstePhase(von, ziel); t < bis; t = naechstePhase(t + 1, ziel))
      alle.push({
        jd: t, was, breite: mond(t).breite,
        finsternis: f.find(x => (x.was === "sonne") === (was === "neu") && Math.abs(x.jd - t) < 1) ?? null,
      });
  return alle.sort((a, b) => a.jd - b.jd);
}

