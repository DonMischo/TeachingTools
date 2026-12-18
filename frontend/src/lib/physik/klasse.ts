/**
 * Teilesätze je Klasse: was die Lehrkraft für eine Sitzung freigibt.
 *
 * Die Vorgabe hängt als `ToolSession.settings` an der Sitzung (klein: nur
 * Namen). Ohne Vorgabe ist alles frei. Gefiltert werden die Teile der Palette,
 * die Baupläne, die welche enthalten, und die Aufgaben; Verbinder und der
 * bisherige Aufbau bleiben unberührt — es geht ums Anbieten, nicht ums
 * Wegnehmen.
 */
import type { Bauplan } from "./kern/bauplan";
import type { TeilArt } from "./kern/modell";
import { TEILE } from "./kern/teile";
import { AUFGABEN, type Aufgabe } from "./aufgaben";
import { istGeplant, kapitelNachId, teilName } from "./lehrplan";

export interface Vorgabe {
  /** Freigegebene Teilearten; `null` = alle. */
  teile: TeilArt[] | null;
  /** Freigegebene Aufgaben (Ids); `null` = alle. */
  aufgaben: string[] | null;
}

export const FREI: Vorgabe = { teile: null, aufgaben: null };

const ALLE_TEILE = new Set<string>(TEILE.map(t => t.art));
const ALLE_AUFGABEN = new Set(AUFGABEN.map(a => a.id));

const liste = (x: unknown): string[] | null =>
  Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : null;

/** Liest die Sitzungseinstellungen; Unbekanntes fliegt raus, ohne Eintrag ist alles frei. */
export function vorgabeAus(settings: unknown): Vorgabe {
  if (typeof settings !== "object" || settings === null) return FREI;
  const s = settings as Record<string, unknown>;
  const t = liste(s.teile)?.filter(a => ALLE_TEILE.has(a)) as TeilArt[] | undefined;
  const a = liste(s.aufgaben)?.filter(id => ALLE_AUFGABEN.has(id));
  return { teile: t ?? null, aufgaben: a ?? null };
}

/** Wie die Vorgabe in `ToolSession.settings` steht. `null` bleibt weg. */
export function alsEinstellungen(v: Vorgabe): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if (v.teile) o.teile = v.teile;
  if (v.aufgaben) o.aufgaben = v.aufgaben;
  return o;
}

export const teilErlaubt = (v: Vorgabe, art: TeilArt): boolean => !v.teile || v.teile.includes(art);

/** Ein Bauplan ist erlaubt, wenn jedes seiner Teile es ist. */
export const bauplanErlaubt = (v: Vorgabe, p: Bauplan): boolean => p.aufbau.teile.every(t => teilErlaubt(v, t.art));

export const aufgabeErlaubt = (v: Vorgabe, a: Aufgabe): boolean => !v.aufgaben || v.aufgaben.includes(a.id);

/** Die Teile eines Lehrplan-Kapitels, die es schon gibt — als Startpunkt für eine Freigabe. */
export function teileDesKapitels(kapitelId: string): TeilArt[] {
  const k = kapitelNachId(kapitelId);
  if (!k) return [];
  return k.bauteile.filter(n => !istGeplant(n)).map(teilName).filter((n): n is TeilArt => ALLE_TEILE.has(n));
}

/** Die Aufgaben eines Lehrplan-Kapitels. */
export const aufgabenDesKapitels = (kapitelId: string): string[] => AUFGABEN.filter(a => a.kapitel === kapitelId).map(a => a.id);
