/**
 * Duell zweier Spielender in einer Sitzung (Server: api/routers/bestiarium.py, »Duelle gegeneinander«).
 *
 * Der Server reicht nur weiter: Saat, beide Decks und die Züge in ihrer Reihenfolge. Beide Browser bauen daraus dasselbe
 * Duell. Im Duell ist Seite a Seite 0 und Seite b Seite 1 (»kanonisch«). Jeder Browser spielt aber auf seiner eigenen Ansicht,
 * in der er selbst Seite 0 ist: Seite b spiegelt das Startduell einmal. Danach gehen die Regeln auf beiden Ansichten gleich,
 * denn ein Zug nennt keine Seite (er gilt für die, die am Zug ist) und die Orte stehen in beiden Ansichten gleich.
 * Damit das stimmt, hat ein Duell unter Menschen weder Ausrüstung (nur Seite 0) noch Legende (nur Seite 1), und die
 * Passregel gilt für beide Seiten (Duell.pvp).
 */
import { legen, neuesDuell, passen, wuerfleRegeln, type Duell, type Rundenbild, type SeiteNr, type Zug } from "./duell";
import { stufeNr } from "./stufen";
import { zufallAus } from "./welt";

/** Ein Zug, wie ihn der Server speichert: `von` ist die kanonische Seite (0 = a, 1 = b) */
export interface FernZug { von: SeiteNr; art: "legen" | "passen" | "aufgeben"; karte?: string; ort?: number; kniff?: { von: number; i: number; nach: number } }
export interface FernDeck { karten: string[]; studiert: string[] }

/** Das Startduell in kanonischer Form. Plätze je Ort und Handgröße: die der kleineren Stufe, für beide gleich. */
export function startDuell(saat: number, decks: [FernDeck, FernDeck], stufen: [number, number]): Duell {
  const z = zufallAus(`spielerduell:${saat}`);   // gleiche Zufallsfolge in beiden Browsern
  const s0 = stufeNr(stufen[0]), s1 = stufeNr(stufen[1]);
  const pr = Math.min(s0.proOrt, s1.proOrt), hand = Math.min(s0.hand, s1.hand);
  const neu = neuesDuell(decks[0].karten, decks[1].karten, z, {
    studiert: decks[0].studiert, studiertGegner: decks[1].studiert, proOrt: [pr, pr], handZiel: [hand, hand], pvp: true,
  });
  return { ...neu, regeln: wuerfleRegeln(neu.orte, z) };
}

const tausch = <T,>(p: [T, T] | undefined): [T, T] | undefined => (p ? [p[1], p[0]] : undefined);
const anders = (s: SeiteNr): SeiteNr => (1 - s) as SeiteNr;
const andersOder = (s: SeiteNr | -1): SeiteNr | -1 => (s === -1 ? -1 : anders(s));

/** Dasselbe Duell von der anderen Seite gesehen: Seite 0 und 1 tauschen überall die Plätze. */
export function spiegeln(d: Duell): Duell {
  const letzte: Rundenbild | undefined = d.letzte && {
    ...d.letzte, sieger: andersOder(d.letzte.sieger), orte: d.letzte.orte.map(andersOder),
    feld: d.letzte.feld.map(([a, b]) => [b, a]) as Rundenbild["feld"],
    summen: d.letzte.summen.map(([a, b]) => [b, a] as [number, number]),
  };
  const aus: Duell = {
    ...d,
    seiten: [d.seiten[1], d.seiten[0]],
    feld: d.feld.map(([a, b]) => [b, a]) as Duell["feld"],
    amZug: anders(d.amZug), begonnen: anders(d.begonnen),
    rundenSieger: d.rundenSieger.map(andersOder),
    studiert: d.studiertGegner, studiertGegner: d.studiert,
    proOrt: tausch(d.proOrt), handZiel: tausch(d.handZiel), heimSeite: tausch(d.heimSeite), gezogen: tausch(d.gezogen),
    letzte,
    ende: d.ende === "sieg0" ? "sieg1" : d.ende === "sieg1" ? "sieg0" : d.ende,
    log: d.log.map(e => e.art === "runde" ? { ...e, sieger: andersOder(e.sieger), orte: e.orte.map(andersOder) } : { ...e, seite: anders(e.seite) }),
  };
  // Felder, die es im Original nicht gab, auch hier weglassen (damit ein Spiegel des Spiegels gleich dem Original ist)
  for (const k of ["studiert", "studiertGegner", "proOrt", "handZiel", "heimSeite", "gezogen", "letzte", "ende"] as const) if (aus[k] === undefined) delete aus[k];
  return aus;
}

/** Die Ansicht einer Seite: Wer spielt, ist darin immer Seite 0 */
export const ansicht = (kanonisch: Duell, seite: SeiteNr): Duell => (seite === 0 ? kanonisch : spiegeln(kanonisch));

/** Ein Zug aus der Liste in der eigenen Ansicht. Stimmt die Seite nicht mit der überein, die am Zug ist, laufen die Browser auseinander. */
export function zugAnwenden(d: Duell, z: FernZug, meineSeite: SeiteNr): Duell {
  const wer: SeiteNr = z.von === meineSeite ? 0 : 1;
  if (d.ende || d.amZug !== wer) throw new Error("Zug passt nicht zum Stand");
  if (z.art === "passen") return passen(d);
  if (z.art === "legen" && z.karte && z.ort !== undefined) return legen(d, { karte: z.karte, ort: z.ort, kniff: z.kniff } as Zug);
  throw new Error("Unbekannter Zug");
}

/** Aufgabe: Wer aufgibt, verliert (in der eigenen Ansicht) */
export const aufgabe = (z: FernZug, meineSeite: SeiteNr): "sieg0" | "sieg1" => (z.von === meineSeite ? "sieg1" : "sieg0");

/** Ergebnis der eigenen Ansicht in kanonischer Form (für den Server) und zurück: Für Seite 1 tauschen Sieg und Niederlage */
export const kanonischesErgebnis = (e: "sieg0" | "sieg1" | "remis", meineSeite: SeiteNr): "sieg0" | "sieg1" | "remis" =>
  meineSeite === 0 || e === "remis" ? e : e === "sieg0" ? "sieg1" : "sieg0";
