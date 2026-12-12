/**
 * Erfolge des Bestiariums: Gerüst für spätere Erfolge. Es sind absichtlich noch KEINE definiert (`ERFOLGE` ist leer): Andere Arbeiten
 * fügen neue Gebiete hinzu, danach legt man die Erfolge an. Dieses Gerüst liefert:
 *
 *  - die Ereignisse (`ErfolgEreignis`), die das Spiel an den passenden Stellen meldet (Haken in Bestiarium.tsx über `useErfolge().melde`),
 *  - die Beschreibung eines Erfolgs (`ErfolgDef`) und den Speicherort im Spielstand (`Stand.erfolge`: Kennung → Zeitpunkt),
 *  - die reine Prüfung `pruefeErfolge`, die bei jedem Ereignis die passenden Definitionen ansieht und neue Erfolge einträgt.
 *
 * Einen Erfolg anlegen: in `ERFOLGE` einen Eintrag ergänzen (oder zur Laufzeit `registriere` aufrufen), zum Beispiel
 *   { id: "erster_hueter", name: T("Wegbereiter", "Pathfinder"), text: T("Besiege deinen ersten Hüter.", "Beat your first keeper."),
 *     icon: "🏆", bei: ["hueter_besiegt"], pruefe: s => (s.hueter?.length ?? 0) >= 1 }
 * Reine Rechnung, ohne React.
 */
import type { Text } from "./daten";
import type { Stand } from "./stand";

/** Gegner eines Duells, wie ihn die Erfolge unterscheiden */
export type ErfolgGegner = "wesen" | "trainer" | "hueter" | "arena" | "verlies" | "mimik";

/** Alles, was das Spiel für Erfolge meldet (jeweils nach der Spiellogik, der Spielstand ist schon aktuell) */
export type ErfolgEreignis =
  /** der Spielstand hat sich geändert (Zählerstände prüfen; Bestiarium.tsx meldet es gebündelt) */
  | { typ: "stand" }
  /** eine Karte kam dazu (neu oder doppelt), `quelle` sagt woher */
  | { typ: "karte"; id: string; doppelt: boolean; quelle: "begegnung" | "duell" | "trainer" | "tausch" | "truhe" | "verlies" | "ritual" | "geschenk" }
  | { typ: "studiert"; id: string }
  | { typ: "duell"; ergebnis: "sieg0" | "sieg1" | "remis" | "aufgegeben"; gegner: ErfolgGegner; rang?: number; auto?: boolean; schnell?: boolean; verhaeltnis?: number }
  | { typ: "hueter_besiegt"; region: string }
  | { typ: "trainer_besiegt"; key: string; zaehlt: boolean }
  | { typ: "gebiet_betreten"; ort: string; region: string }
  | { typ: "stufe"; nr: number }
  | { typ: "kartenlimit"; limit: number }
  | { typ: "gefertigt"; id: string }
  | { typ: "geruecht"; id: string }
  | { typ: "geschlafen"; wo: "bett" | "lager"; nachts: boolean }
  | { typ: "ritual"; tat: "feuer" | "stein" | "klopfen" | "boss"; erschienen: boolean }
  | { typ: "verlies_geschafft"; key: string; region: string }
  | { typ: "handel"; art: "kauf" | "verkauf"; id: string }
  | { typ: "stadtereignis"; id: string }
  | { typ: "marker_besucht"; art: string; ort: string };
export type ErfolgTyp = ErfolgEreignis["typ"];

export interface ErfolgDef {
  id: string;
  name: Text;
  text: Text;
  icon: string;
  /** Wird erst gezeigt, wenn er errungen ist */
  geheim?: boolean;
  /** Bei welchen Ereignissen die Prüfung läuft (leer: bei jedem) */
  bei?: ErfolgTyp[];
  /** Ist der Erfolg jetzt errungen? Der Spielstand ist schon aktuell, `e` das Ereignis, das die Prüfung ausgelöst hat */
  pruefe(s: Stand, e: ErfolgEreignis): boolean;
  /** Fortschritt für die Anzeige (zum Beispiel 3 von 10 Karten) */
  fortschritt?(s: Stand): { hat: number; ziel: number };
}

/** Die Erfolge des Spiels: noch keine (siehe Kopf der Datei) */
export const ERFOLGE: ErfolgDef[] = [];

/** Fügt Erfolge hinzu (jede Kennung nur einmal): für spätere Arbeiten und für Tests */
export function registriere(defs: ErfolgDef[], liste: ErfolgDef[] = ERFOLGE): void {
  for (const d of defs) if (!liste.some(x => x.id === d.id)) liste.push(d);
}
export const hatErfolg = (s: Pick<Stand, "erfolge">, id: string): boolean => !!s.erfolge?.[id];

/** Prüft ein Ereignis gegen alle noch nicht errungenen Erfolge. Ohne neue Erfolge kommt derselbe Stand zurück (kein neues Rendern). */
export function pruefeErfolge(s: Stand, e: ErfolgEreignis, defs: ErfolgDef[] = ERFOLGE, jetzt = Date.now()): { stand: Stand; neu: ErfolgDef[] } {
  if (!defs.length) return { stand: s, neu: [] };
  const neu = defs.filter(d => !hatErfolg(s, d.id) && (!d.bei || d.bei.includes(e.typ)) && d.pruefe(s, e));
  if (!neu.length) return { stand: s, neu: [] };
  return { stand: { ...s, erfolge: { ...s.erfolge, ...Object.fromEntries(neu.map(d => [d.id, jetzt])) } }, neu };
}
