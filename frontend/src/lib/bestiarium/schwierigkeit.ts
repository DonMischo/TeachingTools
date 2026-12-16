/**
 * Schwierigkeit des Bestiariums, reine Rechnung:
 *  - Mitwachsende Gegner: Wer die letzten Duelle fast alle gewinnt, bekommt stärkere Decks (mehr Sterne je Karte), bis zu +0,75.
 *  - Belohnung nach Stärkeverhältnis: Gegen deutlich schwächere Gegner gibt es weniger Taler, und ein Trainer zählt dann nicht fürs
 *    Kartenlimit. Der schwere Modus (Einstellung) bringt mehr Belohnung, dafür kämpfen stärkere Gegner (+0,25 Sterne), mehr
 *    Karten der Trainer sind studiert, und Dreisterne-Karten, die du gespielt hast, sind im nächsten Duell erschöpft.
 */
import type { Stand } from "./stand";

/** So viele der letzten Duelle zählen für die mitwachsenden Gegner */
export const LAUF_FENSTER = 5;
/** Der Zuschlag steigt ab drei Siegen von fünf: 4 Siege +0,375, 5 Siege +0,75 Sterne je Karte */
export const ZUSCHLAG_MAX = 0.75;
export const HART_STERNE = 0.25;
/** Anteil, um den im schweren Modus mehr Karten der Trainer studiert sind */
export const HART_STUDIERT = 0.15;
/** Belohnung im schweren Modus */
export const HART_LOHN = 1.5;
/** Ab diesem Verhältnis (Gegner / du) gilt der Gegner als »deutlich schwächer« */
export const SCHWACH_UNTER = 0.85;

/** Ergebnis eines Duells in den Lauf eintragen (1 Sieg, 0 sonst), die letzten LAUF_FENSTER bleiben */
export function merkeDuell(s: Stand, ende: "sieg0" | "sieg1" | "remis" | "aufgegeben"): Stand {
  return { ...s, lauf: [...(s.lauf ?? []), ende === "sieg0" ? 1 as const : 0 as const].slice(-LAUF_FENSTER) };
}
/** Sterne je Karte, die ein Gegner wegen deiner Siegesserie dazubekommt (0 … ZUSCHLAG_MAX) */
export function zuschlag(s: Pick<Stand, "lauf">): number {
  const l = s.lauf ?? [];
  if (l.length < LAUF_FENSTER) return 0;
  const siege = l.reduce<number>((n, x) => n + x, 0);
  return Math.max(0, Math.min(ZUSCHLAG_MAX, ((siege / LAUF_FENSTER) - 0.6) * 1.875));
}
/** Alles, was die Sterne der Gegner anhebt: die Serie und der schwere Modus */
export const sterneZuschlag = (s: Pick<Stand, "lauf" | "schwer">): number => zuschlag(s) + (s.schwer ? HART_STERNE : 0);
/** Zuschlag eines Hüters oder der Prüfung. `stufe` aus hueterMass (deck.ts): Gegen Lehrlinge (Stufe 1) zählt die Siegesserie nicht, nur der schwere Modus */
export const hueterZuschlag = (s: Pick<Stand, "lauf" | "schwer">, stufe: number): number => stufe === 1 ? (s.schwer ? HART_STERNE : 0) : sterneZuschlag(s);

/** Faktor auf die Taler eines Siegs: gegen deutlich schwächere Gegner weniger, im schweren Modus mehr.
 *  `immerVoll` (die ersten Hüter, gegen Lehrlinge): Ausrüstung kostet keine Taler, sie tragen selbst keine */
export function lohnFaktor(verhaeltnis: number | undefined, schwer: boolean | undefined, immerVoll?: boolean): number {
  const ratio = immerVoll ? 1 : verhaeltnis ?? 1;
  const f = ratio < SCHWACH_UNTER ? 0.5 : ratio < 0.95 ? 0.75 : 1;
  return f * (schwer ? HART_LOHN : 1);
}
/** Ein besiegter Trainer hebt das Kartenlimit nur, wenn er nicht deutlich schwächer war */
export const zaehltFuersLimit = (verhaeltnis: number | undefined): boolean => (verhaeltnis ?? 1) >= SCHWACH_UNTER;
