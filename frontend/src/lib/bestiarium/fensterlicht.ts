/**
 * Licht durch die Fenster der Häuser: Sonnenstrahl am Tag, Mondschein in der Nacht, bei Wolken nur ein mattes Grau.
 * Reine Rechnung aus der Spieluhr (zeit.ts); die Ansichten malen den Strahl (Staub, Neigung, Farbe, Stärke).
 *
 * Das Wetter wird nicht gespeichert: Es ergibt sich aus der Nummer des Spieltags (fester Zufall), und alle Spielerinnen
 * und Spieler sehen zur gleichen Zeit dasselbe. Schlafen (Stand.zeitVersatz) verschiebt die Uhr und damit auch den Tag.
 */
import type { Stand } from "./stand";
import { dunkelheit, istNachtPhase, NACHT_AB, phase, TAG_AB, TAG_MS } from "./zeit";

export type Himmel = "klar" | "bewoelkt" | "regen";
export type Quelle = "sonne" | "mond" | "keine";

export interface Fensterlicht {
  quelle: Quelle;
  himmel: Himmel;
  /** 0 … 1: wie kräftig der Strahl ist (0 = kein Strahl, nur Grau) */
  staerke: number;
  /** Neigung des Strahls von −1 (kommt von links) bis +1 (von rechts); die Sonne wandert über den Tag */
  neigung: number;
  /** Farbe des Strahls (RGB): morgens und abends orange, mittags hell, nachts kühl */
  farbe: [number, number, number];
  /** Menge der Staubkörner im Strahl 0 … 1 */
  staub: number;
  /** Grauschleier im Raum (Wolken, Regen) 0 … 1 */
  trueb: number;
}

const zufall = (n: number) => {
  let x = Math.imul(n + 0x632be5ab, 0x9e3779b1);
  x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
};

/** Nummer des Spieltags (wächst mit der Spieluhr, Schlafen springt mit) */
export const tagNr = (s: Pick<Stand, "zeitVersatz">, jetzt = Date.now()) => Math.floor((jetzt + (s.zeitVersatz ?? 0)) / TAG_MS);

/** Wetter dieses Tages: meist klar, oft bewölkt, selten Regen */
export function himmelAm(s: Pick<Stand, "zeitVersatz">, jetzt = Date.now()): Himmel {
  const z = zufall(tagNr(s, jetzt));
  return z < 0.55 ? "klar" : z < 0.85 ? "bewoelkt" : "regen";
}

const mischen = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] =>
  [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k)) as [number, number, number];
const ORANGE: [number, number, number] = [255, 170, 100], MITTAG: [number, number, number] = [255, 236, 170], MONDFARBE: [number, number, number] = [150, 180, 255];

export function fensterlicht(s: Pick<Stand, "zeitVersatz">, jetzt = Date.now()): Fensterlicht {
  const f = phase(s, jetzt), himmel = himmelAm(s, jetzt), dunkel = dunkelheit(f);
  const wolken = himmel === "klar" ? 0 : himmel === "bewoelkt" ? 0.7 : 0.9;
  const frei = Math.max(0, 1 - wolken * 1.6);   // eine Wolkendecke lässt keinen Strahl durch, nur Helligkeit
  const nacht = istNachtPhase(f);
  // Fortschritt der Sonne (0 Morgengrauen … 1 Dämmerung) und des Mondes (0 Abend … 1 Morgen)
  const sonne = Math.max(0, Math.min(1, (f - TAG_AB) / (NACHT_AB - TAG_AB)));
  const mond = f >= NACHT_AB ? (f - NACHT_AB) / (1 - NACHT_AB + TAG_AB) : (f + 1 - NACHT_AB) / (1 - NACHT_AB + TAG_AB);
  if (!nacht || dunkel < 0.5) {
    // Sonne: tief und orange am Rand des Tages, mittags hoch und hell
    const hoehe = Math.sin(Math.PI * sonne);
    const staerke = (1 - dunkel) * frei * (0.45 + 0.55 * hoehe);
    return {
      quelle: staerke > 0.04 ? "sonne" : "keine", himmel, staerke, neigung: -1 + 2 * sonne,
      farbe: mischen(ORANGE, MITTAG, hoehe), staub: Math.min(1, staerke * 1.2), trueb: wolken * (1 - dunkel),
    };
  }
  const staerke = dunkel * frei * 0.55;
  return {
    quelle: staerke > 0.04 ? "mond" : "keine", himmel, staerke, neigung: -1 + 2 * mond,
    farbe: MONDFARBE, staub: staerke * 0.4, trueb: wolken * dunkel * 0.6,
  };
}
