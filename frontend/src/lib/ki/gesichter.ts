/**
 * Der Übungsstoff für »Dein Netz«: Pixelgesichter und Punktbilder.
 *
 * Damit die Station sofort läuft, liegen Zeichnungen bereit. Sie sind nicht
 * von Menschen, sondern gewürfelt — von drei erfundenen Händen mit deutlich
 * verschiedener Art zu zeichnen. Genau dieser Unterschied trägt den Auftrag
 * »Unfair geübt«: Wer nur mit Adas Gesichtern übt, versteht die anderen nicht.
 *
 * Übungsheft und Prüfung kommen aus getrennten Würfen; kein Prüfungsbild steht
 * je im Übungsheft.
 */
import { rng } from "@/lib/bausteine/rng";
import { zentriere, type Bild } from "./knn";
import type { Fall } from "./netzbau";

/** Kästchen je Seite. Klein genug, dass man jedes Gewicht einzeln sieht. */
export const SEITE = 10;

export type Miene = 0 | 1 | 2;
export const MIENEN = [
  { name: "froh", icon: "🙂" },
  { name: "traurig", icon: "🙁" },
  { name: "staunt", icon: "😮" },
] as const;

export type Hand = "ada" | "bo" | "cem" | "ich";
export const HAENDE: { id: Exclude<Hand, "ich">; name: string; art: string }[] = [
  { id: "ada", name: "Ada", art: "klein und fein" },
  { id: "bo", name: "Bo", art: "groß, mit dicken Strichen" },
  { id: "cem", name: "Cem", art: "mit Augenbrauen und Nase" },
];

export type Gesicht = { bild: Bild; miene: Miene; hand: Hand };

export const leeresGesicht = (): Bild => new Array<number>(SEITE * SEITE).fill(0);

/** So sieht das Netz ein Bild: in die Mitte gerückt, Zeile für Zeile. */
export const alsFall = (g: Gesicht): Fall => ({ ein: zentriere(g.bild, SEITE), ziel: g.miene });

/** Ein Gesicht in der Art einer Hand würfeln. */
export function zeichneGesicht(hand: Exclude<Hand, "ich">, miene: Miene, z: () => number): Bild {
  const bild = leeresGesicht();
  const punkt = (x: number, y: number) => {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px >= 0 && py >= 0 && px < SEITE && py < SEITE) bild[py * SEITE + px] = 1;
  };
  const ja = (p: number) => z() < p;
  const [breit, hoch, augenAbstand, mundTief] =
    hand === "ada" ? [ja(0.5) ? 4 : 5, 2, 2 + (ja(0.4) ? 1 : 0), 4]
    : hand === "bo" ? [ja(0.6) ? 8 : 7, 3, 5 + (ja(0.4) ? 1 : 0), 5]
    : [ja(0.5) ? 6 : 5, 2, 4 + (ja(0.4) ? 1 : 0), 6];
  const links = (SEITE - breit) / 2;
  const mitte = (SEITE - 1) / 2;
  const obenAuge = hand === "ada" ? 2 : hand === "bo" ? 1 : 2;

  // Augen
  for (const s of [-1, 1]) {
    const ax = mitte + (s * augenAbstand) / 2;
    punkt(ax, obenAuge);
    if (hand === "bo") { punkt(ax, obenAuge + 1); if (ja(0.5)) punkt(ax - s, obenAuge); }
    if (hand === "cem") { punkt(ax, obenAuge - 2); punkt(ax + s, obenAuge - 2); }
  }
  if (hand === "cem") { punkt(mitte, obenAuge + 2); if (ja(0.5)) punkt(mitte, obenAuge + 1); }

  // Mund
  const y0 = obenAuge + mundTief - (hand === "ada" && ja(0.4) ? 1 : 0);
  if (miene === 2) {
    const r = hand === "bo" ? 4 : hand === "cem" ? 3 : 3;
    const x0 = Math.round(mitte - (r - 1) / 2);
    for (let i = 0; i < r; i++) for (let j = 0; j < r; j++) {
      const rand = i === 0 || j === 0 || i === r - 1 || j === r - 1;
      const ecke = (i === 0 || i === r - 1) && (j === 0 || j === r - 1);
      if (rand && !(ecke && r === 4)) punkt(x0 + i, y0 - 1 + j);
    }
  } else {
    for (let i = 0; i < breit; i++) {
      // 0 in der Mitte, 1 am Rand: Der Mund biegt sich nach außen hoch oder runter.
      const t = Math.abs(i - (breit - 1) / 2) / ((breit - 1) / 2);
      const bogen = Math.round(t * t * (hoch - 1));
      const y = miene === 0 ? y0 + hoch - 1 - bogen : y0 + bogen;
      punkt(links + i, y);
      if (hand === "bo") punkt(links + i, y + (miene === 0 ? -1 : 1) * (t < 0.7 ? 1 : 0));
    }
  }

  // Zittern: Kästchen fehlen, andere sind zu viel — wie beim Malen mit dem Finger.
  const gemalt = bild.flatMap((v, i) => (v ? [i] : []));
  const weg = Math.floor(z() * 3);
  for (let k = 0; k < weg; k++) bild[gemalt[Math.floor(z() * gemalt.length)]] = 0;
  const dazu = Math.floor(z() * 3);
  for (let k = 0; k < dazu; k++) {
    const i = gemalt[Math.floor(z() * gemalt.length)];
    const n = i + [1, -1, SEITE, -SEITE][Math.floor(z() * 4)];
    if (n >= 0 && n < bild.length) bild[n] = 1;
  }
  return bild;
}

