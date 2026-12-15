/**
 * Fundstellen im Verlies: Neben den Begegnungen liegen Erzadern in den Gängen. Wer sie abbaut, bekommt Material für die Schmiede.
 *
 *  - Jede Ader lässt sich gleich abbauen, auch vor den Begegnungen. Sie liegen über den Gang verteilt (`ab`: an welcher Stelle), die
 *    Wächter tiefer im Gang sind stärker.
 *  - Zufall (fest je Verlies, Besuch und Ader, damit nichts gewürfelt wird, wenn man wiederkommt): Eine Ader kann bewacht sein.
 *    Dann löst das Abbauen einen Hinterhalt aus, eine Begegnung, die stärker ist als die an dieser Stelle des Gangs (eine Karte mehr, die
 *    besten Angreifer aus der Tiefe). Erst wer sie besiegt, bekommt das Material und dazu ein besseres Stück als Beute. Wer den
 *    Hinterhalt verliert, hat Karten verbraucht, aber die Ader bleibt, solange er noch Karten hat.
 *  - Abbauen ist das Erz-Minispiel des TaskCrawlers (ein Hieb im Takt zählt doppelt). Ist die Ader bewacht, wacht beim Abbau ihr
 *    Wächter auf. Dann kann man sich zuerst mit einem Minispiel wehren (eines der Stationsspiele, fest je Ader), bis zu drei Versuche:
 *    Gelingt es, gibt es Material und Beute ohne Karten; erst nach dem dritten Fehlversuch entscheiden die Karten (Hinterhalt).
 *    Wie schwer die Minispiele sind, richtet sich nach dem Verlies (minispielStufe).
 *  - Spaß-Verliese haben eine Ader ohne Hinterhalt.
 */
import { KAMPF_ARTEN, type KampfArt, type Stufe } from "@/lib/gebaeude/kampf";
import { type Karte } from "./daten";
import { REGION_TIEFE } from "./gegner";
import { verliesMaterial } from "./gegenstaende";
import type { Stand } from "./stand";
import { ANGREIFER_MAX, SCHWEREN, freieKarten, gangIn, raumErgebnis, raumWert, type Raum, type RaumErgebnis, type Verlies } from "./verlies";
import { zufallAus } from "./welt";

/** Tiefe der Gegend für das Material: der Rang des Hüters der Region, in schweren Verliesen etwas mehr (wie die Belohnung am Ende) */
export const verliesTiefe = (v: Pick<Verlies, "region" | "schwere">): number => (REGION_TIEFE[v.region] ?? 2) + Math.max(0, SCHWEREN.indexOf(v.schwere) - 1);

/** So viele Adern liegen im Verlies: eine bis drei, mit der Länge des Gangs mehr */
export const anzahlFunde = (v: Pick<Verlies, "raeume" | "spass">): number => (v.spass ? 1 : Math.min(3, 1 + Math.floor(v.raeume.length / 3)));

/** So viele Begegnungen muss man geschafft haben, damit diese Ader erreichbar ist (über den Gang verteilt, die letzte vor dem Ende) */
export function freigabeAb(v: Pick<Verlies, "raeume" | "spass">, f: number): number {
  const n = v.raeume.length, m = anzahlFunde(v);
  return Math.min(Math.max(1, n - 1), Math.max(1, Math.ceil(((f + 1) * n) / (m + 1))));
}

const SCHWERE_ZUSCHLAG: Record<string, number> = { normal: 0, schwer: 0.05, episch: 0.1, legendaer: 0.15 };
/** Wie wahrscheinlich eine Ader bewacht ist: tiefer und in schwereren Verliesen eher */
export function hinterhaltChance(v: Pick<Verlies, "raeume" | "spass" | "schwere">, f: number): number {
  if (v.spass) return 0;
  const m = anzahlFunde(v);
  const tief = m > 1 ? f / (m - 1) : 0.5;
  return Math.min(0.9, 0.25 + 0.45 * tief + (SCHWERE_ZUSCHLAG[v.schwere] ?? 0));
}

export interface Fundstelle {
  nr: number;
  /** so viele Begegnungen müssen geschafft sein */
  ab: number;
  /** der Hinterhalt, der hier wartet (null: unbewacht) */
  hinterhalt: Raum | null;
  /** das Stück, das die Ader gibt, und die Beute für den Hinterhalt */
  material: string; beute: string;
}

/**
 * Die Adern eines Verlieses. `mal` ist der Besuch, `tiefe` die Tiefe der Gegend (wie bei verliesMaterial).
 * Der Hinterhalt nimmt die stärksten Karten aus der Tiefe des Gangs: eine Karte mehr als die Begegnung an dieser Stelle (höchstens sechs).
 */
