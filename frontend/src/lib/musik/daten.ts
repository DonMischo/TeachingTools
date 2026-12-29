/** Alle Einträge des Kompendiums und wer auf wen zeigt. Quelle der JSON-Dateien: data/musik_kompendium (bauen.mjs). */
import INSTR from "./daten/instrumente.json";
import STIL from "./daten/stile.json";
import EPOCHE from "./daten/epochen.json";
import { BEGRIFFE } from "./begriffe";
import { falte } from "./text";
import type { Eintrag, Epoche, Instrument, Region, Stil } from "./typen";

export const INSTRUMENTE = INSTR as unknown as Instrument[];
export const STILE = STIL as unknown as Stil[];
export const EPOCHEN = EPOCHE as unknown as Epoche[];
export { BEGRIFFE };
export const ALLE: Eintrag[] = [...INSTRUMENTE, ...STILE, ...EPOCHEN, ...BEGRIFFE];
const NACH_ID = new Map(ALLE.map(e => [e.id, e]));
export const eintrag = (id: string) => NACH_ID.get(id);

/** Wo ein Instrument vorkommt und in welchen Epochen eine Richtung steht. */
export const stileMit = (id: string) => STILE.filter(s => s.instrumente.includes(id));
export const epochenMit = (id: string) => EPOCHEN.filter(e => e.instrumente.includes(id) || e.stile.includes(id));

const suchtext = new Map(ALLE.map(e => [e.id, falte([e.name, ...("auch" in e ? e.auch ?? [] : []), "ort" in e ? e.ort : ""].join(" "))]));
/** Alle Wörter müssen in Name, anderen Namen oder Ort vorkommen. */
export const passt = (id: string, suche: string) => falte(suche).split(/\s+/).every(w => suchtext.get(id)!.includes(w));
export const inRegion = (e: { regionen: Region[] }, r: Region | null) => !r || e.regionen.includes(r);
