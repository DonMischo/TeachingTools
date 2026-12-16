/**
 * Decks fürs Duell: Startkarten (12 einfache, die im Buch geblieben sind), ein automatisch gebautes Deck
 * aus der eigenen Sammlung und die Decks der Gegner (Wesen der Region, Hüter mit den stärksten Karten).
 */
import { KARTEN, karteMit, SPIELBARE_REGIONEN, type Karte, type Wert } from "./daten";
import { DECK_KARTEN, DECK_STERNE, deckGueltig } from "./duell";
import { dreiMax, GEBIET_STUFE, kartenLimit, sterneMax, stufeFuerKarten, stufeNr, stufeVon } from "./stufen";
import type { Stand } from "./stand";
import { NACHBARN, zufallAus } from "./welt";

const kraft = (k: Karte) => k.werte.phy + k.werte.mag + k.werte.int + k.werte.elu + k.werte.soc;

/** 12 Ein-Stern-Karten der Region, je Klasse reihum, keine Duell-Wesen (die will man selbst gewinnen). */
export function startkarten(region: string): string[] {
  const pool = KARTEN.filter(k => (k.herkunft ?? k.region) === region && k.sterne === 1 && k.begegnung !== "duel" && k.begegnung !== "legendary_duel")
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

/** Wie viele Karten das Deck höchstens hat: das Limit (zwölf plus besiegte Leute, im Band der Stufe), aber nie mehr, als man besitzt; mindestens zwölf */
export function kartenFuer(s: Stand): number {
  return Math.max(DECK_KARTEN, Math.min(kartenLimit(s), eigeneKarten(s).length));
}

/** Kleinstes erlaubtes Deck: der Beginn des Bandes der eigenen Stufe (Lehrling 12, Geselle 18 …), aber nie mehr, als man besitzt */
export const deckMin = (s: Stand): number => Math.max(DECK_KARTEN, Math.min(stufeVon(s).karten, eigeneKarten(s).length));

/** Stärkstes gültiges Deck aus einer Auswahl (gierig nach Kraft, Sterne im Rahmen); `muss` kommt sicher hinein. `wert`: wie gut eine Karte ist (sonst ihre Kraft) */
export function besteDeck(ids: string[], muss?: string, sterneMax = DECK_STERNE, karten = DECK_KARTEN, drei = Infinity, wert: (k: Karte) => number = kraft): string[] {
  const ks = ids.map(karteMit).filter((k): k is Karte => !!k).sort((a, b) => wert(b) / b.sterne - wert(a) / a.sterne || a.id.localeCompare(b.id));
  const out: Karte[] = muss && karteMit(muss) ? [karteMit(muss)!] : [];
  let sterne = out.reduce((n, k) => n + k.sterne, 0);
  const dreier = () => out.filter(k => k.sterne === 3).length;
  for (const k of ks) {
    if (out.length >= karten) break;
    if (out.includes(k)) continue;
    const rest = karten - out.length - 1; // jede weitere Karte braucht mindestens einen Stern
    if (sterne + k.sterne + rest > sterneMax) continue;
    if (k.sterne === 3 && dreier() >= drei) continue;   // Dreisterne-Plätze sind begrenzt
    out.push(k); sterne += k.sterne;
  }
  // Übrige Sterne nutzen: schwache Karten gegen stärkere tauschen, solange die Sterne reichen (bester Zugewinn zuerst)
  for (let runde = 0; runde < 80 && out.length === karten; runde++) {
    let best: { raus: number; rein: Karte; gewinn: number } | null = null;
    for (const rein of ks) {
      if (out.includes(rein)) continue;
      out.forEach((alt, i) => {
        if (alt.id === muss || sterne - alt.sterne + rein.sterne > sterneMax) return;
        if (rein.sterne === 3 && alt.sterne !== 3 && dreier() >= drei) return;
        const gewinn = wert(rein) - wert(alt);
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

/** Passt ein selbst gebautes Deck? Zwölf Karten bis zum Kartenlimit, alle im Besitz, Sterne im Rahmen seiner Größe. */
export function eigenesDeckGueltig(s: Stand, deck: string[] | undefined): boolean {
  if (!deck || deck.length < deckMin(s) || deck.length > kartenFuer(s)) return false;
  const eigen = new Set(eigeneKarten(s));
  return deckGueltig(deck, sterneMax(s, deck.length), deck.length, dreiMax(s)) && deck.every(id => eigen.has(id));
}

/**
 * Das Deck, mit dem man spielt: das eigene, wenn es gültig ist (es darf kleiner sein als das Limit: Ein höheres Limit macht ein
 * gebautes Deck nicht ungültig), sonst das beste in voller Größe.
 */
export function aktuellesDeck(s: Stand): string[] | null {
  if (s.deck && eigenesDeckGueltig(s, s.deck)) return s.deck;
  const karten = kartenFuer(s);
  const max = sterneMax(s, karten);
  const d = besteDeck(eigeneKarten(s), undefined, max, karten, dreiMax(s));
  return deckGueltig(d, max, karten, dreiMax(s)) ? d : null;
}

/**
 * Faires Duell: Beide Seiten bringen gleich viele Karten mit, außer der Gegner steht eine Stufe höher (dann hat er wenige mehr,
 * siehe gegnerKarten). Bringt der Gegner weniger Karten mit als dein Deck hat, wählst du nur so viele aus. `frei`: so viele
 * eigene Karten stehen überhaupt zur Wahl (im Verlies fehlen die verbrauchten).
 */
export function duellGroesse(deckKarten: number, gegnerKarten: number, frei = Infinity): number {
  return Math.max(1, Math.min(deckKarten, gegnerKarten, frei));
}

/** Passt eine Aufstellung für ein Duell mit `n` Karten? Alle im Besitz, keine gesperrt, Sterne im Rahmen dieser Größe. */
export function aufstellungGueltig(s: Stand, ids: string[], n: number, gesperrt: readonly string[] = []): boolean {
  const eigen = new Set(eigeneKarten(s));
  return deckGueltig(ids, sterneMax(s, n), n, dreiMax(s)) && ids.every(id => eigen.has(id) && !gesperrt.includes(id));
}

/**
 * Vorschlag für die Aufstellung mit `n` Karten: zuerst die Karten aus `aus` (eine Vorlage oder das eigene Deck) in ihrer
 * Reihenfolge der Kampfkraft, dann die besten übrigen. Gesperrte Karten bleiben draußen; die Sterne bleiben im Rahmen.
 */
export function aufstellung(s: Stand, n: number, aus?: string[], gesperrt: readonly string[] = []): string[] | null {
  const frei = eigeneKarten(s).filter(id => !gesperrt.includes(id));
  const max = sterneMax(s, n), drei = dreiMax(s);
  const basis = (aus ?? aktuellesDeck(s) ?? []).filter(id => frei.includes(id));
  if (basis.length === n && deckGueltig(basis, max, n, drei)) return basis;
  // die stärksten aus der Vorlage zuerst, dann auffüllen
  const ausVorlage = besteDeck(basis, undefined, max, Math.min(n, basis.length), drei);
  let d = ausVorlage;
  if (d.length < n || !deckGueltig(d, max, n, drei)) {
    const rest = frei.filter(id => !d.includes(id)).map(karteMit).filter((k): k is Karte => !!k).sort((a, b) => kampfKraft(b.id) / b.sterne - kampfKraft(a.id) / a.sterne || a.id.localeCompare(b.id));
    d = [...d];
    let sterne = d.reduce((x, id) => x + (karteMit(id)?.sterne ?? 0), 0);
    for (const k of rest) {
      if (d.length >= n) break;
      if (sterne + k.sterne + (n - d.length - 1) > max) continue;
      if (k.sterne === 3 && d.filter(x => karteMit(x)?.sterne === 3).length >= drei) continue;
      d.push(k.id); sterne += k.sterne;
    }
  }
  if (deckGueltig(d, max, n, drei)) return d;
  const best = besteDeck(frei, undefined, max, n, drei);
  return deckGueltig(best, max, n, drei) ? best : null;
}

/** Kleinstes Deck eines Gegners: Schwache Wesen am Anfang spielen mit nur acht bis elf Karten */
export const MIN_GEGNER_KARTEN = 8;

/** Mehr Karten als du darf ein Gegner höchstens bringen: je Stufe Unterschied zwei, insgesamt höchstens vier (Fairness) */
export const MEHR_KARTEN_JE_STUFE = 2, MEHR_KARTEN_MAX = 4;

/**
 * Wie viele Karten das Deck eines Gegners der Stufe `rang` hat. Auf gleicher oder niedrigerer Stufe bringt er so viele mit wie du,
 * höchstens aber das größte Deck seiner eigenen Stufe (ein Lehrling nie mehr als 18). Ein Gegner auf höherer Stufe bringt wenige
 * Karten mehr mit als du (2 je Stufe Unterschied, höchstens 4), damit sich Duelle über die Stufen fair anfühlen.
 * Ohne `eigeneKarten` gilt die Grundgröße der Stufe. `meineStufe`: deine Stufe (sonst aus der Kartenzahl geschätzt).
 */
export function gegnerKarten(rang: number, eigeneKarten?: number, meineStufe?: number): number {
  const seine = stufeNr(rang);
  if (eigeneKarten === undefined) return seine.karten;
  const meine = meineStufe ? stufeNr(meineStufe) : stufeFuerKarten(eigeneKarten);
  // Wer eine Stufe hat, bringt mindestens das Deck seiner Stufe mit (ein Meister nie unter 24 Karten), höchstens das größte seiner Stufe.
  if (seine.nr <= meine.nr) return Math.min(seine.kartenMax, Math.max(seine.karten, eigeneKarten));
  return Math.min(seine.kartenMax, Math.max(seine.karten, eigeneKarten + Math.min(MEHR_KARTEN_MAX, MEHR_KARTEN_JE_STUFE * (seine.nr - meine.nr))));
}

/** Sterne je Karte im Deck eines Hüters (dazu HUETER_PLUS) und eines wilden Wesens nach seiner Stufe */
export const TRAINER_STERNE = [1.8, 2.25, 2.5, 2.75, 3];
/**
 * Trainer und Arena-Meister wählen ihre Karten wie eine Spielerin ihrer Stufe: so viele Sterne je Karte und so viele Dreisterne-Karten,
 * wie die Stufe erlaubt (stufen.ts; trainerSterne, trainerDrei), die leichteren einer Stufe etwas weniger. TRAINER_PLUS ist das Plus des
 * stärksten Trainers einer Stufe in Sternen je Karte: Es misst die gut ausgerüstete Spielerin (trainerAusruestung mit `schwere` 1, für Hüter).
 */
export const TRAINER_PLUS = [0.1, 0.14, 0.18, 0.22, 0.25];
/** Ein Stern mehr je Karte ist im Schnitt so viel Kampfkraft wert (Prozent): Zweisterne 6,2 gegen Einsterne 5,1 und Dreisterne 7,5 */
export const STERN_PROZENT = 19;
/** Ausrüstung der Trainer und Arena-Meister: Prozent auf ihre Deckkraft, wie die einer Spielerin ihrer Stufe */
export const TRAINER_AUSRUESTUNG = [4, 8, 14, 20, 26];
/**
 * Ausrüstung eines Trainers in Prozent: nach Stufe, dazu sein Plus innerhalb der Stufe (`schwere` 0 … 1) und der Zuschlag aus Siegesserie
 * und schwerem Modus (in Sternen je Karte, wie sterneZuschlag), beides in Prozent umgerechnet.
 */
export const trainerAusruestung = (rang: number, schwere = 0, zuschlag = 0): number =>
  TRAINER_AUSRUESTUNG[stufeNr(rang).nr - 1] + Math.round((TRAINER_PLUS[stufeNr(rang).nr - 1] * schwere + zuschlag) * STERN_PROZENT);
const BASIS = SPIELBARE_REGIONEN.filter(r => !r.startsWith("village_"));
/**
 * Wie schwer ein Trainer innerhalb seiner Stufe ist (0 … 1): Je Stufe gibt es drei oder vier Gebiete, im ersten sind die Leute am leichtesten,
 * im letzten am schwersten. Wer eine Stufe über seinem Gebiet steht, ist der schwerste, wer darunter steht, der leichteste.
 * Hauptstadt und Kulturdörfer liegen in der Mitte.
 */
export function trainerSchwere(regionRoh: string, rang: number): number {
  const i = BASIS.indexOf(regionRoh as (typeof BASIS)[number]);
  if (i < 0) return 0.5;
  const gebiet = GEBIET_STUFE[regionRoh] ?? 5;
  const nr = stufeNr(rang).nr;
  if (nr !== gebiet) return nr > gebiet ? 1 : 0;
  // innerhalb der Stufe in der Reihenfolge der Gebiete von leicht nach schwer; die Unterwelt (nur durch den Ritualkreis) ist immer die schwerste
  const gleich = BASIS.filter(r => (GEBIET_STUFE[r] ?? 5) === gebiet).sort((a, b) => Number(a === "underworld") - Number(b === "underworld"));
  const platz = gleich.length > 1 ? gleich.indexOf(regionRoh as (typeof BASIS)[number]) / (gleich.length - 1) : 1;
  // Auf Stufe 5 gibt es keine leichten Gegner mehr: Dreisterne-Karten sind dort unbegrenzt, ein Deck ohne sie bliebe zu weit hinter der Spielerin
  return nr === 5 ? 0.5 + platz / 2 : platz;
}
/** So viele Sterne je Karte liegt der leichteste Trainer einer Stufe unter der Obergrenze der Stufe */
export const TRAINER_ABZUG = 0.1;
/**
 * Sterne je Karte im Deck eines Trainers: die Obergrenze seiner Stufe (wie die Spielerin), der leichteste (`schwere` 0) etwas darunter.
 * Ohne `schwere`: der stärkste.
 */
export const trainerSterne = (rang: number, schwere = 1): number => stufeNr(rang).sterneSchnitt - TRAINER_ABZUG * (1 - schwere);
/**
 * Dreisterne-Karten im Deck eines Trainers: so viele, wie die Spielerin seiner Stufe haben darf, für die leichteren anteilig weniger
 * (Geselle: 0 bis 3). Erzmeister dürfen beliebig viele, die stärksten spielen dann nur Dreisterne.
 */
export function trainerDrei(rang: number, schwere = 1, karten = stufeNr(rang).karten): number {
  const max = stufeNr(rang).dreiMax;
  return Math.round(Math.max(0, Math.min(1, schwere)) * (Number.isFinite(max) ? max : karten));
}
/**
 * Ausrüstung eines Trainers oder Arena-Meisters im Duell: die einer Spielerin seiner Stufe, dazu sein Plus innerhalb der Stufe (`schwere`
 * 0 … 1, bis zu doppelt TRAINER_PLUS Sterne je Karte) und der Zuschlag aus Siegesserie und schwerem Modus, beides in Prozent umgerechnet.
 * Zusammen mit den Sternen und Dreisterne-Karten seines Decks (trainerSterne, trainerDrei) liegt er so um eine Spielerin seiner Stufe herum:
 * die leichtesten knapp darunter, die schwersten knapp darüber.
 */
export const trainerGegnerAusruestung = (rang: number, zuschlag = 0, schwere = 1): number =>
  TRAINER_AUSRUESTUNG[stufeNr(rang).nr - 1] + Math.round((2 * TRAINER_PLUS[stufeNr(rang).nr - 1] * schwere + zuschlag) * STERN_PROZENT);
/** Hüter spielen mit etwas stärkeren Karten als die Trainer ihrer Stufe */
export const HUETER_PLUS = 0.3;
/**
 * Ein Hüter (auch die Stufenprüfung), der über der Spielerin steht, behält seinen Rang (Duellregeln, Ablehnen), ist aber schwächer
 * aufgestellt: so viele Karten wie sie, Sterne, Dreisterne-Karten und Ausrüstung der Stufe darunter, und er hat nicht alles studiert.
 * Sonst war er kaum zu schlagen. `stufe`: nach welcher Stufe sein Deck gebaut wird.
 */
export function hueterMass(rang: number, meineStufe?: number): { darueber: boolean; stufe: number } {
  const darueber = meineStufe !== undefined && stufeNr(rang).nr > stufeNr(meineStufe).nr;
  return { darueber, stufe: stufeNr(rang).nr - (darueber ? 1 : 0) };
}
/** Die Hauptstadt hat keine eigenen Wesen: Ihre Trainer spielen mit Karten aus dem Dorf und seinen Nachbarn */
const KARTEN_REGION: Record<string, string> = { city: "village" };

/**
 * Deck eines Gegners der Stufe `rang` (1 Lehrling … 5 Erzmeister): so viele Karten wie die Stufe, 2 Sterne je Karte. Ein Wesen, das zum
 * Duell fordert: es selbst und Karten seiner Region (gemischt nach festem Zufall, damit jede Revanche gleich ist). Hüter: die
 * stärksten Karten. `fokus`: Trainer bevorzugen Karten mit hohem Wert in diesem Bereich.
 */
export function gegnerDeck(regionRoh: string, kern: string | null, hueter = false, rang = 1, fokus?: Wert, eigeneKarten?: number, maxKarten?: number, meineStufe?: number, zuschlag = 0, schwere = 1): string[] {
  const region = KARTEN_REGION[regionRoh] ?? regionRoh;
  // schwache Wesen am Anfang haben weniger als zwölf Karten (maxKarten, höchstens MIN_GEGNER_KARTEN abwärts)
  const mass = hueterMass(rang, meineStufe);
  const groesse = hueter && mass.darueber && eigeneKarten !== undefined ? eigeneKarten : gegnerKarten(rang, eigeneKarten, meineStufe);
  const karten = Math.max(MIN_GEGNER_KARTEN, Math.min(groesse, maxKarten ?? Infinity));
  // Trainer (kein Wesen als Kern, kein Hüter): Ihre Karten werden mit der Stufe stärker
  // Sterne je Karte: Trainer nach ihrer Stufe, Hüter etwas darüber, wilde Wesen zwei; dazu der Zuschlag (Siegesserie, schwerer Modus), höchstens drei
  // (wilde Wesen wie ein Trainer ihrer Stufe, aber ohne studierte Karten: Das Studieren und die Ausrüstung bleiben Trainern, Hütern und dir)
  const trainer = !kern && !hueter;
  // Wilde Wesen (mit Kern) bauen ihr Deck wie ein Trainer ihrer Stufe (Sterne und Dreisterne nach trainerSterne, trainerDrei), nur ohne
  // studierte Karten und Ausrüstung; der Zuschlag aus Siegesserie und schwerem Modus geht bei ihnen in die Sterne.
  const wild = !!kern && !hueter;
  const basis = hueter ? TRAINER_STERNE[mass.stufe - 1] + HUETER_PLUS : trainer || wild ? trainerSterne(rang, schwere) : TRAINER_STERNE[stufeNr(rang).nr - 1];
  // Dreisterne-Plätze wie bei der Spielerin nach der Stufe (Hüter zwei mehr, Trainer je nach `schwere` bis zur Grenze der Stufe)
  // (der Zuschlag aus Siegesserie und schwerem Modus öffnet je 0,25 Sterne einen weiteren Dreisterne-Platz; Trainern gibt er Ausrüstung)
  const extraDrei = trainer ? 0 : Math.round(zuschlag * 4);
  const dreiLimit = trainer ? trainerDrei(rang, schwere, karten) : wild ? trainerDrei(rang, schwere, karten) + extraDrei : (hueter ? stufeNr(mass.stufe).dreiMax + 2 : stufeNr(rang).dreiMax) + extraDrei;
  const drei = Math.min(dreiLimit, karten);
  // mehr als die erlaubten Dreisterne und lauter Zweisterne sind nicht möglich: Das Budget kann nie darüber liegen
  const budget = Math.min(Math.round(karten * Math.min(3, basis + (trainer ? 0 : zuschlag))), 3 * drei + 2 * (karten - drei));
  const eigene = KARTEN.filter(k => (k.region === region || k.herkunft === region) && k.id !== kern).map(k => k.id);
  const nachbarn = [...new Set([...eigene, ...KARTEN.filter(k => NACHBARN[region]?.includes(k.herkunft ?? k.region) && k.id !== kern).map(k => k.id)])];
  const alle = [...new Set([...nachbarn, ...KARTEN.filter(k => k.id !== kern && (SPIELBARE_REGIONEN as readonly string[]).includes(k.region)).map(k => k.id)])];
  // Wie viele Sterne kann ein Deck aus diesem Pool höchstens erreichen (Dreisterne-Plätze beachtet)?
  const erreichbar = (ids: string[]) => {
    const st = ids.map(id => karteMit(id)?.sterne ?? 0).sort((a, b) => b - a);
    let drei = 0, n = 0, summe = 0;
    for (const s of st) {
      if (n >= karten) break;
      if (s === 3 && drei >= dreiLimit) continue;
      if (s === 3) drei++;
      summe += s; n++;
    }
    return summe;
  };
  // Alle spielen mit dem, was ihre Stufe verlangt: Gibt ihre Region das Sternebudget nicht her (das Moor hat keine Dreisterne),
  // leihen sie sich Karten aus den Nachbarregionen und zuletzt aus allen, sonst wäre ein Meister im Moor schwächer als ein Lehrling im Dorf.
  const taugt = (p: string[]) => p.length >= karten + 2 && erreichbar(p) >= budget * 0.9;
  const pool = taugt(eigene) ? eigene : taugt(nachbarn) ? nachbarn : alle;
  // Hüter: die stärksten Karten; mit Schwerpunkt zählt der Wert dort mit (jeder Hüter setzt auf etwas anderes), ohne wie bisher
  if (hueter) return besteDeck(pool, undefined, budget, karten, dreiLimit, fokus ? k => kraft(k) * (1 + k.werte[fokus] / 40) : undefined);
  // Trainer: die stärksten Karten im Budget, wie eine Spielerin sie wählen würde. Ihr Schwerpunkt zählt etwas mehr, dazu eine kleine,
  // feste Streuung je Trainer: So spielen nicht alle einer Region dasselbe Deck, aber alle so stark, wie es ihre Stufe hergibt.
  if (trainer) {
    // (die Streuung hängt nicht am Schwerpunkt: Zwei Leute derselben Stufe unterscheiden sich so allein durch ihn)
    const r = zufallAus(`trainer:${regionRoh}:${rang}`);
    const streu = new Map(pool.map(id => [id, 0.95 + r() * 0.1]));
    return besteDeck(pool, undefined, budget, karten, dreiLimit, k => kraft(k) * (streu.get(k.id) ?? 1) * (fokus ? 1 + k.werte[fokus] / 40 : 1));
  }
  // Wilde Wesen: wie ein Trainer die stärksten Karten im Budget, sie selbst sicher dabei (fest je Wesen gestreut, mit Gewicht auf ihrem Schwerpunkt)
  if (wild && kern) {
    const r = zufallAus(`wesen:${kern}:${rang}`);
    const streu = new Map(pool.map(id => [id, 0.95 + r() * 0.1]));
    return besteDeck(pool, kern, budget, karten, dreiLimit, k => kraft(k) * (streu.get(k.id) ?? 1) * (fokus ? 1 + k.werte[fokus] / 40 : 1));
  }
  const rnd = zufallAus(`gegner:${kern}:${rang}:${fokus ?? ""}`);
  let gemischt = pool.map(id => ({ id, r: rnd() })).sort((a, b) => a.r - b.r).map(x => x.id);
  // Trainer setzen auf einen Wert: Karten mit hohem Wert dort kommen zuerst (mit etwas Streuung)
  if (fokus) gemischt = gemischt.map((id, i) => ({ id, w: (karteMit(id)?.werte[fokus] ?? 0) + (i % 4) * 1.1 })).sort((a, b) => b.w - a.w).map(x => x.id);
  // nicht die stärksten, sondern eine Auswahl: sonst wären alle Wesen gleich schwer
  const out = kern ? [kern] : [];
  let sterne = out.reduce((n, id) => n + (karteMit(id)?.sterne ?? 0), 0);
  // Erste Runde: Das Deck soll sein Sternebudget auch erreichen (nicht nur nicht überschreiten). Wer zu wenige Sterne mitbrächte, wird
  // übersprungen, solange die übrigen Plätze mit Dreisternern das Budget (zu neun Zehnteln) noch füllen können. Sonst bestimmt allein die
  // Zufallsfolge der Region, und ein hohes Budget änderte nichts, wenn die Region viele Einsterner hat.
  for (const id of gemischt) {
    if (out.length >= karten) break;
    const st = karteMit(id)!.sterne, rest = karten - out.length - 1;
    if (sterne + st + rest > budget) continue;
    if (st === 3 && out.filter(x => karteMit(x)?.sterne === 3).length >= dreiLimit) continue;
    if (sterne + st + 3 * rest < budget * 0.9) continue;
    out.push(id); sterne += st;
  }
  // Zweite Runde: Reichen die starken Karten der Region nicht, füllen die übrigen auf
  for (const id of gemischt) {
    if (out.length >= karten) break;
    if (out.includes(id)) continue;
    const st = karteMit(id)!.sterne;
    if (sterne + st + (karten - out.length - 1) > budget) continue;
    if (st === 3 && out.filter(x => karteMit(x)?.sterne === 3).length >= dreiLimit) continue;
    out.push(id); sterne += st;
  }
  // Dritte Runde: Fehlen dem Pool der Region die schwachen Karten für die letzten Plätze, kommen Ein- und Zweisterne aus allen Gebieten dazu
  if (out.length < karten) {
    const rest = alle.filter(id => !out.includes(id)).sort((x, y) => (karteMit(x)?.sterne ?? 0) - (karteMit(y)?.sterne ?? 0) || x.localeCompare(y));
    for (const id of rest) {
      if (out.length >= karten) break;
      const st = karteMit(id)!.sterne;
      if (sterne + st + (karten - out.length - 1) > budget) continue;
      out.push(id); sterne += st;
    }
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

/** Eine studierte Karte zählt an einem ihrer drei besten Orte +1: im Schnitt ein Drittel */
const STUDIERT_KRAFT = 1 / 3;
export const deckKraft = (ids: string[], legende?: string, studiert?: readonly string[]) =>
  ids.reduce((n, id) => n + kampfKraft(id, id === legende) + (studiert?.includes(id) ? STUDIERT_KRAFT : 0), 0);

export type Vergleich = 1 | 2 | 3 | 4 | 5;
export interface KraftVergleich { /** Kraft des Gegners / deine */ verhaeltnis: number; /** 1 deutlich schwächer … 3 ebenbürtig … 5 deutlich stärker */ stufe: Vergleich; eigen: number; gegner: number }
/**
 * Der eine Vergleich für Anzeige und Ortswahl: die Karten, die wirklich antreten (deine Aufstellung gegen das Deck des Gegners).
 * Gezählt wird, was im Duell zählt: je Karte ihre Kampfkraft, deine studierten Karten, die Legende des Gegners und deine Ausrüstung
 * (in Prozent). Die Zahl der Karten, die du sonst noch besitzt, und dein Kartenlimit spielen keine Rolle.
 */
export function kraftVergleich(gegner: string[], eigen: string[], opt: { legende?: string; studiert?: readonly string[]; studiertGegner?: readonly string[]; prozent?: number; /** Ausrüstung des Gegners (Trainer) */ prozentGegner?: number } = {}): KraftVergleich {
  const e = deckKraft(eigen, undefined, opt.studiert) * (1 + (opt.prozent ?? 0) / 100);
  const g = deckKraft(gegner, opt.legende, opt.studiertGegner) * (1 + (opt.prozentGegner ?? 0) / 100);
  const verhaeltnis = g / Math.max(1, e);
  return { verhaeltnis, eigen: e, gegner: g, stufe: verhaeltnis < 0.85 ? 1 : verhaeltnis < 0.95 ? 2 : verhaeltnis <= 1.05 ? 3 : verhaeltnis <= 1.2 ? 4 : 5 };
}

/** Wie stark das Gegnerdeck im Vergleich zum eigenen ist: 1 deutlich schwächer … 3 ebenbürtig … 5 deutlich stärker. */
export function gegnerStufe(gegner: string[], eigen: string[], legende?: string, studiert?: readonly string[], prozent?: number, studiertGegner?: readonly string[], prozentGegner?: number): Vergleich {
  return kraftVergleich(gegner, eigen, { legende, studiert, prozent, studiertGegner, prozentGegner }).stufe;
}

/**
 * Hüter sind die Prüfung ihrer Stufe: etwas stärker als eine gut vorbereitete Spielerin dieser Stufe. Die hat das stärkste Deck aus den
 * Gebieten, die sie erreicht hat (Dreisterne nur so viele, wie die Stufe erlaubt), alle Karten studiert und trägt die Ausrüstung des
 * stärksten Trainers ihrer Stufe. Weil Hüter nicht mehr Dreisterne haben dürfen als sie, kommt ihr Vorsprung als Ausrüstung.
 */
export const HUETER_VORSPRUNG = 1.15;
const referenzJeKarte = new Map<number, number>();
/** Kraft je Karte der gut vorbereiteten Spielerin einer Stufe (mit Ausrüstung) */
export function referenzKraft(rang: number): number {
  const st = stufeNr(rang);
  let k = referenzJeKarte.get(st.nr);
  if (k === undefined) {
    const gebiete = new Set<string>(SPIELBARE_REGIONEN.filter(r => !r.startsWith("village_") && (GEBIET_STUFE[r] ?? 5) <= st.nr));
    const pool = KARTEN.filter(x => gebiete.has(x.herkunft ?? x.region)).map(x => x.id);
    const mein = besteDeck(pool, undefined, Math.floor(st.karten * st.sterneSchnitt), st.karten, st.dreiMax);
    k = deckKraft(mein, undefined, mein) * (1 + trainerAusruestung(st.nr, 1) / 100) / mein.length;
    referenzJeKarte.set(st.nr, k);
  }
  return k;
}
/**
 * Ausrüstung eines Hüters (Prozent): so viel, dass sein Deck HUETER_VORSPRUNG über der Spielerin seiner Stufe liegt; mindestens die des stärksten Trainers.
 * Nach Stufe 1 gebaut wird nur ein Hüter über einem Lehrling (hueterMass). Er trägt keine eigene Ausrüstung, nur den Zuschlag: Die Prozente
 * verschieben allein die Ortswahl, und mit ihnen durfte die Spielerin ohne Ausrüstung keinen einzigen Ort wählen.
 */
export function hueterAusruestung(deck: string[], rang: number, zuschlag = 0): number {
  if (stufeNr(rang).nr === 1) return Math.round(zuschlag * STERN_PROZENT);
  const ziel = HUETER_VORSPRUNG * referenzKraft(rang) * deck.length * (1 + zuschlag * STERN_PROZENT / 100);
  const eigen = deckKraft(deck, undefined, [...new Set(deck)]);
  return Math.max(trainerAusruestung(rang, 1, zuschlag), Math.round((ziel / Math.max(1, eigen) - 1) * 100));
}

/**
 * Welche Karten eines Gegnerdecks der Gegner studiert hat. Hüter kennen alle ihre Karten (außer über der Spielerin, hueterMass); Trainer und Arena-Meister einen Teil, der
 * mit ihrer Stufe wächst (1: etwa jede zehnte, 5: etwa sieben von zehn). Wilde Wesen studieren nichts. Fest je Gegner und Karte.
 */
export const STUDIERT_ANTEIL: Record<number, number> = { 1: 0.1, 2: 0.25, 3: 0.4, 4: 0.55, 5: 0.7 };
export function studiertVon(deck: string[], art: { hueter?: boolean; rang?: number; schluessel: string; /** schwerer Modus: mehr Karten studiert */ plus?: number }): string[] {
  if (art.hueter) return [...new Set(deck)];
  const anteil = Math.min(1, STUDIERT_ANTEIL[Math.max(1, Math.min(5, art.rang ?? 1))] + (art.plus ?? 0));
  const hash = (id: string) => { let a = 0; const s = `${art.schluessel}:${id}`; for (let i = 0; i < s.length; i++) a = (Math.imul(a, 31) + s.charCodeAt(i)) | 0; return a >>> 0; };
  const einzigartig = [...new Set(deck)].sort((a, b) => hash(a) - hash(b));
  return einzigartig.slice(0, Math.round(einzigartig.length * anteil));
}
