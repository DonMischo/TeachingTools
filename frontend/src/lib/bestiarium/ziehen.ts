/**
 * Nachziehen im Kartenduell als kleine Szene (components/bestiarium/KartenZiehen.tsx): hier nur Zeitplan, Bahnen und
 * Kurven, ohne DOM. Jede gezogene Karte durchläuft sechs Takte:
 * 1. Bauen: Sie fliegt in 20 Kacheln auf eigenen Bögen vom Stapel zur Brettmitte und rastet verdeckt zusammen.
 * 2. Wackeln und Aufdecken: Verdeckt wackelt sie 3, 6 oder 10 px (nach Sternen), dann dreht sie sich um.
 * 3. Wegweiser: 10 goldene Punkte zeichnen den Bogen zur Hand, 0,025 s nacheinander; die Karte fährt ihn ab.
 * 4. Fallen: Über ihrem Platz fällt sie auf die Hand und springt 22 px, dann 7 px, mit Staub.
 * 5. Ausbruch beim Aufprall (0,45 s), je Klasse: Kralle, Blätter, Funken, Schnee, Glut, Blitz.
 * 6. Sternstein: Die Sterne springen auf 260 % und zeigen 0,5 s ihre Zahl.
 * Die nächste Karte baut sich, während die vorige zur Hand fährt. Bei vielen Karten läuft alles etwas schneller.
 * Alle Zeiten in Sekunden ab dem Start der Szene.
 */
import type { Klasse } from "./daten";

export type Punkt = { x: number; y: number };

export const KACHEL_SPALTEN = 4, KACHEL_ZEILEN = 5;
export const PUNKTE = 10, PUNKT_ABSTAND = 0.025;
/** Sprunghöhen nach dem Aufprall (px) */
export const SPRUENGE = [22, 7] as const;
/** so hoch über ihrem Platz endet der Bogen; von dort fällt die Karte */
export const FALL_HOEHE = 64;
export const AUSBRUCH_DAUER = 0.45, STEIN_DAUER = 0.5, STEIN_SPITZE = 2.6;
/** so groß liegt die Karte in der Brettmitte (die Hand = 1) */
export const MITTE_SKALA = 1.15;

const BAU = 0.55, KACHEL_FLUG = 0.36, DREH = 0.24, HALT = 0.14, FLUG = 0.42;
const FALL = 0.16, SPRUNG1 = 0.2, SPRUNG2 = 0.13;
/** die Kacheln der nächsten Karte fliegen so kurz vor dem Losfahren der vorigen los (sie rastet ein, wenn die vorige unterwegs ist) */
const NACHFOLGE = 0.05;

/** Wackelweite in px: ein Stern 3, zwei 6, drei 10 */
export const wackelWeite = (sterne: number) => (sterne >= 3 ? 10 : sterne === 2 ? 6 : 3);
const wackelDauer = (sterne: number) => 0.22 + 0.08 * sterne;

export interface ZiehTakt {
  /** die Kacheln fliegen vom Stapel los */
  start: number;
  /** die Karte ist eingerastet und wackelt verdeckt */
  wackeln: number;
  /** sie dreht sich um */
  drehen: number;
  /** der erste goldene Punkt erscheint */
  punkte: number;
  /** sie fährt den Bogen ab */
  flug: number;
  /** sie hängt über ihrem Platz und fällt */
  fallen: number;
  /** erster Aufprall: Staub, Ausbruch, Sternstein */
  aufprall: number;
  /** sie liegt still in der Hand */
  ende: number;
}

export interface ZiehPlan { takte: ZiehTakt[]; tempo: number; dauer: number }

