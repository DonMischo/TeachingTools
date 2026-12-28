/**
 * Jahreszeiten: Was die schiefe Achse mit Tageslänge, Sonnenhöhe und Wärme macht.
 *
 * Ein Modelljahr mit 365 Tagen; wo die Erde steht und wie weit die Sonne weg
 * ist, kommt aus der echten Rechnung (himmel.ts, Jahr 2026). Die Neigung ist
 * einstellbar, deshalb wird die Deklination hier selbst gerechnet.
 * Bewusst ohne Lichtbrechung und Sonnenscheibe: dann dauert der Tag bei
 * Tagundnachtgleiche genau 12 Stunden. In echt kommen bei uns rund 20 Minuten dazu.
 */
import { julianischerTag } from "./bahnen";
import { sonne } from "./himmel";
import { KM_JE_AE } from "./daten";

const GRAD = Math.PI / 180;
const BEGINN = julianischerTag(new Date(Date.UTC(2026, 0, 1, 12)));
export const NEIGUNG_ERDE = 23.44;
/** Strahlung der Sonne außerhalb der Lufthülle, W/m² */
export const SOLARKONSTANTE = 1_361;

/** Tag im Jahr, 1 = 1. Januar … 365 = 31. Dezember. */
export const tagAusDatum = (tag: number, monat: number) =>
  Math.round((Date.UTC(2026, monat - 1, tag) - Date.UTC(2026, 0, 1)) / 86_400_000) + 1;
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
export function datumsText(tag: number): string {
  const d = new Date(Date.UTC(2026, 0, tag));
  return `${d.getUTCDate()}. ${MONATE[d.getUTCMonth()]}`;
}
export const MONATSANFAENGE = MONATE.map((name, i) => ({ name, tag: tagAusDatum(1, i + 1) }));

export const WENDEPUNKTE = [
  { id: "fruehling", name: "Frühlingsanfang", tag: tagAusDatum(20, 3) },
  { id: "sommer", name: "Sommeranfang", tag: tagAusDatum(21, 6) },
  { id: "herbst", name: "Herbstanfang", tag: tagAusDatum(23, 9) },
  { id: "winter", name: "Winteranfang", tag: tagAusDatum(21, 12) },
] as const;

/** Ekliptikale Länge der Sonne am Tag des Jahres, Grad (90° = 21. Juni). */
export const sonnenlaenge = (tag: number) => sonne(BEGINN + tag - 1).laenge;
/** Abstand Erde–Sonne, km. */
export const sonnenabstand = (tag: number) => sonne(BEGINN + tag - 1).km;

/** Über welcher geografischen Breite steht die Sonne mittags senkrecht? */
export const deklination = (tag: number, neigung: number) =>
  Math.asin(Math.sin(neigung * GRAD) * Math.sin(sonnenlaenge(tag) * GRAD)) / GRAD;

/** Halber Tagbogen in Bogenmaß: 0 = Polarnacht, π = Mitternachtssonne. */
function tagbogen(breite: number, dekl: number): number {
  const x = -Math.tan(breite * GRAD) * Math.tan(dekl * GRAD);
  // Genau am Pol ist tan riesig; dort entscheidet nur das Vorzeichen.
  return x <= -1 ? Math.PI : x >= 1 ? 0 : Math.acos(x);
}

/** Stunden mit Sonne. */
export const tageslaenge = (breite: number, dekl: number) => (tagbogen(breite, dekl) / Math.PI) * 24;

export interface Mittag {
  /** Höhe über dem Horizont, Grad; negativ: die Sonne geht nicht auf */
  hoehe: number;
  /** In welcher Richtung die Mittagssonne steht */
  richtung: "Süden" | "Norden" | "senkrecht";
}
export function mittag(breite: number, dekl: number): Mittag {
  const weg = breite - dekl;
  return { hoehe: 90 - Math.abs(weg), richtung: Math.abs(weg) < 1 ? "senkrecht" : weg > 0 ? "Süden" : "Norden" };
}

