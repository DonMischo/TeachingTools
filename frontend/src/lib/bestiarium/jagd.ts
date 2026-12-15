/**
 * Jagd: Ein Wesen pirscht sich an die Spielerin heran (Ereignisart `jagd`, ereignisse.ts). Reine Rechnung ohne React: Die Ansicht ruft
 * `jagdSchritt` in kurzen Abständen auf und zeigt den Jäger an seinem Feld.
 *
 *  - Es startet außerhalb der Sicht (startFeld) und läuft auf dem kürzesten Weg auf die Figur zu, nachts schneller.
 *  - Fackellicht hält es auf Abstand (FACKEL_ABSTAND): Wer die Fackel an hat, kann sich ihm in Ruhe zuwenden.
 *  - Holt es einen ein (FANG Feld Abstand, GNADE_MS lang), ist man gefangen: Das Duell beginnt mit Nachteil. Wer sich ihm vorher stellt
 *    (Ansprechen), spielt ein normales Duell.
 *  - Wer weit genug wegläuft (VERLOREN Felder) oder lange nur wartet (DAUER_MS), verliert der Jäger die Spur.
 */
import { begehbar, weg, type Punkt, type RegionKarte } from "./welt";

/** Ab diesem Abstand (Felder, größere Achse) ist man gefangen, wenn es GNADE_MS lang so bleibt */
export const FANG = 1;
export const GNADE_MS = 1400;
/** Mit Fackel traut sich der Jäger nicht näher heran */
export const FACKEL_ABSTAND = 4;
/** So weit weg verliert er die Spur */
export const VERLOREN = 20;
/** So lange dauert eine Jagd höchstens */
export const DAUER_MS = 3 * 60_000;
/** Nachts geht er so viel schneller (Faktor auf die Zeit je Feld) */
export const NACHT_FAKTOR = 0.65;
/** Ab hier sieht man ihn (Felder): vorher pirscht er sich unsichtbar heran */
export const SICHTWEITE = 8;

export interface Jaeger {
  p: Punkt;
  /** frühester Zeitpunkt des nächsten Schritts */
  weiter: number;
  /** seit wann er nah genug ist (0 = nicht nah) */
  nah: number;
  /** Beginn der Jagd */
  seit: number;
}
export type JagdAusgang = "gefangen" | "verloren";

export const abstand = (a: Punkt, b: Punkt): number => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

/** Felder mit ihrer Weglänge ab `von` (Breitensuche über begehbare Felder) */
function weglaengen(k: RegionKarte, von: Punkt): Map<string, number> {
  const d = new Map<string, number>([[von.join(","), 0]]);
  const q: Punkt[] = [von];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i], n = d.get(q[i].join(","))!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const p: Punkt = [x + dx, y + dy];
      if (!begehbar(k, p) || d.has(p.join(","))) continue;
      d.set(p.join(","), n + 1);
      q.push(p);
    }
  }
  return d;
}

/** Wo der Jäger beginnt: ein erreichbares Feld, weit genug weg, um nicht gesehen zu werden (außerhalb der Sichtweite, aber nicht zu fern) */
export function startFeld(k: RegionKarte, spieler: Punkt, zufall: () => number = Math.random, besetzt?: Set<string>): Punkt | null {
  const laengen = weglaengen(k, spieler);
  const passend: Punkt[] = [];
  for (const [s, n] of laengen) {
    if (n < SICHTWEITE + 4 || n > VERLOREN - 3) continue;
    const p = s.split(",").map(Number) as Punkt;
    if (abstand(p, spieler) <= SICHTWEITE + 1 || besetzt?.has(s)) continue;
    passend.push(p);
  }
  return passend.length ? passend[Math.floor(zufall() * passend.length)] : null;
}

export function neuerJaeger(p: Punkt, jetzt: number): Jaeger { return { p, weiter: jetzt + 1500, nah: 0, seit: jetzt }; }

/**
 * Ein Zeitschritt der Jagd. `schritt`: Millisekunden je Feld am Tag. Gibt den neuen Jäger zurück und, wenn die Jagd zu Ende ist, wie.
 */
export function jagdSchritt(j: Jaeger, spieler: Punkt, k: RegionKarte, o: { jetzt: number; schritt: number; nacht: boolean; fackel: boolean; besetzt?: Set<string> }): { jaeger: Jaeger; ausgang?: JagdAusgang } {
  let { p, weiter, nah } = j;
  const d0 = abstand(p, spieler);
  if (d0 >= VERLOREN || o.jetzt - j.seit > DAUER_MS) return { jaeger: j, ausgang: "verloren" };
  if (o.jetzt >= weiter) {
    const gehalten = o.fackel && d0 <= FACKEL_ABSTAND;
    const zeit = o.schritt * (o.nacht ? NACHT_FAKTOR : 1);
    if (!gehalten && d0 > FANG) {
      const w = weg(k, p, spieler, o.besetzt);
      if (w.length && !(w[0][0] === spieler[0] && w[0][1] === spieler[1])) p = w[0];
    }
    weiter = o.jetzt + zeit;
  }
  const d = abstand(p, spieler);
  nah = d <= FANG ? (nah || o.jetzt) : 0;
  const jaeger: Jaeger = { ...j, p, weiter, nah };
  if (nah && o.jetzt - nah >= GNADE_MS) return { jaeger, ausgang: "gefangen" };
  return { jaeger };
}