/** Zeitplan für Karten mit diesen Sternzahlen, in Zugreihenfolge */
export function ziehPlan(sterne: number[]): ZiehPlan {
  const tempo = Math.min(1.45, 1 + 0.1 * Math.max(0, sterne.length - 1));
  const z = (x: number) => x / tempo;
  const takte: ZiehTakt[] = [];
  let start = 0;
  for (const s of sterne) {
    const wackeln = start + z(BAU);
    const drehen = wackeln + z(wackelDauer(s));
    const punkte = drehen + z(DREH + HALT);
    const flug = punkte + z(PUNKTE * PUNKT_ABSTAND);
    const fallen = flug + z(FLUG);
    const aufprall = fallen + z(FALL);
    const ende = aufprall + Math.max(z(SPRUNG1 + SPRUNG2), STEIN_DAUER);
    takte.push({ start, wackeln, drehen, punkte, flug, fallen, aufprall, ende });
    start = flug - z(NACHFOLGE);
  }
  const letzte = takte[takte.length - 1];
  return { takte, tempo, dauer: letzte ? Math.max(letzte.ende, letzte.aufprall + AUSBRUCH_DAUER + 0.2) : 0 };
}

export const klemm = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sanft = (x: number) => { const u = klemm(x); return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; };
export const aus = (x: number) => 1 - (1 - klemm(x)) ** 3;

/** Bogen von `a` nach `b`, der Scheitel liegt über dem höheren Ende (quadratische Bézierkurve) */
export function bogen(a: Punkt, b: Punkt, s: number, hub = Math.max(70, Math.hypot(b.x - a.x, b.y - a.y) * 0.4), seite = 0): Punkt {
  const c = { x: (a.x + b.x) / 2 + seite, y: Math.min(a.y, b.y) - hub };
  const u = 1 - s;
  return { x: u * u * a.x + 2 * u * s * c.x + s * s * b.x, y: u * u * a.y + 2 * u * s * c.y + s * s * b.y };
}

/** Pseudozufall je Kachel, damit die Bögen bei jedem Ziehen gleich aussehen */
const zz = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

export interface Kachel {
  /** Ausschnitt der Karte in px (links oben = 0, 0) */
  x: number; y: number; w: number; h: number;
  /** Abflug nach dem Start der Karte (s, vor dem Tempo) */
  verzug: number;
  /** Bogenhöhe und seitlicher Versatz des Scheitels (px) */
  hub: number; seite: number;
  /** Drehung beim Abflug (Grad), am Ziel 0 */
  drehung: number;
}

/** Die Karte in 4 × 5 Kacheln, lückenlos und ganzzahlig, jede mit eigenem Bogen */
export function kacheln(breite: number, hoehe: number): Kachel[] {
  const xs = Array.from({ length: KACHEL_SPALTEN + 1 }, (_, i) => Math.round((i * breite) / KACHEL_SPALTEN));
  const ys = Array.from({ length: KACHEL_ZEILEN + 1 }, (_, i) => Math.round((i * hoehe) / KACHEL_ZEILEN));
  const out: Kachel[] = [];
  for (let r = 0; r < KACHEL_ZEILEN; r++) for (let c = 0; c < KACHEL_SPALTEN; c++) {
    const i = r * KACHEL_SPALTEN + c;
    out.push({
      x: xs[c], y: ys[r], w: xs[c + 1] - xs[c], h: ys[r + 1] - ys[r],
      verzug: zz(i, 1) * (BAU - KACHEL_FLUG - 0.03),
      hub: 30 + zz(i, 2) * 120, seite: (zz(i, 3) - 0.5) * 140, drehung: (zz(i, 4) - 0.5) * 400,
    });
  }
  return out;
}

/** Wie weit eine Kachel ist (0 = am Stapel, 1 = eingerastet), `tau` ab dem Start der Karte */
export const kachelWeg = (k: Kachel, tau: number, tempo = 1) => klemm((tau * tempo - k.verzug) / KACHEL_FLUG);

