/**
 * Stufen der Spielerin und der Gegner: Lehrling, Geselle, Meister, Großmeister, Erzmeister.
 *
 * Eine Stufe ist ein Band von sechs Karten (12–18, 18–24, 24–30, 30–36, 36) und legt die Regeln im Duell fest: wie viele Karten man
 * an einen Ort legen darf (2, 3, 4, 5, 5) und wie viele man auf der Hand hält. Die Sterne wachsen mit dem Deck: zwei je Karte zum
 * Start, verdiente Sterne füllen bis drei je Karte auf.
 *
 * Zwei getrennte Wege, damit der Aufstieg nicht zu schnell geht:
 *  - Kartenlimit: Innerhalb einer Stufe wächst das Limit mit den Trainern (Leuten, die man zum Duell fordert) aus den Gebieten dieser
 *    Stufe, und jede Karte kostet mehr als die vorige: die erste Karte 1 Trainer, die zweite 2 Trainer insgesamt, dann 4, 8, 12 und
 *    16 (SCHRITTE). Trainer anderer Stufen zählen hier nicht; so lässt sich am Anfang nichts abgrasen.
 *  - Stufe: Jedes Gebiet gehört zu einer Stufe (GEBIET_STUFE). Wer die Hüter aller Gebiete einer Stufe besiegt hat, tritt zum vierten Hüter
 *    an, der Stufenprüfung (gegner.ts, Prüfer in der Hauptstadt); gewinnt man, steigt man auf. Mit der neuen Stufe beginnt das nächste Band.
 *  - Sterne: Karten studieren und Duelle gegen starke Wesen (zwei und drei Sterne) gewinnen.
 */
import { REGIONEN, SPIELBARE_REGIONEN, type Text } from "./daten";
import { KULTURDOERFER, kulturStufe } from "./kulturen";
import { DORFLEUTE, regionVon } from "./welt";
import type { Stand } from "./stand";

export type StufeNr = 1 | 2 | 3 | 4 | 5;
export interface Stufe {
  nr: StufeNr;
  name: Text;
  /** kleinstes Deck der Stufe (unterer Rand des Bandes) */
  karten: number;
  /** größtes Deck der Stufe (oberer Rand des Bandes): So weit heben besiegte Leute das Limit */
  kartenMax: number;
  /** wie viele Karten man an einen Ort legen darf */
  proOrt: number;
  /** Handkarten zu Beginn und beim Nachziehen */
  hand: number;
  /** Sterne, mit denen die Stufe beginnt, und das Höchste, was sie am unteren Rand erlaubt */
  sterneBasis: number;
  sterneMax: number;
  /** besiegte Hüter, ab denen man diese Stufe erreicht */
  ab: number;
  /** Durchschnitt der Sterne je Karte, den ein Deck dieser Stufe höchstens haben darf (verdiente Sterne füllen bis dahin auf) */
  sterneSchnitt: number;
  /** So viele Dreisterne-Karten darf ein Deck dieser Stufe höchstens enthalten */
  dreiMax: number;
}

const NAMEN: Text[] = [
  { de: "Lehrling", en: "Apprentice" }, { de: "Geselle", en: "Journeyman" }, { de: "Meister", en: "Master" },
  { de: "Großmeister", en: "Grandmaster" }, { de: "Erzmeister", en: "Archmaster" },
];
/** So viele Gebiete gehören zu einer Stufe: Der Hüter des letzten hebt die Stufe */
export const GEBIETE_JE_STUFE = 3;
/** Die Regionen der Reihe, die die Stufe heben; Kulturdörfer (kulturen.ts) haben ihre eigene Stufe und zählen hier nicht mit */
const BASIS_REGIONEN = SPIELBARE_REGIONEN.filter(r => !r.startsWith("village_"));
/**
 * Stufe jedes Gebiets (docs/bestiarium-ereignisse-regionen.md, Abschnitt 7). Die Stufen 4 und 5 haben mehr als drei Gebiete:
 * Meer, Wüste und Regenwald neben dem Mythischen Wald, Eis, Himmel und Unterwelt ganz oben. Noch nicht gebaute zählen nicht mit.
 */
