/**
 * Ruhe-Safari: Erfolge der Klasse auf diesem Gerät (nur wenn die Lehrkraft sie
 * einschaltet). /erfolge liest sie über lib/erfolge/register.ts.
 */
import { SZENEN } from "./szenen";
import type { Zusammenfassung } from "./logik";

export interface ErfolgStand {
  sitzungen: number;
  ruheMinuten: number;
  besteSitzungMinuten: number;
  /** »szene:tier« */
  tiere: string[];
  selten: string[];
  episch: string[];
}

export const ERFOLG_SCHLUESSEL = "hp_ruhesafari_erfolge";

export const leererStand = (): ErfolgStand => ({ sitzungen: 0, ruheMinuten: 0, besteSitzungMinuten: 0, tiere: [], selten: [], episch: [] });

export function ladeErfolge(): ErfolgStand {
  try {
    const roh = localStorage.getItem(ERFOLG_SCHLUESSEL);
    return roh ? { ...leererStand(), ...JSON.parse(roh) } : leererStand();
  } catch {
    return leererStand();
  }
}

export function speichereErfolge(s: ErfolgStand) {
  try { localStorage.setItem(ERFOLG_SCHLUESSEL, JSON.stringify(s)); } catch { /* voll */ }
}

/** Trägt eine beendete Sitzung ein (rein, ohne Speicher). */
export function eintragen(s: ErfolgStand, z: Zusammenfassung, szene: string): ErfolgStand {
  const dazu = (liste: string[], neu: string[]) => [...new Set([...liste, ...neu.map(t => `${szene}:${t}`)])];
  return {
    sitzungen: s.sitzungen + 1,
    ruheMinuten: s.ruheMinuten + z.ruheMinuten,
    besteSitzungMinuten: Math.max(s.besteSitzungMinuten, z.ruheMinuten),
    tiere: dazu(s.tiere, z.tiere),
    selten: dazu(s.selten, z.selten),
    episch: dazu(s.episch ?? [], z.episch),
  };
}

export interface RuheErfolg {
  id: string;
  icon: string;
  name: string;
  text: string;
  ziel: number;
  wert: (s: ErfolgStand) => number;
}

const ALLE_SELTENEN = SZENEN.flatMap(sz => sz.tiere.filter(t => t.seltenheit === "selten" || t.seltenheit === "episch").map(t => `${sz.id}:${t.id}`));

export const ERFOLGE: RuheErfolg[] = [
  { id: "erste-sichtung", icon: "👀", name: "Erste Sichtung", text: "Ein Tier hat sich gezeigt.", ziel: 1, wert: s => s.tiere.length },
  { id: "erste-seltene", icon: "✨", name: "Erste seltene Sichtung", text: "Ein seltenes Tier kam aus dem Versteck.", ziel: 1, wert: s => s.selten.length },
  { id: "erste-epische", icon: "🌟", name: "Episch!", text: "Ein episches Tier hat sich gezeigt.", ziel: 1, wert: s => (s.episch ?? []).length },
  { id: "ganze-stunde", icon: "🕰️", name: "Eine ganze Stunde ruhig", text: "45 ruhige Minuten in einer Sitzung – eine Schulstunde.", ziel: 45, wert: s => s.besteSitzungMinuten },
  ...SZENEN.map(sz => ({
    id: `${sz.id}-komplett`, icon: sz.icon, name: `${sz.name} komplett`, text: `Alle Tiere der Szene »${sz.name}« gesehen.`,
    ziel: sz.tiere.length, wert: (s: ErfolgStand) => s.tiere.filter(t => t.startsWith(`${sz.id}:`)).length,
  })),
  { id: "alle-seltenen", icon: "🌟", name: "Alle Seltenen", text: "Jedes seltene und epische Tier aller Szenen gesehen.", ziel: ALLE_SELTENEN.length,
    wert: s => s.selten.filter(t => ALLE_SELTENEN.includes(t)).length },
  { id: "zehn-safaris", icon: "🧭", name: "Zehn Safaris", text: "Zehn Sitzungen bis zum Ende.", ziel: 10, wert: s => s.sitzungen },
  { id: "fuenf-stunden", icon: "🌙", name: "Fünf Stunden Stille", text: "Zusammen 300 ruhige Minuten.", ziel: 300, wert: s => s.ruheMinuten },
];
