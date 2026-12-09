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

/** Höchstens so viele Sterne mehr als am Anfang */
export const STERNE_MEHR = 16;

/**
 * Wie viele Sterne das eigene Deck haben darf. Am Anfang 24; mehr gibt es für Fortschritt:
 * +2 je besiegtem Hüter, +1 je 5 gewonnenen Duellen, +1 je 6 studierten Karten, +1 je 20 gesammelten Karten.
 * `teile` zeigt, woher die Sterne kommen und wie weit es bis zum nächsten ist.
 */
export function deckSterne(s: Stand): { max: number; teile: { art: "hueter" | "siege" | "studiert" | "gesammelt"; sterne: number; hat: number; je: number }[] } {
  const stufen = Object.values(s.karten);
  const gesammelt = stufen.filter(x => x === "getroffen" || x === "studiert").length;
  const studiert = stufen.filter(x => x === "studiert").length;
  const teile = [
    { art: "hueter" as const, sterne: 2 * (s.hueter?.length ?? 0), hat: s.hueter?.length ?? 0, je: 1 },
    { art: "siege" as const, sterne: Math.floor((s.siege ?? 0) / 5), hat: s.siege ?? 0, je: 5 },
    { art: "studiert" as const, sterne: Math.floor(studiert / 6), hat: studiert, je: 6 },
    { art: "gesammelt" as const, sterne: Math.floor(gesammelt / 20), hat: gesammelt, je: 20 },
  ];
  return { max: DECK_STERNE + Math.min(STERNE_MEHR, teile.reduce((n, t) => n + t.sterne, 0)), teile };
}

/** Stärkstes gültiges Deck aus einer Auswahl (gierig nach Kraft, Sterne im Rahmen); `muss` kommt sicher hinein. */
export function besteDeck(ids: string[], muss?: string, sterneMax = DECK_STERNE): string[] {
  const ks = ids.map(karteMit).filter((k): k is Karte => !!k).sort((a, b) => kraft(b) / b.sterne - kraft(a) / a.sterne || a.id.localeCompare(b.id));
  const out: Karte[] = muss && karteMit(muss) ? [karteMit(muss)!] : [];
  let sterne = out.reduce((n, k) => n + k.sterne, 0);
  for (const k of ks) {
    if (out.length >= DECK_KARTEN) break;
    if (out.includes(k)) continue;
    const rest = DECK_KARTEN - out.length - 1; // jede weitere Karte braucht mindestens einen Stern
    if (sterne + k.sterne + rest > sterneMax) continue;
    out.push(k); sterne += k.sterne;
  }
  // Übrige Sterne nutzen: schwache Karten gegen stärkere tauschen, solange die Sterne reichen (bester Zugewinn zuerst)
  for (let runde = 0; runde < 40 && out.length === DECK_KARTEN; runde++) {
    let best: { raus: number; rein: Karte; gewinn: number } | null = null;
    for (const rein of ks) {
      if (out.includes(rein)) continue;
      out.forEach((alt, i) => {
        if (alt.id === muss || sterne - alt.sterne + rein.sterne > sterneMax) return;
        const gewinn = kraft(rein) - kraft(alt);
        if (gewinn > 0 && (!best || gewinn > best.gewinn)) best = { raus: i, rein, gewinn };
      });
    }
    if (!best) break;
    const tausch: { raus: number; rein: Karte } = best;
    sterne += tausch.rein.sterne - out[tausch.raus].sterne;
    out[tausch.raus] = tausch.rein;
  }
  return out.map(k => k.id);
}

/** Das Deck, mit dem man spielt: das eigene, wenn es gültig und vollständig besessen ist, sonst das beste. */
export function aktuellesDeck(s: Stand): string[] | null {
  const eigen = new Set(eigeneKarten(s));
  const max = deckSterne(s).max;
  if (s.deck && deckGueltig(s.deck, max) && s.deck.every(id => eigen.has(id))) return s.deck;
  const d = besteDeck([...eigen], undefined, max);
  return deckGueltig(d, max) ? d : null;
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