export const GEBIET_STUFE: Record<string, StufeNr> = {
  village: 1, forest: 1, waters: 1, dark_forest: 2, castle: 2, graveyard: 2, moor: 3, caves: 3, mountains: 3,
  mythic_forest: 4, sea: 4, desert: 4, rainforest: 4, ice: 5, sky: 5, underworld: 5,
};
/** Das größte Deck überhaupt */
export const KARTEN_MAX = 36;

/** Obergrenzen je Stufe: Sterne je Karte im Schnitt (zwei Drittel des Höchstwerts am Anfang, drei am Ende) und Dreisterne-Karten im Deck */
const SCHNITT = [2, 2.25, 2.5, 2.75, 3];
const DREI_MAX = [2, 3, 5, 7, Infinity];
export const STUFEN: Stufe[] = ([1, 2, 3, 4, 5] as StufeNr[]).map(nr => {
  const karten = 6 + 6 * nr;
  const proOrt = Math.min(5, nr + 1);
  // die Hüter aller spielbaren Gebiete der Stufen darunter und je Stufe darunter die Prüfung
  const ab = BASIS_REGIONEN.filter(r => (GEBIET_STUFE[r] ?? 1) < nr).length + (nr - 1);
  return { nr, name: NAMEN[nr - 1], karten, kartenMax: Math.min(KARTEN_MAX, karten + 6), proOrt, hand: 4 + 2 * proOrt, sterneBasis: karten * 2, sterneMax: karten * 3, ab, sterneSchnitt: SCHNITT[nr - 1], dreiMax: DREI_MAX[nr - 1] };
});
export const stufeNr = (nr: number): Stufe => STUFEN[Math.max(1, Math.min(5, Math.round(nr))) - 1];
/** Die Stufe, deren Band bei dieser Kartenzahl beginnt (sonst die größte, die hineinpasst): nur zum Schätzen, wenn die Stufe fehlt */
export const stufeFuerKarten = (n: number): Stufe => [...STUFEN].reverse().find(s => s.karten <= n) ?? STUFEN[0];

/** Kennung der Prüfung der Stufe nr in der Liste der besiegten Hüter (Stand.hueter) */
export const pruefungKey = (nr: number): string => `pruefung:${nr}`;
/** Die spielbaren Gebiete einer Stufe: Ihre Hüter muss man besiegen, bevor die Prüfung der Stufe offen ist */
export const gebieteDerStufe = (nr: number): string[] => BASIS_REGIONEN.filter(r => (GEBIET_STUFE[r] ?? 1) === nr);
/** Ist die Prüfung der eigenen Stufe offen (alle Hüter der Stufe besiegt, Prüfung noch nicht bestanden, es gibt eine höhere Stufe)? */
export function pruefungOffen(s: Stand, nr: number): boolean {
  return nr >= 1 && nr < 5 && !(s.hueter ?? []).includes(pruefungKey(nr)) && gebieteDerStufe(nr).every(r => (s.hueter ?? []).includes(r));
}
/**
 * Spielstände von früher kannten die Prüfung nicht: Wer die Hüter einer Stufe schon besiegt hat, hat sie als bestanden (einmal beim
 * Laden nachgetragen, danach zählt `pruefungV`). Ohne Änderung kommt derselbe Stand zurück.
 */
export function pruefungNachtragen(s: Stand): Stand {
  if (s.pruefungV) return s;
  const neu = [1, 2, 3, 4].filter(nr => pruefungOffen(s, nr)).map(pruefungKey);
  return { ...s, pruefungV: 1, hueter: neu.length ? [...(s.hueter ?? []), ...neu] : s.hueter };
}

