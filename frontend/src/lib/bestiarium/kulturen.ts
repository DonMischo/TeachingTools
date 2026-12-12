/**
 * Kulturdörfer: Neben dem europäischen Dorf bekommt jede große Erzähltradition ihr eigenes Dorf. Die Wesen wohnen dort, wo ihre Kultur
 * zu Hause ist, und das europäische Dorf und der Wald werden dadurch nicht mehr von den Wesen der ganzen Welt bevölkert.
 *
 * Dieses Modul ist der Plan: Wer wohnt wo, wie heißt das Dorf, auf welcher Stufe liegt es. Es greift erst ins Spiel ein, wenn ein Dorf
 * gebaut ist (`GEBAUT`): Karte, Bilder, 3D-Bauten, Dorfleute und geprüfte Texte brauchen die Pipeline der übrigen Regionen
 * (scripts/bestiarium, docs/bestiarium-kulturdoerfer.md). Solange ein Dorf fehlt, bleiben seine Wesen, wo sie sind.
 *
 * Stufen: Die Dörfer liegen auf den Stufen 2 bis 4, nach dem Anspruch der Wesen (Sterne, Duelle, Legenden). Das europäische Dorf, der
 * Wald und das Gewässer bleiben die erste Stufe; so lernt man das Spiel zu Hause, bevor man in die Ferne reist.
 */
import { KARTEN, type Karte } from "./daten";
import { GEBAUT, KULTURDOERFER, dorfFuer } from "./kulturdaten";

export { GEBAUT, KULTURDOERFER };
export type { Kulturdorf } from "./kulturdaten";

/** Zu welchem Kulturdorf eine Karte gehört (null: europäische und neue Sagen bleiben im europäischen Dorf und den übrigen Regionen) */
export const kulturdorfVon = (k: Karte): string | null => dorfFuer(k);

/** Die Wesen jedes Kulturdorfs (alle Karten, unabhängig davon, ob das Dorf schon gebaut ist) */
export const WESEN_JE_DORF: Record<string, Karte[]> = Object.fromEntries(KULTURDOERFER.map(d => [d.region, [] as Karte[]]));
for (const k of KARTEN) { const d = dorfFuer(k); if (d) WESEN_JE_DORF[d].push(k); }

/** Schwierigkeit eines Dorfs aus seinen Wesen: mittlere Sterne, dazu ein Zuschlag für Legenden und Duelle (Hüter-Stärke) */
export function kulturAnspruch(region: string): number {
  const w = WESEN_JE_DORF[region] ?? [];
  if (!w.length) return 0;
  const sterne = w.reduce((n, k) => n + k.sterne, 0) / w.length;
  const legenden = w.filter(k => k.begegnung === "legendary_duel").length / w.length;
  const duelle = w.filter(k => k.begegnung === "duel" || k.begegnung === "legendary_duel").length / w.length;
  return sterne + 3 * legenden + 0.5 * duelle;
}

/** Stufe eines Dorfs (2 bis 4): die leichtesten Dörfer zuerst, gleichmäßig verteilt */
export const kulturStufe = (region: string): number => {
  const rang = [...KULTURDOERFER].sort((a, b) => kulturAnspruch(a.region) - kulturAnspruch(b.region) || a.region.localeCompare(b.region)).findIndex(d => d.region === region);
  return rang < 0 ? 0 : 2 + Math.min(2, Math.floor((rang * 3) / KULTURDOERFER.length));
};

/** Region, in der eine Karte tatsächlich wohnt: im Kulturdorf, sobald es gebaut ist, sonst wie in den Daten */
export const wohnort = (k: Karte): string => { const d = dorfFuer(k); return d && GEBAUT.includes(d) ? d : k.region; };

/** Wie viele Wesen die Kulturdörfer den europäischen Regionen abnehmen (Dorf und Wald), wenn alle gebaut sind: die Entlastung */
export function entlastung(): Record<string, number> {
  const aus: Record<string, number> = {};
  for (const k of KARTEN) if (dorfFuer(k)) aus[k.herkunft ?? k.region] = (aus[k.herkunft ?? k.region] ?? 0) + 1;
  return aus;
}
