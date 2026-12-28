/**
 * Sonne und Mond, wie man sie von der Erde aus sieht: Phase, Höhe über dem
 * Horizont, Aufgang und Untergang.
 *
 * `bahnen.ts` rechnet für die 3D-Ansichten im All (Ekliptik J2000, Mond auf
 * etwa ein halbes Grad). Hier braucht es mehr: eine Finsternis entscheidet sich
 * an Zehntelgraden, ein Mondaufgang an Minuten. Deshalb die größeren Glieder
 * der Reihen aus Meeus, »Astronomical Algorithms« (Kap. 25 und 47), bezogen auf
 * den Frühlingspunkt des Datums. Genauigkeit: Sonne 0,01°, Mond 0,01 bis 0,02°.
 *
 * Alle Zeiten sind julianische Tage in Weltzeit (UT).
 */
import { J2000, type Vec3 } from "./bahnen";
import { KM_JE_AE } from "./daten";

const GRAD = Math.PI / 180;
const sin = (g: number) => Math.sin(g * GRAD);
const cos = (g: number) => Math.cos(g * GRAD);
/** Winkel auf 0 … 360 */
export const rund = (g: number) => ((g % 360) + 360) % 360;
/** Winkel auf −180 … 180 */
export const kurz = (g: number) => rund(g + 180) - 180;

export const ERDRADIUS = 6_378.14;
export const MONDRADIUS = 1_737.4;
export const SONNENRADIUS = 695_700;

/** Die Uhr der Himmelsmechanik geht der Weltzeit gut eine Minute voraus. */
const DELTA_T = 69 / 86_400;
const jahrhunderte = (jd: number) => (jd + DELTA_T - J2000) / 36_525;

/** Ort am Himmel, vom Erdmittelpunkt aus: ekliptikale Länge und Breite in Grad, Abstand in km. */
export interface Himmelsort { laenge: number; breite: number; km: number }

/** Schiefe der Ekliptik in Grad: so weit ist die Erdachse geneigt. */
export const schiefe = (jd: number) => 23.439291 - 0.0130042 * jahrhunderte(jd);

