/**
 * Decks fürs Duell: Startkarten (12 einfache, die im Buch geblieben sind), ein automatisch gebautes Deck
 * aus der eigenen Sammlung und die Decks der Gegner (Wesen der Region, Hüter mit den stärksten Karten).
 */
import { KARTEN, karteMit, type Karte } from "./daten";
import { DECK_KARTEN, DECK_STERNE, deckGueltig } from "./duell";
import type { Stand } from "./stand";
import { NACHBARN, zufallAus } from "./welt";

const kraft = (k: Karte) => k.werte.phy + k.werte.mag + k.werte.int + k.werte.elu + k.werte.soc;

/** 12 Ein-Stern-Karten der Region, je Klasse reihum, keine Duell-Wesen (die will man selbst gewinnen). */
export function startkarten(region: string): string[] {
  const pool = KARTEN.filter(k => k.region === region && k.sterne === 1 && k.begegnung !== "duel" && k.begegnung !== "legendary_duel")
    .sort((a, b) => a.id.localeCompare(b.id));
  const nachKlasse = new Map<string, Karte[]>();
  for (const k of pool) nachKlasse.set(k.klasse, [...(nachKlasse.get(k.klasse) ?? []), k]);
  const out: string[] = [];
  for (let runde = 0; out.length < DECK_KARTEN && runde < 20; runde++)
    for (const ks of nachKlasse.values()) if (ks[runde] && out.length < DECK_KARTEN) out.push(ks[runde].id);
  return out;
}

/** Karten, die man fürs Deck nutzen darf: getroffen oder studiert. */
export const eigeneKarten = (s: Stand) => Object.entries(s.karten).filter(([, st]) => st === "getroffen" || st === "studiert").map(([id]) => id);

/** Stärkstes gültiges Deck aus einer Auswahl (gierig nach Kraft, Sterne im Rahmen); `muss` kommt sicher hinein. */
export function besteDeck(ids: string[], muss?: string): string[] {
  const ks = ids.map(karteMit).filter((k): k is Karte => !!k).sort((a, b) => kraft(b) / b.sterne - kraft(a) / a.sterne || a.id.localeCompare(b.id));
  const out: Karte[] = muss && karteMit(muss) ? [karteMit(muss)!] : [];
  let sterne = out.reduce((n, k) => n + k.sterne, 0);
  for (const k of ks) {
    if (out.length >= DECK_KARTEN) break;
    if (out.includes(k)) continue;
    const rest = DECK_KARTEN - out.length - 1; // jede weitere Karte braucht mindestens einen Stern
    if (sterne + k.sterne + rest > DECK_STERNE) continue;
    out.push(k); sterne += k.sterne;
  }
  return out.map(k => k.id);
}

/** Das Deck, mit dem man spielt: das eigene, wenn es gültig und vollständig besessen ist, sonst das beste. */
export function aktuellesDeck(s: Stand): string[] | null {
  const eigen = new Set(eigeneKarten(s));
  if (s.deck && deckGueltig(s.deck) && s.deck.every(id => eigen.has(id))) return s.deck;
  const d = besteDeck([...eigen]);
  return deckGueltig(d) ? d : null;
}

/**
 * Deck eines Wesens, das zum Duell fordert: es selbst und Karten seiner Region (gemischt nach festem Zufall,
 * damit jede Revanche gleich ist). Hüter: die stärksten Karten der Region.
 */
export function gegnerDeck(region: string, kern: string | null, hueter = false): string[] {
  let pool = KARTEN.filter(k => k.region === region && k.id !== kern).map(k => k.id);
  // kleine Regionen (Finsterwald: 10 Wesen) leihen sich Karten aus den Nachbarregionen
  if (pool.length < 2 * DECK_KARTEN)
    pool = [...pool, ...KARTEN.filter(k => NACHBARN[region]?.includes(k.region) && k.id !== kern).map(k => k.id)];
  if (hueter) return besteDeck(pool);
  const rnd = zufallAus(`gegner:${kern}`);
  const gemischt = pool.map(id => ({ id, r: rnd() })).sort((a, b) => a.r - b.r).map(x => x.id);
  // nicht die stärksten, sondern eine Auswahl: sonst wären alle Wesen gleich schwer
  const out = kern ? [kern] : [];
  let sterne = out.reduce((n, id) => n + (karteMit(id)?.sterne ?? 0), 0);
  for (const id of gemischt) {
    if (out.length >= DECK_KARTEN) break;
    const st = karteMit(id)!.sterne;
    if (sterne + st + (DECK_KARTEN - out.length - 1) > DECK_STERNE) continue;
    out.push(id); sterne += st;
  }
  return out;
}

/** Kampfkraft einer Karte: Schnitt ihrer drei besten Werte (man legt sie meist dort, wo sie stark ist); Legende +2. */
export function kampfKraft(id: string, legende = false): number {
  const k = karteMit(id);
  if (!k) return 0;
  const w = [k.werte.phy, k.werte.mag, k.werte.int, k.werte.elu, k.werte.soc].sort((a, b) => b - a);
  return (w[0] + w[1] + w[2]) / 3 + (legende ? 2 : 0);
}

export const deckKraft = (ids: string[], legende?: string) => ids.reduce((n, id) => n + kampfKraft(id, id === legende), 0);

/** Wie stark das Gegnerdeck im Vergleich zum eigenen ist: 1 deutlich schwächer … 3 ebenbürtig … 5 deutlich stärker. */
export function gegnerStufe(gegner: string[], eigen: string[], legende?: string): 1 | 2 | 3 | 4 | 5 {
  const r = deckKraft(gegner, legende) / Math.max(1, deckKraft(eigen));
  return r < 0.85 ? 1 : r < 0.95 ? 2 : r <= 1.05 ? 3 : r <= 1.2 ? 4 : 5;
}
