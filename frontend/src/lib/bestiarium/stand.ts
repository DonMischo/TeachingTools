/**
 * Sammelstand des Bestiariums (je Person im Browser, über useGemerkt).
 * Kartenstufen: Gerücht (Spur gehört) → Getroffen (Begegnung gewonnen) → Studiert (zwei Fragen zur Wiki-Seite).
 * Stufen steigen nur, nie zurück.
 */
import { KARTEN, type Begegnung, type Karte } from "./daten";

export type Stufe = "geruecht" | "getroffen" | "studiert";
const RANG: Record<Stufe, number> = { geruecht: 1, getroffen: 2, studiert: 3 };

export interface Stand {
  v: 1;
  karten: Record<string, Stufe>;
  /** gesammelte Gegenstände (Kennungen aus GEGENSTAENDE), mehrfach möglich */
  tasche: string[];
  /** schon aufgehobene Gegenstände auf der Karte: "<region>:<nr>" */
  aufgehoben: string[];
  /** Kapitel, in dem man gerade ist */
  region: string;
  /** Lexis Auftrag schon gehört */
  intro?: boolean;
  /** Startkarten schon bekommen */
  startkarten?: boolean;
  /** eigenes Duell-Deck (12 Karten, höchstens 24 Sterne); fehlt es, baut das Spiel eins */
  deck?: string[];
  /** Regionen, deren Hüter besiegt ist */
  hueter?: string[];
  /** Karte, auf der man gerade steht, wenn es nicht die Regionskarte ist: Hauptstadt oder ein Innenraum */
  ort?: string;
  /** Regionen, deren Teleportstein man berührt hat */
  steine?: string[];
  /** Taler: für gewonnene Duelle und verkaufte Fundstücke */
  taler?: number;
  /** angelegte Ausrüstung (höchstens drei Stücke aus der Tasche) */
  ausruestung?: string[];
  /** Begleiter: ein gesammeltes Wesen, das mitläuft und Gegenstände holt */
  begleiter?: string;
  /** wo man zuletzt stand (Feld auf der Karte `ort`): Nach dem Neuladen geht es dort weiter */
  platz?: { ort: string; p: [number, number] };
  /** gewonnene Duelle (für mehr Sterne im Deck) */
  siege?: number;
  /** Taler, die die Mimik einem abgenommen hat und in ihrer Truhe hortet */
  mimikSchatz?: number;
  /** geöffnete Truhen: "<ort>:<nr>" */
  truhen?: string[];
}

/** Neue Spielerinnen und Spieler beginnen bei Lexi in der Großen Bibliothek der Hauptstadt; das erste Kapitel ist das Dorf. */
export const START_ORT = "city-bibliothek0";
export const leererStand = (): Stand => ({ v: 1, karten: {}, tasche: [], aufgehoben: [], region: "village", ort: START_ORT });

export const stufe = (s: Stand, id: string): Stufe | undefined => s.karten[id];

export function mitStufe(s: Stand, id: string, neu: Stufe): Stand {
  const alt = s.karten[id];
  if (alt && RANG[alt] >= RANG[neu]) return s;
  return { ...s, karten: { ...s.karten, [id]: neu } };
}

export function aufheben(s: Stand, schluessel: string, gegenstand: string): Stand {
  if (s.aufgehoben.includes(schluessel)) return s;
  return { ...s, aufgehoben: [...s.aufgehoben, schluessel], tasche: [...s.tasche, gegenstand] };
}

/** Gibt einen Gegenstand ab; ohne ihn in der Tasche bleibt alles, wie es war. */
export function abgeben(s: Stand, gegenstand: string): Stand {
  const i = s.tasche.indexOf(gegenstand);
  if (i < 0) return s;
  return { ...s, tasche: [...s.tasche.slice(0, i), ...s.tasche.slice(i + 1)] };
}

export type Art = Exclude<Begegnung, "by_alignment_roll">;

/**
 * Wie läuft die Begegnung? Heilige Wesen: Gespräch, legendäre: Duell mit Karten.
 * Wechselnde Gesinnung wird gewürfelt: ab +2 Hilfe, −1 bis +1 Rätsel, ab −2 Duell.
 */
export function begegnungsArt(k: Karte, zufall: () => number = Math.random): Art {
  if (k.begegnung !== "by_alignment_roll") return k.begegnung;
  const [lo, hi] = k.aliSpanne ?? [k.ali, k.ali];
  const ali = lo + Math.floor(zufall() * (hi - lo + 1));
  return ali >= 2 ? "help" : ali <= -2 ? "duel" : "riddle";
}

/** Sehr scheue Wesen (Tarnung 8–9) zeigen sich erst als Rascheln. */
export const versteckt = (k: Karte) => k.werte.elu >= 8;

export function zaehlen(s: Stand, region?: string) {
  const ks = region ? KARTEN.filter(k => k.region === region) : KARTEN;
  let geruecht = 0, getroffen = 0, studiert = 0;
  for (const k of ks) {
    const st = s.karten[k.id];
    if (st === "geruecht") geruecht++;
    else if (st === "getroffen") getroffen++;
    else if (st === "studiert") studiert++;
  }
  return { gesamt: ks.length, geruecht: geruecht, getroffen: getroffen + studiert, studiert };
}

/** Mischt Antworten reproduzierbar; liefert die Reihenfolge und die Stelle der richtigen (vorher Index 0). */
export function mischen<T>(xs: T[], zufall: () => number = Math.random): { liste: T[]; richtig: number } {
  const idx = xs.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return { liste: idx.map(i => xs[i]), richtig: idx.indexOf(0) };
}

/**
 * Wie weit ein Begleiter Gegenstände holt (in Feldern): je seltener das Wesen, desto weiter.
 * Ein Stern 2, zwei Sterne 3,2, drei Sterne 4,5; legendäre Wesen 6.
 */
export function begleiterRadius(k: Karte): number {
  if (k.begegnung === "legendary_duel") return 6;
  return [2, 3.2, 4.5][k.sterne - 1] ?? 2;
}

/** Wählt ein gesammeltes Wesen als Begleiter (noch einmal gewählt: es bleibt zu Hause). */
export function begleiterWaehlen(s: Stand, id: string): Stand {
  if (s.begleiter === id) return { ...s, begleiter: undefined };
  const st = s.karten[id];
  return st === "getroffen" || st === "studiert" ? { ...s, begleiter: id } : s;
}