/** `je` Zeichnungen je Hand und Miene. Gleicher Seed, gleiche Zeichnungen. */
export function gesichter(haende: readonly Exclude<Hand, "ich">[], je: number, seed: number): Gesicht[] {
  const out: Gesicht[] = [];
  for (const { id: hand } of HAENDE) {
    if (!haende.includes(hand)) continue;
    const z = rng(seed + hand.charCodeAt(0) * 101);
    for (let i = 0; i < je; i++) {
      for (const miene of [0, 1, 2] as const) out.push({ hand, miene, bild: zeichneGesicht(hand, miene, z) });
    }
  }
  return out;
}

/** Startwerte und Umfang der beiden Stapel. */
export const UEBUNG_SEED = 1;
export const PRUEFUNG_SEED = 9000;
export const UEBUNG_JE = 8;
export const PRUEFUNG_JE = 8;

const schluessel = (g: Gesicht) => zentriere(g.bild, SEITE).join("");

/**
 * Der Prüfungsstapel. Bei so kleinen Bildern würfelt der Zufall manchmal
 * dieselbe Zeichnung zweimal; was im Übungsheft steht, fliegt hier heraus.
 */
export function pruefungsstapel(): Gesicht[] {
  const alle = HAENDE.map(h => h.id);
  const gesehen = new Set(gesichter(alle, UEBUNG_JE, UEBUNG_SEED).map(schluessel));
  const zahl = new Map<string, number>();
  return gesichter(alle, PRUEFUNG_JE * 4, PRUEFUNG_SEED).filter(g => {
    const fach = `${g.hand}${g.miene}`;
    const n = zahl.get(fach) ?? 0;
    if (n >= PRUEFUNG_JE || gesehen.has(schluessel(g))) return false;
    gesehen.add(schluessel(g));
    zahl.set(fach, n + 1);
    return true;
  });
}

export type Punktbild = "ring" | "spirale";

/** Wie oft sich die Spirale dreht. Gemessen: Ab hier reicht eine kleine Schicht nicht mehr. */
const WINDUNGEN = 1.5;

/** Punkte für die Aufgabe »Punkte«: Klasse 1 liegt außen herum bzw. im anderen Arm. */
export function punkte(art: Punktbild, anzahl: number, seed: number): Fall[] {
  const z = rng(seed);
  return Array.from({ length: anzahl }, (_, i) => {
    const ziel = i % 2;
    let x: number, y: number;
    if (art === "ring") {
      const r = ziel ? 0.68 + z() * 0.26 : z() * 0.4;
      const w = z() * 2 * Math.PI;
      x = r * Math.cos(w); y = r * Math.sin(w);
    } else {
      const t = 0.12 + 0.88 * Math.sqrt(z());
      const w = t * WINDUNGEN * 2 * Math.PI + ziel * Math.PI;
      x = 0.92 * t * Math.cos(w) + (z() - 0.5) * 0.08;
      y = 0.92 * t * Math.sin(w) + (z() - 0.5) * 0.08;
    }
    return { ein: [x, y], ziel };
  });
}

/**
 * Übungs- und Prüfungspunkte. Beim Ring schaffen es mit 80 Punkten und
 * Lernrate 1 drei Neuronen bei allen 16 gemessenen Startwerten, zwei bei keinem.
 */
export const punktstapel = (art: Punktbild) =>
  ({ uebung: punkte(art, art === "ring" ? 80 : 120, 1), pruefung: punkte(art, 60, 2) });