/** Besiegte Hüter: Sie heben die Stufe (je drei Hüter und die Prüfung einer Stufe) */
export const hueterBesiegt = (s: Stand): number => new Set((s.hueter ?? []).filter(r => !r.startsWith("village_"))).size;
/** Besiegte Leute der Welt (Trainer und Hüter, je einmal): Jeder hebt das Kartenlimit um eins */
export const leuteBesiegt = (s: Stand): number => new Set(s.trainer ?? []).size + hueterBesiegt(s);

/** Wie viele Trainer der Stufe man insgesamt besiegt haben muss, damit das Limit um eine Karte, zwei, drei … steigt */
export const SCHRITTE = [1, 2, 4, 8, 12, 16];

/** Zu welcher Stufe ein Gebiet gehört (GEBIET_STUFE; die Hauptstadt zählt zur ersten). */
export function gebietStufe(ort: string): StufeNr {
  const r = regionVon(ort);
  if (KULTURDOERFER.some(d => d.region === r)) return stufeNr(kulturStufe(r)).nr;   // Kulturdörfer: Stufe nach dem Anspruch ihrer Wesen (kulturen.ts)
  return GEBIET_STUFE[r] ?? 1;
}
/** Die Stufe, zu der ein Trainer gehört (Kennung »<ort>:<id>«) */
export const trainerStufe = (key: string): StufeNr => gebietStufe(key.split(":")[0]);
/** Besiegte Trainer aus den Gebieten dieser Stufe (jeder einmal) */
export const trainerInStufe = (s: Stand, nr: number): number => [...new Set(s.trainer ?? [])].filter(k => k.includes(":") && trainerStufe(k) === nr && !s.trainerLeicht?.includes(k)).length;
/** So viele Karten über dem Beginn der Stufe bringen diese Trainer */
export const kartenSchritte = (siege: number): number => SCHRITTE.filter(n => siege >= n).length;

export const stufeVon = (s: Stand): Stufe => [...STUFEN].reverse().find(st => hueterBesiegt(s) >= st.ab) ?? STUFEN[0];
export const naechsteStufe = (s: Stand): Stufe | undefined => STUFEN[stufeVon(s).nr];

/**
 * Wie Menschen (Trainer und Hüter) auf eine Herausforderung antworten, je nach Abstand ihrer Stufe zur eigenen:
 *  - zwei Stufen darüber oder mehr: Sie lehnen ab (ein Lehrling ist kein Gegner für einen Großmeister), geben aber einen Hinweis.
 *  - eine Stufe darüber: Sie treten an, aber nach den Regeln ihrer Stufe (mehr Karten je Ort, größere Hand), und sie bekommen
 *    mindestens eine der drei Ortswahlen.
 *  - sonst: wie bisher (es gilt die kleinere Stufe).
 */
export const ABLEHNUNG_AB = 2;
export type Abstand = "unten" | "gleich" | "eins" | "zuhoch";
export const abstandZu = (meine: number, rang: number): Abstand => (rang - meine >= ABLEHNUNG_AB ? "zuhoch" : rang - meine === 1 ? "eins" : rang < meine ? "unten" : "gleich");

export const START_KARTEN = 12;
/**
 * Wie viele Karten das Deck jetzt haben darf: zwölf zum Start und eine mehr für jeden besiegten Menschen der Welt, aber nie unter
 * dem unteren und nie über dem oberen Rand des Bandes der eigenen Stufe.
 */
export function kartenLimit(s: Stand): number {
  const st = stufeVon(s);
  return Math.min(st.kartenMax, st.karten + kartenSchritte(trainerInStufe(s, st.nr)));
}