export function fundstellen(v: Verlies, mal: number, tiefe: number, karteMit: (id: string) => Karte | undefined): Fundstelle[] {
  const m = anzahlFunde(v);
  return Array.from({ length: m }, (_, f) => {
    const ab = freigabeAb(v, f);
    const rnd = zufallAus(`${v.key}:${mal}:fund${f}`);
    const bewacht = rnd() < hinterhaltChance(v, f);
    const stelle = Math.min(v.raeume.length - 1, ab);
    const zahl = Math.min(ANGREIFER_MAX, (v.raeume[stelle]?.angreifer.length ?? 1) + 1);
    const aus = new Set<string>(), staerkste: { id: string; w: number }[] = [];
    for (const r of v.raeume.slice(Math.max(0, stelle - 1))) for (const id of r.angreifer) if (!aus.has(id)) { aus.add(id); staerkste.push({ id, w: raumWert(karteMit(id), v.haupt, v.neben) }); }
    const hinterhalt: Raum | null = bewacht
      ? { angreifer: staerkste.sort((a, b) => b.w - a.w || a.id.localeCompare(b.id)).slice(0, zahl).map(x => x.id).reverse() }
      : null;
    return {
      nr: f, ab, hinterhalt,
      material: verliesMaterial(`${v.key}:ader${f}`, mal, 1, tiefe, v.legendaer, v.spass)[0] ?? "silbererz",
      beute: verliesMaterial(`${v.key}:beute${f}`, mal, 1, tiefe + 1, v.legendaer, v.spass)[0] ?? "silbererz",
    };
  });
}

export type FundStatus = "gesperrt" | "hinterhalt" | "bereit" | "gehoben";
/** Wie es um eine Ader steht: noch nicht erreichbar, bewacht, abbaubar oder schon abgebaut */
export function fundStatus(s: Stand, v: Verlies, fund: Fundstelle): FundStatus {
  const gang = gangIn(s, v.key);
  if (!gang || fund.nr < 0 || fund.nr >= anzahlFunde(v)) return "gesperrt";   // keine solche Ader
  if (gang.funde?.includes(fund.nr)) return "gehoben";
  return fund.hinterhalt && !gang.besiegt?.includes(fund.nr) ? "hinterhalt" : "bereit";
}

/** Eine unbewachte Ader abbauen: Das Stück kommt in die Tasche */
export function hebeFund(s: Stand, v: Verlies, fund: Fundstelle): { stand: Stand; stoffe: string[] } {
  const gang = gangIn(s, v.key);
  if (!gang || fundStatus(s, v, fund) !== "bereit") return { stand: s, stoffe: [] };
  return { stand: { ...s, tasche: [...s.tasche, fund.material], verlies: { ...gang, funde: [...(gang.funde ?? []), fund.nr] } }, stoffe: [fund.material] };
}

/** So oft darf man sich mit einem Minispiel gegen den Wächter einer Ader wehren; danach entscheiden die Karten */
export const WAECHTER_VERSUCHE = 3;

/** Wie schwer die Minispiele im Verlies sind (Stufen des TaskCrawlers): Spaß- und normale Verliese leicht, schwere mittel, epische und legendäre schwer */
export function minispielStufe(v: Pick<Verlies, "spass" | "schwere">): Exclude<Stufe, "aus"> {
  if (v.spass || v.schwere === "normal") return "leicht";
  return v.schwere === "schwer" ? "mittel" : "schwer";
}

/** Welches Minispiel der Wächter einer Ader spielt: fest je Verlies und Ader, wer es noch einmal versucht, trifft dasselbe */
export const waechterSpiel = (v: Pick<Verlies, "key">, nr: number): KampfArt =>
  KAMPF_ARTEN[Math.floor(zufallAus(`${v.key}:waechter${nr}`)() * KAMPF_ARTEN.length)];

/** Ist der Wächter dieser Ader wach: wie oft das Minispiel gegen ihn verloren ging; null, solange er schläft oder keiner da ist */
export function waechterStand(s: Stand, v: Verlies, fund: Fundstelle): number | null {
  if (fundStatus(s, v, fund) !== "hinterhalt") return null;
  return gangIn(s, v.key)?.wach?.[fund.nr] ?? null;
}