export function sonne(jd: number): Himmelsort {
  const T = jahrhunderte(jd);
  const L0 = 280.46646 + 36_000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35_999.05029 * T - 0.0001537 * T * T;
  const e = 0.016708634 - 0.000042037 * T;
  const C = (1.914602 - 0.004817 * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  const ae = (1.000001018 * (1 - e * e)) / (1 + e * cos(M + C));
  // −0,00569°: das Licht ist acht Minuten unterwegs, wir sehen die Sonne ein Stück zurück.
  return { laenge: rund(L0 + C - 0.00569), breite: 0, km: ae * KM_JE_AE };
}

/** Glieder der Mondreihe: Vielfache von D, M, M', F; dann Länge (10⁻⁶ Grad) und Abstand (m). */
const MOND_LAENGE: [number, number, number, number, number, number][] = [
  [0, 0, 1, 0, 6_288_774, -20_905_355], [2, 0, -1, 0, 1_274_027, -3_699_111], [2, 0, 0, 0, 658_314, -2_955_968],
  [0, 0, 2, 0, 213_618, -569_925], [0, 1, 0, 0, -185_116, 48_888], [0, 0, 0, 2, -114_332, -3_149],
  [2, 0, -2, 0, 58_793, 246_158], [2, -1, -1, 0, 57_066, -152_138], [2, 0, 1, 0, 53_322, -170_733],
  [2, -1, 0, 0, 45_758, -204_586], [0, 1, -1, 0, -40_923, -129_620], [1, 0, 0, 0, -34_720, 108_743],
  [0, 1, 1, 0, -30_383, 104_755], [2, 0, 0, -2, 15_327, 10_321], [0, 0, 1, 2, -12_528, 0],
  [0, 0, 1, -2, 10_980, 79_661], [4, 0, -1, 0, 10_675, -34_782], [0, 0, 3, 0, 10_034, -23_210],
  [4, 0, -2, 0, 8_548, -21_636], [2, 1, -1, 0, -7_888, 24_208], [2, 1, 0, 0, -6_766, 30_824],
  [1, 0, -1, 0, -5_163, -8_379], [1, 1, 0, 0, 4_987, -16_675], [2, -1, 1, 0, 4_036, -12_831],
  [2, 0, 2, 0, 3_994, -10_445], [4, 0, 0, 0, 3_861, -11_650], [2, 0, -3, 0, 3_665, 14_403],
];
const MOND_BREITE: [number, number, number, number, number][] = [
  [0, 0, 0, 1, 5_128_122], [0, 0, 1, 1, 280_602], [0, 0, 1, -1, 277_693], [2, 0, 0, -1, 173_237],
  [2, 0, -1, 1, 55_413], [2, 0, -1, -1, 46_271], [2, 0, 0, 1, 32_573], [0, 0, 2, 1, 17_198],
  [2, 0, 1, -1, 9_266], [0, 0, 2, -1, 8_822], [2, -1, 0, -1, 8_216], [2, 0, -2, -1, 4_324],
  [2, 0, 1, 1, 4_200], [2, 1, 0, -1, -3_359], [2, -1, -1, 1, 2_463], [2, -1, 0, 1, 2_211], [2, -1, -1, -1, 2_065],
];

export function mond(jd: number): Himmelsort {
  const T = jahrhunderte(jd);
  const L = 218.3164477 + 481_267.88123421 * T - 0.0015786 * T * T;
  const D = 297.8501921 + 445_267.1114034 * T - 0.0018819 * T * T;
  const M = 357.5291092 + 35_999.0502909 * T - 0.0001536 * T * T;
  const Ms = 134.9633964 + 477_198.8675055 * T + 0.0087414 * T * T;
  const F = 93.272095 + 483_202.0175233 * T - 0.0036539 * T * T;
  // Die Erdbahn wird langsam runder: Glieder mit der Sonne schrumpfen mit.
  const E = 1 - 0.002516 * T;
  let laenge = 0, breite = 0, abstand = 0;
  for (const [d, m, ms, f, l, r] of MOND_LAENGE) {
    const w = d * D + m * M + ms * Ms + f * F, faktor = m ? E : 1;
    laenge += l * faktor * sin(w);
    abstand += r * faktor * cos(w);
  }
  for (const [d, m, ms, f, b] of MOND_BREITE) breite += b * (m ? E : 1) * sin(d * D + m * M + ms * Ms + f * F);
  return { laenge: rund(L + laenge / 1e6), breite: breite / 1e6, km: 385_000.56 + abstand / 1000 };
}

/** Ekliptikaler Ort → rechtwinklig, km (x zum Frühlingspunkt, z zum Pol der Ekliptik). */
export const alsVektor = (o: Himmelsort): Vec3 =>
  [o.km * cos(o.breite) * cos(o.laenge), o.km * cos(o.breite) * sin(o.laenge), o.km * sin(o.breite)];

// ── Mondphase ──

/** Winkel Sonne–Erde–Mond entlang der Ekliptik: 0° Neumond, 90° erstes Viertel, 180° Vollmond, 270° letztes Viertel. */
export const phasenwinkel = (jd: number) => rund(mond(jd).laenge - sonne(jd).laenge);

/** Beleuchteter Anteil der Mondscheibe, 0 … 1. */
export const beleuchtet = (winkel: number) => (1 - cos(winkel)) / 2;

export const PHASEN = [
  { id: "neu", name: "Neumond", winkel: 0 },
  { id: "sichel-zu", name: "zunehmende Sichel", winkel: 45 },
  { id: "viertel-1", name: "zunehmender Halbmond", winkel: 90 },
  { id: "drei-zu", name: "zunehmender Dreiviertelmond", winkel: 135 },
  { id: "voll", name: "Vollmond", winkel: 180 },
  { id: "drei-ab", name: "abnehmender Dreiviertelmond", winkel: 225 },
  { id: "viertel-3", name: "abnehmender Halbmond", winkel: 270 },
  { id: "sichel-ab", name: "abnehmende Sichel", winkel: 315 },
] as const;
export type PhasenId = (typeof PHASEN)[number]["id"];

/**
 * Welchen Namen man der Phase gibt. Neu-, Halb- und Vollmond sind genau
 * genommen Augenblicke; im Alltag heißt der Mond etwa einen Tag davor und
 * danach so (12° je Tag).
 */
export function phase(winkel: number): (typeof PHASEN)[number] {
  const w = rund(winkel);
  for (const i of [0, 2, 4, 6]) if (Math.abs(kurz(w - PHASEN[i].winkel)) <= 9) return PHASEN[i];
  return PHASEN[1 + 2 * Math.floor(w / 90)];
}

/** Mittlere Dauer von Neumond zu Neumond, in Tagen. */
export const MONAT_SYNODISCH = 29.530589;
/** Ein Umlauf des Mondes gegen die Sterne, in Tagen. */
export const MONAT_SIDERISCH = 27.321662;

/** Der nächste Zeitpunkt nach jd, an dem der Phasenwinkel `ziel` erreicht ist. */
export function naechstePhase(jd: number, ziel: number): number {
  let t = jd + (rund(ziel - phasenwinkel(jd)) / 360) * MONAT_SYNODISCH;
  for (let i = 0; i < 12; i++) {
    const fehler = kurz(ziel - phasenwinkel(t));
    t += (fehler / 360) * MONAT_SYNODISCH;
    if (Math.abs(fehler) < 1e-6) break;
  }
  return t <= jd ? naechstePhase(jd + 1, ziel) : t;
}

/** Der Zeitpunkt, der jd am nächsten liegt und den Phasenwinkel `ziel` hat — zum Ziehen des Mondes. */
export function zumWinkel(jd: number, ziel: number): number {
  let t = jd;
  for (let i = 0; i < 6; i++) t += (kurz(ziel - phasenwinkel(t)) / 360) * MONAT_SYNODISCH;
  return t;
}

// ── Über dem Horizont ──

export interface Ort { id: string; name: string; breite: number; laenge: number }

/** Sternzeit in Greenwich, Grad: so weit ist der Nullmeridian vom Frühlingspunkt weggedreht. */
export const sternzeit = (jd: number) => rund(280.46061837 + 360.98564736629 * (jd - J2000));

/** Ekliptik → Äquator: um die Schiefe um die x-Achse kippen. */
export function zumAequator([x, y, z]: Vec3, jd: number): Vec3 {
  const e = schiefe(jd);
  return [x, y * cos(e) - z * sin(e), y * sin(e) + z * cos(e)];
}

/** Wo ein Ort auf der Erde gerade ist: km vom Erdmittelpunkt, äquatorial. */
export function ortsVektor(ort: Ort, jd: number): Vec3 {
  const st = sternzeit(jd) + ort.laenge;
  // Die Abplattung der Erde: am Pol fehlen 21 km. Für Finsternisse zählt das.
  const u = Math.atan(0.99664719 * Math.tan(ort.breite * GRAD));
  return [ERDRADIUS * Math.cos(u) * cos(st), ERDRADIUS * Math.cos(u) * sin(st), ERDRADIUS * 0.99664719 * Math.sin(u)];
}

export interface Blickrichtung {
  /** Höhe über dem Horizont, Grad (negativ: untergegangen) */
  hoehe: number;
  /** Himmelsrichtung: 0 Nord, 90 Ost, 180 Süd, 270 West */
  azimut: number;
}

/** Richtung zu einem Himmelskörper, vom Ort aus gesehen (mit Parallaxe, ohne Lichtbrechung). */
export function blick(ziel: Himmelsort, ort: Ort, jd: number): Blickrichtung {
  const p = zumAequator(alsVektor(ziel), jd), o = ortsVektor(ort, jd);
  const v: Vec3 = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
  const st = sternzeit(jd) + ort.laenge;
  const sued = sin(ort.breite) * (cos(st) * v[0] + sin(st) * v[1]) - cos(ort.breite) * v[2];
  const ost = -sin(st) * v[0] + cos(st) * v[1];
  const hoch = cos(ort.breite) * (cos(st) * v[0] + sin(st) * v[1]) + sin(ort.breite) * v[2];
  return { hoehe: Math.atan2(hoch, Math.hypot(sued, ost)) / GRAD, azimut: rund(Math.atan2(ost, -sued) / GRAD) };
}

export const HIMMELSRICHTUNGEN = ["Norden", "Nordosten", "Osten", "Südosten", "Süden", "Südwesten", "Westen", "Nordwesten"] as const;
export const himmelsrichtung = (azimut: number) => HIMMELSRICHTUNGEN[Math.round(rund(azimut) / 45) % 8];

/** Der obere Rand berührt den Horizont: 0,27° Radius plus 0,57° Lichtbrechung. */
export const HORIZONT = -0.833;

export interface Tageslauf {
  /** julianischer Tag, null: heute nicht */
  auf: number | null;
  unter: number | null;
  /** höchster Stand */
  oben: { jd: number; hoehe: number; azimut: number };
  /** den ganzen Tag über bzw. unter dem Horizont */
  immer: "oben" | "unten" | null;
}

/** Auf- und Untergang in den 24 Stunden ab `beginn` (Mitternacht Ortszeit als jd). */
export function tageslauf(was: (jd: number) => Himmelsort, ort: Ort, beginn: number): Tageslauf {
  const SCHRITTE = 144;
  const hoehe = (jd: number) => blick(was(jd), ort, jd).hoehe - HORIZONT;
  let auf: number | null = null, unter: number | null = null, spitze = beginn, max = -Infinity;
  let vor = hoehe(beginn);
  if (vor > max) max = vor;
  for (let i = 1; i <= SCHRITTE; i++) {
    const t = beginn + i / SCHRITTE, h = hoehe(t);
    if (h > max) { max = h; spitze = t; }
    if ((vor < 0) !== (h < 0)) {
      const treffer = t - (h / (h - vor)) / SCHRITTE;
      if (h >= 0) auf ??= treffer; else unter ??= treffer;
    }
    vor = h;
  }
  const b = blick(was(spitze), ort, spitze);
  return {
    auf, unter, oben: { jd: spitze, ...b },
    immer: auf === null && unter === null ? (vor >= 0 ? "oben" : "unten") : null,
  };
}

/** Orte zum Vergleichen: vom Polarkreis bis Kapstadt. */
export const ORTE: Ort[] = [
  { id: "spitzbergen", name: "Longyearbyen (Spitzbergen)", breite: 78.22, laenge: 15.65 },
  { id: "tromso", name: "Tromsø (Norwegen)", breite: 69.65, laenge: 18.96 },
  { id: "erfurt", name: "Erfurt", breite: 50.98, laenge: 11.03 },
  { id: "kairo", name: "Kairo (Ägypten)", breite: 30.04, laenge: 31.24 },
  { id: "singapur", name: "Singapur", breite: 1.35, laenge: 103.82 },
  { id: "kapstadt", name: "Kapstadt (Südafrika)", breite: -33.92, laenge: 18.42 },
  { id: "suedpol", name: "Südpolstation", breite: -89.99, laenge: 0 },
];
export const ERFURT = ORTE.find(o => o.id === "erfurt")!;
