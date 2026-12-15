/**
 * Kartenduell »Drei Orte« (data/bestiarium/design-plan.md, »Duel rules«). Reine Regeln, ohne React.
 *
 * Aufbau: je 12 Karten (höchstens 24 Sterne), drei von fünf Orten, einer davon Heimatort, je 8 auf die Hand
 * (wer beginnt, 9: sonst gewinnt die andere Seite mit dem letzten Wort zu oft, siehe Test »wer beginnt«).
 * Zug: eine Karte an einen Ort legen (höchstens 2 je Seite und Ort) oder passen. Passen gibt nur den Zug ab;
 * passen beide nacheinander und hat der Spieler (Seite 0) zweimal in Folge gepasst, endet die Runde: Ein Pass des
 * Computers allein reicht nicht, der Spieler muss zweimal passen. Wer nicht legen kann, passt von selbst.
 * Runde: an jedem Ort gewinnt die höhere Summe, wer mehr Orte hält, gewinnt; sonst entscheidet die Gesamtsumme,
 * sonst bekommen beide einen Punkt. Duell: wer zuerst 2 Punkte hat; beide zugleich = unentschieden.
 * Schneller Sieg: Wer in der ersten Runde alle drei Orte gewinnt, hat das Duell sofort gewonnen.
 * Vor Runde 2 und 3 zieht jede Seite nach, bis sie wieder 8 Karten auf der Hand hat (mindestens 2, solange der Stapel reicht):
 * Wer in Runde 1 sechs Karten gespielt hat, bekommt die restlichen vier. Die Verliererseite beginnt.
 *
 * Klassen: Tier +2 mit weiterem Tier am Ort · Wildnis +2 am Heimatort · Volk versetzt beim Ausspielen
 * eine eigene Karte · Geist kehrt einmal je Runde von einem verlorenen Ort auf die Hand zurück ·
 * Schatten gibt beim Ausspielen der stärksten Gegnerkarte dort −2 · Göttlich gibt den anderen eigenen Karten dort +1.
 *
 * Ortsregeln (ein oder zwei Orte je Duell): ein zweiter Wert zählt zur Hälfte mit, ein Wert stört (ein Drittel
 * wird abgezogen), Stille (keine Klassenfähigkeiten) oder Enge (kleine Wesen +1, Drei-Stern-Wesen −2).
 * Studierte Karten der Spielerin zählen an dem Ort ihres höchsten Werts +1.
 */
import { karteMit, type Karte, type Text, type Wert } from "./daten";

export type OrtArt = "arena" | "kreis" | "stein" | "pfad" | "markt";
export const ORTE: Record<OrtArt, { wert: Wert; name: Text; icon: string }> = {
  arena: { wert: "phy", name: { de: "Arena", en: "Arena" }, icon: "🏟️" },
  kreis: { wert: "mag", name: { de: "Zauberkreis", en: "Magic Circle" }, icon: "🔮" },
  stein: { wert: "int", name: { de: "Rätselstein", en: "Riddle Stone" }, icon: "🗿" },
  pfad: { wert: "elu", name: { de: "Nebelpfad", en: "Misty Path" }, icon: "🌫️" },
  markt: { wert: "soc", name: { de: "Marktplatz", en: "Market Square" }, icon: "🏪" },
};
const ALLE_ORTE = Object.keys(ORTE) as OrtArt[];

