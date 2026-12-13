/**
 * Ortswahl vor dem Duell: Von den fünf Orten sind drei im Spiel, und genau diese drei werden zwischen den Seiten aufgeteilt.
 * Wie viele davon jede Seite aussuchen darf, hängt vom Vergleich der beiden Decks ab: derselbe Vergleich, den die Anzeige
 * »Gegnerdeck: ebenbürtig …« zeigt (deckKraft, fünf Stufen). Die Wahlen beider Seiten ergeben immer drei:
 *
 *   Gegner deutlich schwächer   du 3, Gegner 0
 *   Gegner etwas schwächer      du 2, Gegner 1
 *   ebenbürtig                  Münzwurf: wer gewinnt, wählt 2, der andere 1
 *   Gegner etwas stärker        du 1, Gegner 2
 *   Gegner deutlich stärker     du 0, Gegner 3
 *
 * Ausrüstung kann deine Deckkraft in Prozent erhöhen (das verschiebt den Vergleich), ein legendäres Stück schenkt dir eine ganze
 * Wahl, die dem Gegner abgeht. Wer weniger wählt, als er darf, lässt die übrigen Orte dem Zufall.
 */
import { karteMit } from "./daten";
import { gegnerStufe, kraftVergleich } from "./deck";
import { ORTE, type OrtArt } from "./duell";

export const ALLE: OrtArt[] = Object.keys(ORTE) as OrtArt[];
/** So viele Orte sind im Spiel, und so viele Wahlen gibt es zusammen */
export const ORTE_IM_SPIEL = 3;
export const MAX_WAHL = ORTE_IM_SPIEL;

export interface WahlBonus { /** mindestens so viele Wahlen für den Gegner (stärkere Menschen: eine), auf Kosten deiner */ gegnerMind?: number; /** Prozent auf die Deckkraft */ prozent?: number; /** Ausrüstung des Gegners (Trainer): Prozent auf seine Deckkraft */ prozentGegner?: number; /** ganze Wahlen */ voll?: number; /** studierte Karten: zählen im Vergleich mit */ studiert?: readonly string[]; /** studierte Karten des Gegners */ studiertGegner?: readonly string[] }

/** Wahlen je Stufe des Gegners (1 deutlich schwächer … 5 deutlich stärker): [ich, Gegner]; bei 3 entscheidet die Münze */
const AUFTEILUNG: Record<1 | 2 | 3 | 4 | 5, [number, number]> = { 1: [3, 0], 2: [2, 1], 3: [2, 1], 4: [1, 2], 5: [0, 3] };

export interface WahlAnteil {
  /** wie stark der Gegner im Vergleich zu dir ist: 1 deutlich schwächer … 5 deutlich stärker */
  stufe: 1 | 2 | 3 | 4 | 5;
  /** Deckkraft des Gegners / deine (mit Ausrüstung) */
  verhaeltnis: number;
  /** Wahlen: deine, die des Gegners (zusammen drei) */
  ich: number; gegner: number;
  /** bei ebenbürtigen Decks hat die Münze entschieden, wer zwei Wahlen bekommt */
  muenze: boolean;
  /** wer bei gleichen Wünschen zuerst bedient wird: wer mehr Wahlen hat */
  vor: 0 | 1;
}

export function wahlAnteile(deck: string[], gegnerDeck: string[], bonus: WahlBonus = {}, legende?: string, zufall: () => number = Math.random): WahlAnteil {
  // derselbe Vergleich wie die Anzeige (kraftVergleich in deck.ts): die Karten, die antreten, mit Ausrüstung und studierten Karten
  const { verhaeltnis, stufe } = kraftVergleich(gegnerDeck, deck, { legende, studiert: bonus.studiert, studiertGegner: bonus.studiertGegner, prozent: bonus.prozent, prozentGegner: bonus.prozentGegner });
  let [ich, gegner] = AUFTEILUNG[stufe];
  const muenze = stufe === 3;
  if (muenze && zufall() < 0.5) [ich, gegner] = [gegner, ich];
  // ganze Wahlen aus der Ausrüstung kommen vom Gegner: Die Summe bleibt drei
  const voll = Math.min(bonus.voll ?? 0, gegner);
  ich += voll; gegner -= voll;
  // Eine Stufe höhere Menschen bekommen immer mindestens eine Wahl, auch wenn dein Deck stärker aussieht
  const fehlt = Math.min(Math.max(0, (bonus.gegnerMind ?? 0) - gegner), ich);
  ich -= fehlt; gegner += fehlt;
  return { stufe, verhaeltnis, ich, gegner, muenze, vor: ich >= gegner ? 0 : 1 };
}

/** Wie gegnerStufe, aber mit Ausrüstung und ohne Spielstand: nur zum Prüfen, dass beide Maße übereinstimmen */
export const vergleichsStufe = (deck: string[], gegnerDeck: string[], legende?: string) => gegnerStufe(gegnerDeck, deck, legende);

/** Der Computer wählt die Orte, an denen sein Deck am stärksten ist (Summe der zwei besten Werte dort) */
export function computerWahl(deck: string[], anzahl: number, fokus?: string): OrtArt[] {
  const ks = deck.map(karteMit).filter((x): x is NonNullable<ReturnType<typeof karteMit>> => !!x);
  // Der Schwerpunkt des Gegners (Trainer, Wesen) kommt zuerst, dann die Orte, an denen sein Deck am stärksten ist
  const gut = (o: OrtArt) => ks.map(x => x.werte[ORTE[o].wert]).sort((a, b) => b - a).slice(0, 2).reduce((s, v) => s + v, 0) + (fokus && ORTE[o].wert === fokus ? 100 : 0);
  return [...ALLE].sort((a, b) => gut(b) - gut(a) || a.localeCompare(b)).slice(0, Math.max(0, anzahl));
}

/**
 * Die drei Orte des Duells: Die Wahlen beider Seiten abwechselnd, die Seite mit Vorrang (\`vor\`, sonst Seite 0) zuerst. Wollen
 * beide denselben Ort, zählt er einmal; was bis drei fehlt, wird gelost. Zurück kommen die Orte in fester Reihenfolge der Liste ALLE.
 */
export function orteAus(wahl0: OrtArt[], wahl1: OrtArt[], zufall: () => number = Math.random, vor: 0 | 1 = 0): [OrtArt, OrtArt, OrtArt] {
  const drin: OrtArt[] = [];
  for (let i = 0; i < Math.max(wahl0.length, wahl1.length) && drin.length < 3; i++) {
    for (const o of vor === 0 ? [wahl0[i], wahl1[i]] : [wahl1[i], wahl0[i]]) if (o && !drin.includes(o) && drin.length < 3) drin.push(o);
  }
  const rest = ALLE.filter(o => !drin.includes(o));
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  while (drin.length < 3) drin.push(rest.shift()!);
  return ALLE.filter(o => drin.includes(o)) as [OrtArt, OrtArt, OrtArt];
}