/** Eine bewachte Ader ist abgebaut: Ihr Wächter wacht auf und stellt sich in den Weg */
export function weckeWaechter(s: Stand, v: Verlies, fund: Fundstelle): Stand {
  const gang = gangIn(s, v.key);
  if (!gang || fundStatus(s, v, fund) !== "hinterhalt" || gang.wach?.[fund.nr] !== undefined) return s;
  return { ...s, verlies: { ...gang, wach: { ...gang.wach, [fund.nr]: 0 } } };
}

/** Das Minispiel gegen den Wächter ging verloren: Das zählt. `uebrig`: so viele Versuche bleiben (0: jetzt entscheiden die Karten) */
export function waechterVerloren(s: Stand, v: Verlies, fund: Fundstelle): { stand: Stand; uebrig: number } {
  const gang = gangIn(s, v.key);
  const bisher = waechterStand(s, v, fund);
  if (!gang || bisher === null) return { stand: s, uebrig: 0 };
  const jetzt = Math.min(WAECHTER_VERSUCHE, bisher + 1);
  return { stand: { ...s, verlies: { ...gang, wach: { ...gang.wach, [fund.nr]: jetzt } } }, uebrig: WAECHTER_VERSUCHE - jetzt };
}

/**
 * Den Wächter im Minispiel abgewehrt (solange Versuche übrig sind): wie ein Sieg im Hinterhalt, nur ohne Karten.
 * Die Ader ist abgebaut, Material und Beute kommen in die Tasche.
 */
export function hinterhaltAbgewehrt(s: Stand, v: Verlies, fund: Fundstelle): { stand: Stand; stoffe: string[] } {
  const gang = gangIn(s, v.key);
  const w = waechterStand(s, v, fund);
  if (!gang || w === null || w >= WAECHTER_VERSUCHE) return { stand: s, stoffe: [] };
  const stoffe = [fund.material, fund.beute];
  const wach = { ...gang.wach };
  delete wach[fund.nr];
  return {
    stand: { ...s, tasche: [...s.tasche, ...stoffe], verlies: { ...gang, funde: [...(gang.funde ?? []), fund.nr], besiegt: [...(gang.besiegt ?? []), fund.nr], wach } },
    stoffe,
  };
}

/** Der Hinterhalt als Verlies mit einer einzigen Begegnung: So rechnet raumErgebnis wie bei jeder Begegnung */
export const hinterhaltVerlies = (v: Verlies, fund: Fundstelle): Verlies => ({ ...v, raeume: [fund.hinterhalt ?? { angreifer: [] }] });

/** Wie der Hinterhalt ausgeht, wenn du diese Karten einsetzt (ohne etwas zu verändern) */
export const hinterhaltErgebnis = (v: Verlies, fund: Fundstelle, eigene: string[], karteMit: (id: string) => Karte | undefined, studiert: readonly string[] = []): RaumErgebnis =>
  raumErgebnis(hinterhaltVerlies(v, fund), 0, eigene, karteMit, studiert);

/**
 * Den Hinterhalt ausfechten: Die eingesetzten Karten sind verbraucht, auch wenn er verloren geht. Bei einem Sieg wird die Ader abgebaut,
 * und die Beute kommt dazu.
 */
export function hinterhaltKampf(s: Stand, v: Verlies, fund: Fundstelle, eigene: string[], karteMit: (id: string) => Karte | undefined, studiert: readonly string[] = []): { stand: Stand; ergebnis: RaumErgebnis; stoffe: string[] } {
  const gang = gangIn(s, v.key);
  const kein = { stand: s, stoffe: [] as string[] };
  if (!gang || fundStatus(s, v, fund) !== "hinterhalt") return { ...kein, ergebnis: { ...hinterhaltErgebnis(v, fund, [], karteMit, studiert), sieg: false } };
  const erlaubte = freieKarten(gang, gang.deck ?? eigene);
  const frei = eigene.filter(id => erlaubte.includes(id));
  const ergebnis = hinterhaltErgebnis(v, fund, frei, karteMit, studiert);
  if (!frei.length || frei.length !== eigene.length || frei.length > ergebnis.erlaubt) return { ...kein, ergebnis: { ...ergebnis, sieg: false } };
  const verbraucht = [...gang.verbraucht, ...frei];
  if (!ergebnis.sieg) return { stand: { ...s, verlies: { ...gang, verbraucht } }, ergebnis, stoffe: [] };
  const stoffe = [fund.material, fund.beute];
  return {
    stand: { ...s, tasche: [...s.tasche, ...stoffe], verlies: { ...gang, verbraucht, funde: [...(gang.funde ?? []), fund.nr], besiegt: [...(gang.besiegt ?? []), fund.nr] } },
    ergebnis, stoffe,
  };
}