/** Verdecktes Wackeln: Versatz in px und Drehung in Grad, `tau` ab dem Einrasten */
export function wackeln(sterne: number, tau: number, tempo = 1): { x: number; y: number; dreh: number } {
  const dauer = wackelDauer(sterne) / tempo;
  if (tau <= 0 || tau >= dauer) return { x: 0, y: 0, dreh: 0 };
  const a = wackelWeite(sterne) * klemm(tau / 0.04) * klemm((dauer - tau) / 0.05);
  return { x: a * Math.sin(2 * Math.PI * 19 * tau), y: 0.3 * a * Math.sin(2 * Math.PI * 23 * tau + 1), dreh: 0.35 * a * Math.sin(2 * Math.PI * 17 * tau + 2) };
}

/** Umdrehen: Winkel 0 (verdeckt) bis 180 (offen) und ein kleiner Hüpfer, `tau` ab dem Beginn des Drehens */
export function drehen(tau: number, tempo = 1): { winkel: number; heben: number } {
  const v = klemm((tau * tempo) / DREH);
  return { winkel: 180 * sanft(v), heben: Math.sin(Math.PI * v) };
}

/** Wann Punkt `i` erscheint (ab dem ersten Punkt) und wo er auf dem Bogen liegt (0 bis 1) */
export const punktZeit = (i: number, tempo = 1) => (i * PUNKT_ABSTAND) / tempo;
export const punktOrt = (i: number) => (i + 1) / (PUNKTE + 1);

/** Fahrt auf dem Bogen: Anteil 0 bis 1, `tau` ab dem Losfahren */
export const fahrt = (tau: number, tempo = 1) => sanft((tau * tempo) / FLUG);

/**
 * Fallen und Springen, `tau` ab dem Beginn des Fallens: Höhe über dem Platz (px, oben positiv), wie viele Aufpralle
 * schon waren und wie lange der letzte her ist (s, für das Stauchen).
 */
export function fallen(tau: number, tempo = 1): { hoehe: number; aufpralle: number; seit: number } {
  const u = tau * tempo;
  if (u < FALL) return { hoehe: FALL_HOEHE * (1 - (klemm(u / FALL)) ** 2), aufpralle: 0, seit: 0 };
  if (u < FALL + SPRUNG1) { const v = (u - FALL) / SPRUNG1; return { hoehe: SPRUENGE[0] * 4 * v * (1 - v), aufpralle: 1, seit: (u - FALL) / tempo }; }
  if (u < FALL + SPRUNG1 + SPRUNG2) { const v = (u - FALL - SPRUNG1) / SPRUNG2; return { hoehe: SPRUENGE[1] * 4 * v * (1 - v), aufpralle: 2, seit: (u - FALL - SPRUNG1) / tempo }; }
  return { hoehe: 0, aufpralle: 3, seit: (u - FALL - SPRUNG1 - SPRUNG2) / tempo };
}

/** Sternstein: Größe (1 = wie gedruckt) und Sichtbarkeit, `tau` ab dem ersten Aufprall */
export function stein(tau: number): { skala: number; sicht: number } {
  if (tau < 0 || tau > STEIN_DAUER) return { skala: 1, sicht: 0 };
  const u = tau / STEIN_DAUER;
  const skala = u < 0.2 ? 1 + (STEIN_SPITZE - 1) * aus(u / 0.2)
    : u < 0.6 ? STEIN_SPITZE - 0.3 * ((u - 0.2) / 0.4)
    : STEIN_SPITZE - 0.3 - (STEIN_SPITZE - 1.3) * sanft((u - 0.6) / 0.4);
  return { skala, sicht: 1 - klemm((u - 0.8) / 0.2) };
}

export type Ausbruch = "kralle" | "blaetter" | "funken" | "schnee" | "glut" | "blitz";
/** Ausbruch je Klasse beim Aufprall */
export const AUSBRUCH: Record<Klasse, Ausbruch> = { beast: "kralle", wild: "blaetter", folk: "funken", spirit: "schnee", shadow: "glut", divine: "blitz" };
