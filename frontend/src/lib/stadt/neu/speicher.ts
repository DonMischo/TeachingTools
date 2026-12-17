/**
 * Spielstand des neuen Aufbaus. Gespeichert wird nur der Grundbestand; Straßen, Parzellen, Wege und
 * Einzugsbereiche entstehen beim Laden neu aus den Gebäuden (sie hängen nur von diesen und dem Gelände ab).
 */
import type { Gelaende } from "@/lib/gelaende/gelaende";
import { BAUTEN, type Ware } from "./regeln";
import { legePlan, neueWelt, neuOrdnen, type Gebaeude, type Haus, type Welt } from "./welt";

/** bei jeder Änderung am Format hochzählen: ältere Stände werden dann verworfen statt falsch gelesen */
export const VERSION = 1;

interface Stand {
  v: number; sandkasten?: boolean; seed: number; taler: number; tick: number; naechste: number; rang: number;
  planAb: [number, number] | null;
  lager: Record<string, number>; versorgung: Record<string, number>;
  bauten: Gebaeude[]; haeuser: [number, Haus][]; obdachlos: Haus[]; frei: string[];
  ereignisse: Welt["ereignisse"];
}

export function alsText(w: Welt): string {
  const s: Stand = {
    v: VERSION, sandkasten: w.sandkasten || undefined, seed: w.seed, taler: w.taler, tick: w.tick, naechste: w.naechste, rang: w.rang, planAb: w.planAb,
    lager: w.lager, versorgung: w.versorgung, bauten: w.bauten, haeuser: [...w.haeuser], obdachlos: w.obdachlos,
    frei: [...w.frei], ereignisse: w.ereignisse.slice(-30),
  };
  return JSON.stringify(s);
}

export function ausText(text: string, g: Gelaende): Welt | null {
  try {
    const s = JSON.parse(text) as Stand;
    if (s.v !== VERSION || !Array.isArray(s.bauten) || !Array.isArray(s.haeuser)) return null;
    if (s.bauten.some(b => !(b.art in BAUTEN) || b.i < 0 || b.j < 0 || b.i + b.w > g.n || b.j + b.h > g.n)) return null;
    const w = neueWelt(g, s.seed, !!s.sandkasten);
    Object.assign(w, { taler: s.taler, tick: s.tick, naechste: s.naechste, rang: s.rang, bauten: s.bauten, ereignisse: s.ereignisse ?? [] });
    for (const k of Object.keys(w.lager) as Ware[]) { w.lager[k] = s.lager[k] ?? 0; w.versorgung[k] = s.versorgung[k] ?? 1; }
    w.frei = new Set(s.frei.filter(a => a in BAUTEN)) as Welt["frei"];
    if (s.planAb) legePlan(w, s.planAb[0], s.planAb[1]);
    neuOrdnen(w);
    // Häuser zurück auf ihre Parzellen; fehlt eine (anderes Gelände, neue Regeln), ziehen die Leute um
    const heimatlos = [...s.obdachlos];
    for (const [id, h] of s.haeuser) if (w.nachId.has(id)) w.haeuser.set(id, h); else heimatlos.push(h);
    w.obdachlos = heimatlos;
    return w;
  } catch {
    return null;
  }
}