/** Besonderheit eines Ortes in diesem Duell */
export type Regel = { art: "dazu"; wert: Wert } | { art: "abzug"; wert: Wert } | { art: "still" } | { art: "eng" };
const WERT_ICON: Record<Wert, string> = { phy: "💪", mag: "✨", int: "🧠", elu: "🌫️", soc: "💬" };
const WERT_NAME: Record<Wert, Text> = { phy: { de: "Stärke", en: "Strength" }, mag: { de: "Magie", en: "Magic" }, int: { de: "Köpfchen", en: "Wits" }, elu: { de: "Tarnung", en: "Stealth" }, soc: { de: "Charme", en: "Charm" } };
/** Kurzname und Erklärung einer Ortsregel */
export function regelText(r: Regel): { kurz: string; name: Text; regel: Text } {
  switch (r.art) {
    case "dazu": return { kurz: `+½ ${WERT_ICON[r.wert]}`, name: { de: "Rückenwind", en: "Tailwind" },
      regel: { de: `Hier zählt zusätzlich die halbe ${WERT_NAME[r.wert].de} jeder Karte (abgerundet).`, en: `Half of each card's ${WERT_NAME[r.wert].en} also counts here (rounded down).` } };
    case "abzug": return { kurz: `−⅓ ${WERT_ICON[r.wert]}`, name: { de: "Gegenwind", en: "Headwind" },
      regel: { de: `Hier stört ${WERT_NAME[r.wert].de}: Ein Drittel davon wird jeder Karte abgezogen (abgerundet).`, en: `${WERT_NAME[r.wert].en} gets in the way here: each card loses a third of it (rounded down).` } };
    case "still": return { kurz: "🔇", name: { de: "Stille", en: "Silence" },
      regel: { de: "Hier wirken keine Klassenfähigkeiten: kein Rudel, Heimvorteil, Segen oder Fluch.", en: "Class abilities do not work here: no Pack, Home ground, Blessing or Curse." } };
    case "eng": return { kurz: "↔️", name: { de: "Enge", en: "Tight spot" },
      regel: { de: "Hier ist es eng: Ein-Stern-Karten +1, Drei-Stern-Karten −2.", en: "It is tight here: one-star cards +1, three-star cards −2." } };
  }
}
/** Würfelt die Ortsregeln eines Duells: ein Ort bekommt sicher eine, ein zweiter in vier von zehn Duellen. */
export function wuerfleRegeln(orte: [OrtArt, OrtArt, OrtArt], zufall: () => number = Math.random): (Regel | null)[] {
  const out: (Regel | null)[] = [null, null, null];
  const anzahl = zufall() < 0.4 ? 2 : 1;
  const frei = [0, 1, 2];
  for (let n = 0; n < anzahl; n++) {
    const ort = frei.splice(Math.floor(zufall() * frei.length), 1)[0];
    const andere = (Object.keys(WERT_ICON) as Wert[]).filter(w => w !== ORTE[orte[ort]].wert);
    const w = zufall();
    out[ort] = w < 0.4 ? { art: "dazu", wert: andere[Math.floor(zufall() * andere.length)] }
      : w < 0.65 ? { art: "abzug", wert: andere[Math.floor(zufall() * andere.length)] }
      : w < 0.83 ? { art: "eng" } : { art: "still" };
  }
  return out;
}
/** Der höchste Wert einer Karte (bei Gleichstand der erste in der Reihenfolge der Werte): Dort zählt Studieren +1. */
export function besterWert(karte: Karte): Wert {
  let best: Wert = "phy";
  for (const w of ["phy", "mag", "int", "elu", "soc"] as Wert[]) if (karte.werte[w] > karte.werte[best]) best = w;
  return best;
}

export const DECK_KARTEN = 12;
export const DECK_STERNE = 24;
/** Karten je Seite und Ort bei einem 12er-Deck; größere Decks dürfen mehr legen (stufen.ts: Duell.proOrt) */
export const PRO_ORT = 2;
export type SeiteNr = 0 | 1;