/** Für die Anzeige: woraus das Limit besteht und was bis zum nächsten Schritt fehlt */
export function fortschritt(s: Stand): {
  limit: number; stufe: Stufe; /** besiegte Trainer aus den Gebieten dieser Stufe */ leute: number; hueter: number;
  /** so viele Trainer insgesamt braucht die nächste Karte (null: das Band ist voll) */ naechste: number | null; /** das Band ist voll: Mehr geht erst mit der nächsten Stufe */ voll: boolean;
} {
  const stufe = stufeVon(s), limit = kartenLimit(s), leute = trainerInStufe(s, stufe.nr);
  const voll = limit >= stufe.kartenMax;
  return { limit, stufe, leute, hueter: hueterBesiegt(s), naechste: voll ? null : SCHRITTE.find(n => n > leute) ?? null, voll };
}

/** Studieren: je so viele Karten ein Stern; Siege über Wesen mit zwei oder drei Sternen: je so viele Siege ein Stern */
export const STUDIERT_JE = 3, STARKE_SIEGE_JE = 3;
export interface SterneTeil { art: "studiert" | "starke"; sterne: number; hat: number; je: number }
export function sterneVerdient(s: Stand): { summe: number; teile: SterneTeil[] } {
  const studiert = Object.values(s.karten).filter(x => x === "studiert").length;
  const teile: SterneTeil[] = [
    { art: "studiert", sterne: Math.floor(studiert / STUDIERT_JE), hat: studiert, je: STUDIERT_JE },
    { art: "starke", sterne: Math.floor((s.siegeStark ?? 0) / STARKE_SIEGE_JE), hat: s.siegeStark ?? 0, je: STARKE_SIEGE_JE },
  ];
  return { summe: teile.reduce((n, t) => n + t.sterne, 0), teile };
}

/** Wie viele Sterne ein Deck mit `karten` Karten haben darf: zwei je Karte zum Start, verdiente Sterne füllen bis drei je Karte auf */
export function sterneMax(s: Stand, karten: number = kartenLimit(s)): number {
  // zwei je Karte zum Start, verdiente Sterne füllen auf, aber nie über den Schnitt der Stufe (Stufe 1: zwei, Stufe 5: drei)
  const deckel = Math.floor(karten * stufeVon(s).sterneSchnitt + 1e-9);
  return Math.max(karten, Math.min(deckel, karten * 2 + sterneVerdient(s).summe));
}
/** So viele Dreisterne-Karten darf das Deck enthalten */
export const dreiMax = (s: Stand): number => stufeVon(s).dreiMax;

/** Wie viele Hüter bis zur nächsten Stufe fehlen (für die Anzeige) */
export function aufstieg(s: Stand): { hueter: number; naechste?: Stufe; fehlt: number } {
  const hueter = hueterBesiegt(s), n = naechsteStufe(s);
  return { hueter, naechste: n, fehlt: n ? Math.max(0, n.ab - hueter) : 0 };
}

/**
 * Wo wartet der nächste Hüter, den man noch nicht besiegt hat? (Reihenfolge der Gebiete)
 * Mit `rang` (Stufe des Hüters je Region) nur einer, der auch antritt: Ein Hüter zwei Stufen über einem lehnt ab, und der Rat darf
 * nicht zu ihm führen (sonst schickt die Burgherrin einen zu sich selbst). Tritt keiner an, bleibt es beim ersten der Reihe.
 */
export function naechsterHueter(s: Stand, rang?: (region: string) => number): { region: string; name: Text; gebiet: Text; /** eine Hüterin (für »sie«, »die«) */ weiblich: boolean } | undefined {
  const offen = SPIELBARE_REGIONEN.filter(r => !s.hueter?.includes(r) && DORFLEUTE[r]?.some(n => n.id === "hueter"));
  const meine = stufeVon(s).nr;
  const region = (rang && offen.find(r => abstandZu(meine, rang(r)) !== "zuhoch")) || offen[0];
  const n = region ? DORFLEUTE[region].find(x => x.id === "hueter") : undefined;
  return region && n ? { region, name: n.name, gebiet: REGIONEN[region].name, weiblich: !!n.look?.endsWith("_w") } : undefined;
}