/** Sonnenstand zur Stunde (0 … 24, wahre Ortszeit, 12 = Mittag); Azimut 0 = Nord, 90 = Ost. */
export function sonnenstand(breite: number, dekl: number, stunde: number): { hoehe: number; azimut: number } {
  const H = (stunde - 12) * 15 * GRAD, f = breite * GRAD, d = dekl * GRAD;
  const hoch = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H);
  const nord = Math.cos(f) * Math.sin(d) - Math.sin(f) * Math.cos(d) * Math.cos(H);
  const ost = -Math.cos(d) * Math.sin(H);
  return { hoehe: Math.asin(Math.max(-1, Math.min(1, hoch))) / GRAD, azimut: ((Math.atan2(ost, nord) / GRAD) + 360) % 360 };
}

/** Auf wie viele Quadratmeter Boden sich ein Quadratmeter Sonnenlicht verteilt. */
export const flaechenfaktor = (hoehe: number) => (hoehe <= 0 ? Infinity : 1 / Math.sin(hoehe * GRAD));

/** Sonnenenergie eines Tages auf einen Quadratmeter Boden, kWh (ohne Luft und Wolken). */
export function tagesenergie(breite: number, tag: number, neigung: number): number {
  const d = deklination(tag, neigung), H = tagbogen(breite, d), f = breite * GRAD;
  const naehe = (KM_JE_AE / sonnenabstand(tag)) ** 2;
  return (SOLARKONSTANTE * naehe * 24) / Math.PI / 1000
    * (H * Math.sin(f) * Math.sin(d * GRAD) + Math.cos(f) * Math.cos(d * GRAD) * Math.sin(H));
}

/** Wende- und Polarkreis hängen nur an der Neigung (über 45° tauschen sie die Reihenfolge). */
export const wendekreis = (neigung: number) => neigung;
export const polarkreis = (neigung: number) => 90 - neigung;

/** Welche Jahreszeit nach dem Kalender gerade herrscht. */
export function jahreszeit(tag: number, breite: number): "Frühling" | "Sommer" | "Herbst" | "Winter" {
  const nord = Math.floor(sonnenlaenge(tag) / 90);
  return (["Frühling", "Sommer", "Herbst", "Winter"] as const)[(nord + (breite < 0 ? 2 : 0)) % 4];
}

// ── »Wo bin ich?«: aus dem Sonnenstand auf den Ort schließen ──

export interface Post {
  breite: number;
  tag: number;
  /** Stufe 1: das Datum steht dabei. Stufe 2: auch das Datum ist gesucht. */
  stufe: 1 | 2;
}

export function neuePost(zufall: () => number, stufe: 1 | 2): Post {
  // Nur, wo mittags die Sonne scheint und nicht fast senkrecht steht: sonst sagt die Richtung nichts.
  for (;;) {
    const breite = Math.round(zufall() * 130 - 65), tag = 1 + Math.floor(zufall() * 365);
    const m = mittag(breite, deklination(tag, NEIGUNG_ERDE));
    if (m.hoehe >= 8 && m.hoehe <= 82) return { breite, tag, stufe };
  }
}

export interface Befund { hoehe: number; stunden: number; richtung: Mittag["richtung"] }
export function befund(breite: number, tag: number): Befund {
  const d = deklination(tag, NEIGUNG_ERDE), m = mittag(breite, d);
  return { hoehe: m.hoehe, stunden: tageslaenge(breite, d), richtung: m.richtung };
}

/**
 * Passt die Antwort? Verglichen wird, was man dort sähe, nicht die Koordinate:
 * auf jeder Breite gibt es zwei Tage mit demselben Sonnenstand, beide sind richtig.
 */
export function passt(post: Post, breite: number, tag: number): boolean {
  const soll = befund(post.breite, post.tag), ist = befund(breite, post.stufe === 1 ? post.tag : tag);
  return ist.richtung === soll.richtung && Math.abs(ist.hoehe - soll.hoehe) <= 3 && Math.abs(ist.stunden - soll.stunden) <= 0.4;
}