export interface Gelegt { id: string; fluch: number }
export interface Seite {
  hand: string[];
  stapel: string[];
  ablage: string[];
  passt: boolean;
  /** eigene Pässe in Folge (Legen setzt zurück); die Runde endet erst, wenn Seite 0 zweimal in Folge gepasst hat */
  paesse?: number;
  punkte: number;
}
export interface Duell {
  orte: [OrtArt, OrtArt, OrtArt];
  heim: 0 | 1 | 2;
  seiten: [Seite, Seite];
  /** feld[ort][seite] */
  feld: [Gelegt[], Gelegt[]][];
  amZug: SeiteNr;
  /** wer die laufende Runde begonnen hat */
  begonnen: SeiteNr;
  runde: number;
  /** je Runde: Sieger 0/1, −1 = beide einen Punkt */
  rundenSieger: (SeiteNr | -1)[];
  /** legendäres Wesen der Seite 1: +2 an seinem Ort */
  legende?: string;
  /** Ausrüstung der Seite 0: zählt an diesem Ort dazu, sobald dort eine eigene Karte liegt */
  bonus?: Partial<Record<OrtArt, number>>;
  /** Ortsregel je Ort (null = keine) */
  regeln?: (Regel | null)[];
  /** studierte Karten der Seite 0: +1 am Ort ihres höchsten Werts */
  studiert?: string[];
  /** studierte Karten der Seite 1 (Trainer haben einige, Hüter alle): dieselbe Regel */
  studiertGegner?: string[];
  /** wie viele Karten jede Seite an einen Ort legen darf (wächst mit der Deckgröße; fehlt es, gilt PRO_ORT) */
  proOrt?: [number, number];
  /** bis zu dieser Kartenzahl zieht jede Seite vor einer neuen Runde nach (fehlt es, HAND_START) */
  handZiel?: [number, number];
  /** Heimatort je Seite (Index 0 bis 2): der erste Ort, den die Seite in der Ortswahl gewählt hat; fehlt er, gilt `heim` */
  heimSeite?: [number | undefined, number | undefined];
  /** Runde 3: Hat eine Seite keine Karte mehr, darf die andere noch so viele Karten legen, dann wird gewertet */
  nachspiel?: number;
  /** das Brett am Ende der letzten Runde, zum Ansehen, bevor es weitergeht */
  letzte?: Rundenbild;
  /** die Karten, die jede Seite vor der laufenden Runde vom Stapel nachgezogen hat (das Brett spielt sie einzeln in die Hand) */
  gezogen?: [string[], string[]];
  ende?: "sieg0" | "sieg1" | "remis";
  /** Schneller Sieg: Eine Seite hat in der ersten Runde alle drei Orte gewonnen, das Duell ist sofort entschieden */
  schnell?: boolean;
  /** Duell zweier Menschen (spielerduell.ts): Die Passregel gilt für beide Seiten gleich, nicht nur für Seite 0 */
  pvp?: boolean;
  /** kurze Meldungen fürs Protokoll (neueste zuletzt) */
  log: Ereignis[];
}
export interface Rundenbild {
  runde: number;
  sieger: SeiteNr | -1;
  orte: (SeiteNr | -1)[];
  /** feld[ort][seite]: Karten mit ihrem Endwert */
  feld: [{ id: string; fluch: number; wert: number }[], { id: string; fluch: number; wert: number }[]][];
  /** summen[ort] = [Seite 0, Seite 1] */
  summen: [number, number][];
}
export type Ereignis =
  | { art: "gelegt"; seite: SeiteNr; id: string; ort: number }
  | { art: "versetzt"; seite: SeiteNr; id: string; von: number; nach: number }
  | { art: "fluch"; seite: SeiteNr; id: string; ort: number }
  | { art: "passt"; seite: SeiteNr }
  | { art: "runde"; runde: number; sieger: SeiteNr | -1; orte: (SeiteNr | -1)[] }
  | { art: "spuk"; seite: SeiteNr; id: string };

const k = (id: string): Karte => {
  const x = karteMit(id);
  if (!x) throw new Error(`Unbekannte Karte ${id}`);
  return x;
};

export function deckGueltig(ids: string[], sterne = DECK_STERNE, karten = DECK_KARTEN, drei = Infinity): boolean {
  return ids.length === karten && new Set(ids).size === ids.length
    && ids.reduce((n, id) => n + (karteMit(id)?.sterne ?? 99), 0) <= sterne
    && ids.filter(id => karteMit(id)?.sterne === 3).length <= drei;
}

function mischen<T>(xs: T[], zufall: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Runde 3: So viele Karten darf eine Seite noch legen, nachdem die andere keine mehr hat */
export const NACHSPIEL = 2;
/** Runde 3 ohne eigene Karten: Nur wenn die andere Seite mindestens so viele Karten mehr hat, geht die Runde kampflos an sie */
export const KAMPFLOS_ABSTAND = 3;
/** Handkarten zu Beginn und Ziel des Nachziehens; mindestens so viele werden nachgezogen */
export const HAND_START = 8, NACHZIEHEN_MIN = 2;
const leereSeite = (deck: string[], hand = HAND_START): Seite => ({ hand: deck.slice(0, hand), stapel: deck.slice(hand), ablage: [], passt: false, paesse: 0, punkte: 0 });

export function neuesDuell(deck0: string[], deck1: string[], zufall: () => number = Math.random, opt: { legende?: string; orte?: [OrtArt, OrtArt, OrtArt]; heim?: 0 | 1 | 2; beginnt?: SeiteNr; bonus?: Partial<Record<OrtArt, number>>; regeln?: (Regel | null)[]; studiert?: string[]; studiertGegner?: string[]; proOrt?: [number, number]; handZiel?: [number, number]; heimOrte?: [OrtArt | undefined, OrtArt | undefined]; pvp?: boolean } = {}): Duell {
  const d0 = mischen(deck0, zufall);
  let d1 = mischen(deck1, zufall);
  if (opt.legende && d1.includes(opt.legende)) d1 = [opt.legende, ...d1.filter(x => x !== opt.legende)];
  const orte = opt.orte ?? (mischen(ALLE_ORTE, zufall).slice(0, 3) as [OrtArt, OrtArt, OrtArt]);
  const heim = opt.heim ?? (Math.floor(zufall() * 3) as 0 | 1 | 2);
  // Heimatort je Seite: der erste gewählte Ort, sonst der gloste (heim); gewählt gilt nur, wenn der Ort im Spiel ist
  const heimSeite = (opt.heimOrte ? opt.heimOrte.map(o => { const i = o ? orte.indexOf(o) : -1; return i >= 0 ? i : undefined; }) : undefined) as [number | undefined, number | undefined] | undefined;
  const beginnt = opt.beginnt ?? (zufall() < 0.5 ? 0 : 1);
  const hand = opt.handZiel ?? [HAND_START, HAND_START];
  const seiten: [Seite, Seite] = [leereSeite(d0, hand[0]), leereSeite(d1, hand[1])];
  // Wer beginnt, zieht eine Karte mehr: Die andere Seite hat in jeder Runde das letzte Wort.
  seiten[beginnt].hand.push(...seiten[beginnt].stapel.splice(0, 1));
  return {
    orte, heim, seiten, feld: [[[], []], [[], []], [[], []]],
    amZug: beginnt, begonnen: beginnt, runde: 1, rundenSieger: [], legende: opt.legende, bonus: opt.bonus, regeln: opt.regeln, studiert: opt.studiert, studiertGegner: opt.studiertGegner, proOrt: opt.proOrt, handZiel: opt.handZiel, heimSeite, log: [], ...(opt.pvp ? { pvp: true } : {}),
  };
}

/** Wert der i-ten Karte einer Seite an einem Ort, mit allen Klassen- und Ortsboni. */
export function wertAn(d: Duell, ort: number, seite: SeiteNr, i: number): number {
  const reihe = d.feld[ort][seite];
  const g = reihe[i];
  const karte = k(g.id);
  const ortWert = ORTE[d.orte[ort]].wert;
  const regel = d.regeln?.[ort];
  let w = karte.werte[ortWert] + g.fluch;
  if (regel?.art === "dazu") w += Math.floor(karte.werte[regel.wert] / 2);
  if (regel?.art === "abzug") w -= Math.floor(karte.werte[regel.wert] / 3);
  if (regel?.art === "eng") w += karte.sterne === 1 ? 1 : karte.sterne === 3 ? -2 : 0;
  if (regel?.art !== "still") {
    if (karte.klasse === "beast" && reihe.some((x, j) => j !== i && k(x.id).klasse === "beast")) w += 2;
    if (karte.klasse === "wild" && ort === heimVon(d, seite)) w += 2;
    w += reihe.filter((x, j) => j !== i && k(x.id).klasse === "divine").length;
  }
  if (seite === 1 && g.id === d.legende) w += 2;
  if ((seite === 0 ? d.studiert : d.studiertGegner)?.includes(g.id) && besterWert(karte) === ortWert) w += 1;
  return w;
}

/** Bonus der Ausrüstung an einem Ort: nur für Seite 0 und nur, wenn dort eine eigene Karte liegt */
export const ausruestungAn = (d: Duell, ort: number, seite: SeiteNr) => (seite === 0 && d.feld[ort][0].length ? d.bonus?.[d.orte[ort]] ?? 0 : 0);
export const summe = (d: Duell, ort: number, seite: SeiteNr) => d.feld[ort][seite].reduce((n, _, i) => n + wertAn(d, ort, seite, i), 0) + ausruestungAn(d, ort, seite);

/** Wer führt an einem Ort: 0, 1 oder −1 (gleich, auch leer). */
export function fuehrt(d: Duell, ort: number): SeiteNr | -1 {
  const a = summe(d, ort, 0), b = summe(d, ort, 1);
  return a > b ? 0 : b > a ? 1 : -1;
}

/** Rundensieger nach dem jetzigen Feld (ohne die Runde zu beenden). */
export function rundenStand(d: Duell): { orte: (SeiteNr | -1)[]; sieger: SeiteNr | -1 } {
  const orte = [0, 1, 2].map(o => fuehrt(d, o));
  const n0 = orte.filter(x => x === 0).length, n1 = orte.filter(x => x === 1).length;
  if (n0 !== n1) return { orte, sieger: n0 > n1 ? 0 : 1 };
  const t0 = [0, 1, 2].reduce((n, o) => n + summe(d, o, 0), 0), t1 = [0, 1, 2].reduce((n, o) => n + summe(d, o, 1), 0);
  return { orte, sieger: t0 > t1 ? 0 : t1 > t0 ? 1 : -1 };
}

export type Zug = { karte: string; ort: number; kniff?: { von: number; i: number; nach: number } };

/** Wie viele Karten eine Seite an einen Ort legen darf */
/** Heimatort einer Seite: Dort bekommen ihre Wildnis-Karten +2 */
export const heimVon = (d: Pick<Duell, "heim" | "heimSeite">, seite: SeiteNr): number => d.heimSeite?.[seite] ?? d.heim;
export const proOrtVon = (d: Pick<Duell, "proOrt">, seite: SeiteNr) => d.proOrt?.[seite] ?? PRO_ORT;

/** Orte, an die eine Seite noch legen darf. */
export const freieOrte = (d: Duell, seite: SeiteNr) => [0, 1, 2].filter(o => d.feld[o][seite].length < proOrtVon(d, seite));

export function kannZiehen(d: Duell, seite: SeiteNr): boolean {
  return !d.ende && d.seiten[seite].hand.length > 0 && freieOrte(d, seite).length > 0;
}

/**
 * Versetzungen, die nach dem Legen einer Volk-Karte an `ort` noch möglich sind: Die neue Karte belegt dort einen Platz und kann selbst
 * nicht versetzt werden. Ist die Liste leer (alle anderen Orte voll), fragt das Spiel nicht nach einem Kniff.
 */
export function kniffeNach(d: Duell, seite: SeiteNr, ort: number): { von: number; i: number; nach: number }[] {
  const r: { von: number; i: number; nach: number }[] = [];
  for (let von = 0; von < 3; von++) d.feld[von][seite].forEach((_, i) => {
    for (let nach = 0; nach < 3; nach++) if (kniffZielFrei(d, seite, ort, von, nach)) r.push({ von, i, nach });
  });
  return r;
}

/**
 * Darf eine Karte von `von` nach `nach` versetzt werden, wenn die Volk-Karte an `ort` gelegt wird? Am Zielort muss nach dem Legen
 * (die neue Karte belegt dort einen Platz, falls `nach` ihr Ort ist) noch Platz sein. Der Platz richtet sich nach der Stufe (proOrt).
 */
export function kniffZielFrei(d: Duell, seite: SeiteNr, ort: number, von: number, nach: number): boolean {
  return nach !== von && d.feld[nach][seite].length + (nach === ort ? 1 : 0) < proOrtVon(d, seite);
}

/** Mögliche Versetzungen für den Kniff (Volk) nach dem Legen an `ort`: eigene andere Karte an einen Ort mit Platz. */
export function kniffe(d: Duell, seite: SeiteNr): { von: number; i: number; nach: number }[] {
  const r: { von: number; i: number; nach: number }[] = [];
  for (let von = 0; von < 3; von++) d.feld[von][seite].forEach((_, i) => {
    for (let nach = 0; nach < 3; nach++) if (nach !== von && d.feld[nach][seite].length < proOrtVon(d, seite)) r.push({ von, i, nach });
  });
  return r;
}

const kopie = (d: Duell): Duell => ({
  ...d,
  seiten: d.seiten.map(s => ({ ...s, hand: [...s.hand], stapel: [...s.stapel], ablage: [...s.ablage] })) as [Seite, Seite],
  feld: d.feld.map(o => [o[0].map(g => ({ ...g })), o[1].map(g => ({ ...g }))]) as [Gelegt[], Gelegt[]][],
  rundenSieger: [...d.rundenSieger],
  log: [...d.log],
});

/**
 * Legt eine Karte. Bei Volk-Karten führt `kniff` die Versetzung einer anderen eigenen Karte aus
 * (Index `i` gilt im Feld vor dem Legen der neuen Karte, die selbst nicht versetzt werden kann).
 */
export function legen(alt: Duell, zug: Zug): Duell {
  const seite = alt.amZug;
  const s0 = alt.seiten[seite];
  if (alt.ende || !s0.hand.includes(zug.karte) || alt.feld[zug.ort][seite].length >= proOrtVon(alt, seite)) throw new Error("Ungültiger Zug");
  const d = kopie(alt);
  const s = d.seiten[seite];
  const karte = k(zug.karte);
  s.passt = false;
  s.paesse = 0;
  // Kniff zuerst auf dem alten Feld auswerten, damit `i` eindeutig ist
  let versetzt: Gelegt | undefined;
  if (zug.kniff && karte.klasse === "folk") {
    const { von, i, nach } = zug.kniff;
    const reihe = d.feld[von][seite];
    if (reihe[i] && nach !== von) {
      versetzt = reihe.splice(i, 1)[0];
      d.log.push({ art: "versetzt", seite, id: versetzt.id, von, nach });
    }
    if (versetzt) {
      const ziel = d.feld[nach][seite];
      // Platz für die neue Karte freihalten, wenn beide an denselben Ort wollen
      if (ziel.length >= proOrtVon(d, seite) || (nach === zug.ort && ziel.length + 1 >= proOrtVon(d, seite))) { reihe.splice(i, 0, versetzt); d.log.pop(); versetzt = undefined; }
      else ziel.push(versetzt);
    }
  }
  s.hand.splice(s.hand.indexOf(zug.karte), 1);
  if (d.nachspiel !== undefined) d.nachspiel--;
  d.feld[zug.ort][seite].push({ id: zug.karte, fluch: 0 });
  d.log.push({ art: "gelegt", seite, id: zug.karte, ort: zug.ort });
  if (karte.klasse === "shadow" && d.regeln?.[zug.ort]?.art !== "still") {
    const gegner = (1 - seite) as SeiteNr;
    const reihe = d.feld[zug.ort][gegner];
    if (reihe.length) {
      let best = 0;
      reihe.forEach((_, i) => { if (wertAn(d, zug.ort, gegner, i) > wertAn(d, zug.ort, gegner, best)) best = i; });
      reihe[best].fluch -= 2;
      d.log.push({ art: "fluch", seite: gegner, id: reihe[best].id, ort: zug.ort });
    }
  }
  return weiter(d);
}

export function passen(alt: Duell): Duell {
  if (alt.ende) return alt;
  const d = kopie(alt);
  markierePass(d);
  return weiter(d);
}

/**
 * Gibt den Zug weiter. `passt` heißt »hat zuletzt gepasst« (Legen löscht es); stehen beide auf `passt`,
 * waren das zwei Pässe in Folge und die Runde endet. Wer nicht legen kann, passt von selbst.
 */
const markierePass = (d: Duell) => {
  const s = d.seiten[d.amZug];
  s.passt = true;
  s.paesse = (s.paesse ?? 0) + 1;
  d.log.push({ art: "passt", seite: d.amZug });
};

/**
 * Beide haben zuletzt gepasst und der Spieler hat zweimal in Folge gepasst. Unter Menschen (pvp) gilt das für beide gleich:
 * Die Runde endet, wenn beide zuletzt gepasst haben und wer gerade gepasst hat, es zum zweiten Mal in Folge tat.
 */
const rundeAus = (d: Duell) => d.seiten[0].passt && d.seiten[1].passt && (d.seiten[d.pvp ? d.amZug : 0].paesse ?? 0) >= 2;

function weiter(d: Duell, wechseln = true): Duell {
  // Runde 3: Hat eine Seite keine Karte mehr, darf die andere noch bis zu zwei Karten legen (NACHSPIEL), dann wird gewertet.
  // Wer Karten gespart hat, verliert also nicht einfach, weil der andere früher fertig ist.
  if (d.runde >= 3 && !d.ende) {
    const leer = ([0, 1] as SeiteNr[]).find(i => d.seiten[i].hand.length === 0);
    if (leer !== undefined) {
      const andere = (1 - leer) as SeiteNr;
      if (d.nachspiel === undefined) d.nachspiel = NACHSPIEL;
      if (d.nachspiel <= 0 || d.seiten[andere].hand.length === 0 || d.seiten[andere].passt || freieOrte(d, andere).length === 0) return rundeEnde(d);
    }
  }
  if (rundeAus(d)) return rundeEnde(d);
  if (wechseln) d.amZug = (1 - d.amZug) as SeiteNr;
  for (let i = 0; i < 4 && !kannZiehen(d, d.amZug); i++) {
    markierePass(d);
    if (rundeAus(d)) return rundeEnde(d);
    d.amZug = (1 - d.amZug) as SeiteNr;
  }
  return d;
}

/** Runde ohne Spiel: Der Sieger steht fest, das Brett bleibt leer. Es war die dritte Runde, das Duell ist damit zu Ende. */
function rundeKampflos(d: Duell, sieger: SeiteNr | -1): Duell {
  const orte: (SeiteNr | -1)[] = [-1, -1, -1];
  d.log.push({ art: "runde", runde: d.runde, sieger, orte });
  d.letzte = { runde: d.runde, sieger, orte, feld: [0, 1, 2].map(() => [[], []]) as Rundenbild["feld"], summen: [0, 1, 2].map(() => [0, 0] as [number, number]) };
  d.rundenSieger.push(sieger);
  if (sieger === -1) { d.seiten[0].punkte++; d.seiten[1].punkte++; } else d.seiten[sieger].punkte++;
  const [p0, p1] = [d.seiten[0].punkte, d.seiten[1].punkte];
  d.ende = p0 > p1 ? "sieg0" : p1 > p0 ? "sieg1" : "remis";
  return d;
}

function rundeEnde(d: Duell): Duell {
  const { orte, sieger } = rundenStand(d);
  d.log.push({ art: "runde", runde: d.runde, sieger, orte });
  d.letzte = {
    runde: d.runde, sieger, orte,
    feld: d.feld.map((o, ort) => ([0, 1] as SeiteNr[]).map(sn => o[sn].map((g, i) => ({ id: g.id, fluch: g.fluch, wert: wertAn(d, ort, sn, i) })))) as Rundenbild["feld"],
    summen: [0, 1, 2].map(o => [summe(d, o, 0), summe(d, o, 1)] as [number, number]),
  };
  d.rundenSieger.push(sieger);
  if (sieger === -1) { d.seiten[0].punkte++; d.seiten[1].punkte++; }
  else d.seiten[sieger].punkte++;
  // Spuk: je Seite höchstens ein Geist von einem verlorenen Ort zurück auf die Hand
  const zurueck: [string | null, string | null] = [null, null];
  for (const sn of [0, 1] as SeiteNr[]) {
    const gegner = (1 - sn) as SeiteNr;
    for (let o = 0; o < 3 && !zurueck[sn]; o++) {
      if (orte[o] !== gegner) continue;
      const geist = d.feld[o][sn].find(g => k(g.id).klasse === "spirit");
      if (geist) { zurueck[sn] = geist.id; d.log.push({ art: "spuk", seite: sn, id: geist.id }); }
    }
  }
  for (let o = 0; o < 3; o++) for (const sn of [0, 1] as SeiteNr[]) {
    for (const g of d.feld[o][sn]) if (g.id !== zurueck[sn]) d.seiten[sn].ablage.push(g.id);
    d.feld[o][sn] = [];
  }
  for (const sn of [0, 1] as SeiteNr[]) if (zurueck[sn]) d.seiten[sn].hand.push(zurueck[sn]!);

  // Schneller Sieg: alle drei Orte in der ersten Runde gewonnen entscheidet das ganze Duell
  if (d.runde === 1 && sieger !== -1 && orte.every(o => o === sieger)) {
    d.ende = sieger === 0 ? "sieg0" : "sieg1";
    d.schnell = true;
    return d;
  }
  const [p0, p1] = [d.seiten[0].punkte, d.seiten[1].punkte];
  if (p0 >= 2 || p1 >= 2 || d.runde >= 3) {
    d.ende = p0 > p1 ? "sieg0" : p1 > p0 ? "sieg1" : "remis";
    return d;
  }
  d.runde++;
  d.gezogen = [[], []];
  for (const [i, s] of d.seiten.entries()) {
    const neu = s.stapel.splice(0, Math.max(NACHZIEHEN_MIN, (d.handZiel?.[i] ?? HAND_START) - s.hand.length));
    s.hand.push(...neu);
    d.gezogen[i] = neu;
    s.passt = false;
    s.paesse = 0;
  }
  // Hat eine Seite für Runde 3 keine Karte mehr: Beide leer = unentschieden. Hat die andere mindestens KAMPFLOS_ABSTAND Karten mehr,
  // gewinnt sie kampflos. Bei weniger Abstand wird gespielt, und die andere Seite darf höchstens NACHSPIEL Karten legen.
  if (d.runde === 3) {
    const leere = ([0, 1] as SeiteNr[]).filter(i => d.seiten[i].hand.length === 0);
    if (leere.length === 2) return rundeKampflos(d, -1);
    if (leere.length === 1) {
      const andere = (1 - leere[0]) as SeiteNr;
      if (d.seiten[andere].hand.length >= KAMPFLOS_ABSTAND) return rundeKampflos(d, andere);
      d.nachspiel = NACHSPIEL;
    }
  }
  const beginnt: SeiteNr = sieger === -1 ? ((1 - d.begonnen) as SeiteNr) : ((1 - sieger) as SeiteNr);
  d.begonnen = beginnt;
  d.amZug = beginnt;
  return weiter(d, false);
}

// ---------------------------------------------------------------------------
// Computergegner: schaut einen Zug voraus und liest das Brett.

/** Wie gut steht `seite` in dieser Runde? Orte zählen viel, knappe Vorsprünge wenig. */
function lage(d: Duell, seite: SeiteNr): number {
  let w = 0;
  for (let o = 0; o < 3; o++) {
    const diff = summe(d, o, seite) - summe(d, o, (1 - seite) as SeiteNr);
    w += (diff > 0 ? 10 : diff < 0 ? -10 : 0) + Math.max(-6, Math.min(6, diff)) * 0.4;
  }
  return w;
}

/** Was eine Karte auf der Hand noch wert ist (für spätere Runden). */
const handWert = (id: string) => {
  const w = k(id).werte;
  return Math.max(w.phy, w.mag, w.int, w.elu, w.soc);
};

export type Stufe = "leicht" | "mittel" | "schwer";
/** So oft legt der leichte Computer eine beliebige Karte statt der besten (früher jede zweite; jetzt etwas klüger) */
export const LEICHT_ZUFALL = 0.35;

/** Alle Züge einer Seite, Volk-Karten mit ihrem besten Kniff (oder ohne). */
function alleZuege(d: Duell): Zug[] {
  const seite = d.amZug;
  const zuege: Zug[] = [];
  for (const karte of new Set(d.seiten[seite].hand)) {
    for (const ort of freieOrte(d, seite)) {
      zuege.push({ karte, ort });
      if (k(karte).klasse === "folk") for (const kn of kniffe(d, seite)) zuege.push({ karte, ort, kniff: kn });
    }
  }
  return zuege;
}

/** Der Zug des Computers (oder `null` = passen). `zufall` macht »leicht« unberechenbar. */
export function computerZug(d: Duell, stufe: Stufe = "mittel", zufall: () => number = Math.random): Zug | null {
  const seite = d.amZug;
  const gegner = (1 - seite) as SeiteNr;
  const zuege = alleZuege(d);
  if (!zuege.length) return null;
  if (stufe === "leicht" && zufall() < LEICHT_ZUFALL) return zuege[Math.floor(zufall() * zuege.length)];

  const jetzt = rundenStand(d);
  const gegnerRaus = d.seiten[gegner].passt;
  // Der Gegner hat gepasst und ich führe: mein Pass beendet die Runde, Karten sparen
  if (gegnerRaus && jetzt.sieger === seite) return null;

  const meinePunkte = d.seiten[seite].punkte, seinePunkte = d.seiten[gegner].punkte;
  const sparen = stufe === "schwer" ? (meinePunkte === 1 && seinePunkte === 0 ? 0.55 : 0.35) : 0.25;
  let best: Zug | null = null;
  let bestWert = -Infinity;
  for (const z of zuege) {
    const nach = legen({ ...d, log: [] }, z);
    // legen() kann die Runde beenden: dann zählt, wer sie gewonnen hat
    const w = nach.runde !== d.runde || nach.ende
      ? (nach.rundenSieger.at(-1) === seite ? 100 : nach.rundenSieger.at(-1) === -1 ? 0 : -100)
      : lage(nach, seite);
    const wert = w - sparen * handWert(z.karte);
    if (wert > bestWert) { bestWert = wert; best = z; }
  }
  if (!best) return null;
  if (gegnerRaus) {
    // Der Gegner hat gepasst: nur legen, wenn es die Runde dreht; sonst mitpassen (Runde abgeben) und Karten sparen
    const nach = legen({ ...d, log: [] }, best);
    const dreht = rundenStand(nach).sieger === seite || (nach.rundenSieger.at(-1) === seite);
    if (!dreht && d.runde < 3 && stufe !== "leicht") return null;
  }
  // Weit vorn und mehr Karten nötig für später: schwerer Gegner passt früher
  if (stufe === "schwer" && !gegnerRaus && jetzt.orte.filter(o => o === seite).length >= 2 && d.seiten[seite].hand.length <= d.seiten[gegner].hand.length - 2) return null;
  return best;
}
