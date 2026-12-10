/**
 * Fortschritt und Erfolge der Hacking-Spiele.
 *
 * Der Stand liegt im Browser unter `hp_hacking_stand` (ohne Konto nutzbar, auch an TaskCrawler-Stationen):
 * Bestwerte, Runden und Siege je Spiel, gelöste Ebenen und Aufgaben, kleine Marken für besondere Taten.
 * Jeder Erfolg liest nur Zahlen aus dem Stand – die Übersicht /erfolge liest denselben Schlüssel.
 */
import { AUFGABEN } from "./assembler";
import { EBENEN } from "./segmente";
import { SPIELE, type SpielId } from "./spiele";

export const SPEICHER = "hp_hacking_stand";
export const EREIGNIS = "hx-erfolg";

export interface Stand {
  best: Partial<Record<SpielId, number>>;
  runden: Partial<Record<SpielId, number>>;
  siege: Partial<Record<SpielId, number>>;
  /** Beste Punkte je Ebene des Segment-Hacks (0 = noch nicht geschafft). */
  segmente: number[];
  /** Beste Punkte je Aufgabe im Assembler (0 = noch nicht gelöst). */
  assembler: number[];
  /** Besondere Taten, z. B. »klammer«, »tab«, »kurz:durch«. */
  marken: string[];
}

export const leer = (): Stand => ({ best: {}, runden: {}, siege: {}, segmente: [], assembler: [], marken: [] });

export function sauber(roh: unknown): Stand {
  const s = (roh && typeof roh === "object" ? roh : {}) as Partial<Stand>;
  const obj = <T>(x: unknown): T => (x && typeof x === "object" && !Array.isArray(x) ? x : {}) as T;
  const zahlen = (x: unknown) => (Array.isArray(x) ? x.map(v => (typeof v === "number" && Number.isFinite(v) ? v : 0)) : []);
  return {
    best: obj(s.best), runden: obj(s.runden), siege: obj(s.siege),
    segmente: zahlen(s.segmente), assembler: zahlen(s.assembler),
    marken: Array.isArray(s.marken) ? s.marken.filter(x => typeof x === "string") : [],
  };
}

export function lade(): Stand {
  try {
    const roh = localStorage.getItem(SPEICHER);
    return sauber(roh ? JSON.parse(roh) : null);
  } catch {
    return leer();
  }
}

/** Liest, ändert, speichert – meldet neue Erfolge (auch per Fensterereignis, damit die Oberfläche sie zeigen kann). */
export function melde(aendern: (s: Stand) => Stand): Erfolg[] {
  const vorher = lade();
  const nachher = aendern(sauber(JSON.parse(JSON.stringify(vorher))));
  try { localStorage.setItem(SPEICHER, JSON.stringify(nachher)); } catch { /* privates Fenster */ }
  const neu = ERFOLGE.filter(e => e.wert(vorher) < e.ziel && e.wert(nachher) >= e.ziel);
  if (neu.length && typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EREIGNIS, { detail: neu }));
  return neu;
}

const mehr = (a: Partial<Record<SpielId, number>>, id: SpielId, n = 1) => ({ ...a, [id]: (a[id] ?? 0) + n });

/** Ende einer Runde: Punkte 0 heißt nicht geschafft. */
export const rundeEnde = (id: SpielId, punkte: number) => melde(s => ({
  ...s,
  runden: mehr(s.runden, id),
  siege: punkte > 0 ? mehr(s.siege, id) : s.siege,
  best: { ...s.best, [id]: Math.max(s.best[id] ?? 0, punkte) },
}));

export const markiere = (marke: string) => melde(s => (s.marken.includes(marke) ? s : { ...s, marken: [...s.marken, marke] }));

const setzeIn = (liste: number[], k: number, punkte: number) => {
  const l = [...liste];
  while (l.length <= k) l.push(0);
  l[k] = Math.max(l[k], punkte);
  return l;
};
export const segmenteEbene = (k: number, punkte: number) => melde(s => ({ ...s, segmente: setzeIn(s.segmente, k, punkte) }));
export const assemblerAufgabe = (k: number, punkte: number) => melde(s => ({ ...s, assembler: setzeIn(s.assembler, k, punkte) }));

const summe = (a: Partial<Record<SpielId, number>>) => Object.values(a).reduce<number>((n, x) => n + (x ?? 0), 0);
const gespielt = (s: Stand) => SPIELE.filter(g => (s.runden[g.id] ?? 0) > 0).length;
const hat = (s: Stand, m: string) => (s.marken.includes(m) ? 1 : 0);

export type Gruppe = "Im Netz" | "Geschick" | "Wissen";
export interface Erfolg { id: string; gruppe: Gruppe; icon: string; name: string; text: string; ziel: number; wert: (s: Stand) => number }

export const ERFOLGE: Erfolg[] = [
  { id: "erster-hack", gruppe: "Im Netz", icon: "🔓", name: "Erster Hack", text: "Schaffe ein Spiel zum ersten Mal.", ziel: 1, wert: s => summe(s.siege) },
  { id: "zehn-siege", gruppe: "Im Netz", icon: "🔑", name: "Zehnmal drin", text: "Schaffe zehn Runden.", ziel: 10, wert: s => summe(s.siege) },
  { id: "neugierig", gruppe: "Im Netz", icon: "🧭", name: "Neugierig", text: "Spiele acht verschiedene Spiele an.", ziel: 8, wert: gespielt },
  { id: "rundreise", gruppe: "Im Netz", icon: "🖥️", name: "Rundreise über die Platine", text: "Spiele alle Spiele einmal an.", ziel: SPIELE.length, wert: gespielt },
  { id: "tausend", gruppe: "Im Netz", icon: "💾", name: "Tausend Punkte", text: "Alle Bestwerte zusammen: 1000 Punkte.", ziel: 1000, wert: s => summe(s.best) },
  { id: "fuenftausend", gruppe: "Im Netz", icon: "💽", name: "Datenberg", text: "Alle Bestwerte zusammen: 5000 Punkte.", ziel: 5000, wert: s => summe(s.best) },
  { id: "breach-6", gruppe: "Geschick", icon: "🧬", name: "Sechser-Matrix", text: "Knacke im Breach-Protokoll alle drei Folgen auf der 6×6-Matrix.", ziel: 1, wert: s => hat(s, "breach-mittel") },
  { id: "breach-7", gruppe: "Geschick", icon: "🧬", name: "Siebener-Matrix", text: "Knacke im Breach-Protokoll alle drei Folgen auf der 7×7-Matrix.", ziel: 1, wert: s => hat(s, "breach-schwer") },
  { id: "quickhack", gruppe: "Geschick", icon: "⚡", name: "Strategin", text: "Gewinne ein Gefecht bei den Quickhacks.", ziel: 1, wert: s => s.siege.quickhack ?? 0 },
  { id: "geisterhand", gruppe: "Geschick", icon: "👻", name: "Geisterhand", text: "Knacke einen Server im Konsolen-Hack ohne einen einzigen falschen Login.", ziel: 1, wert: s => hat(s, "konsole-sauber") },
  { id: "segmente-halb", gruppe: "Geschick", icon: "🦠", name: "Halbes Rad", text: "Schaffe vier Ebenen im Segment-Hack.", ziel: 4, wert: s => s.segmente.filter(p => p > 0).length },
  { id: "segmente-alle", gruppe: "Geschick", icon: "🦠", name: "Kernschmelze überlebt", text: "Schaffe alle Ebenen im Segment-Hack.", ziel: EBENEN.length, wert: s => s.segmente.filter(p => p > 0).length },
  { id: "klammer", gruppe: "Wissen", icon: "🧩", name: "Klammer-Trick", text: "Benutze im Terminal-Knacker ein Klammerpaar.", ziel: 1, wert: s => hat(s, "klammer") },
  { id: "tab", gruppe: "Wissen", icon: "⌨️", name: "Tab-Taste", text: "Vervollständige im Konsolen-Hack einen Namen mit der Tab-Taste.", ziel: 1, wert: s => hat(s, "tab") },
  { id: "assembler-drei", gruppe: "Wissen", icon: "🧮", name: "Erste Programme", text: "Löse drei Aufgaben im Assembler.", ziel: 3, wert: s => s.assembler.filter(p => p > 0).length },
  { id: "assembler-alle", gruppe: "Wissen", icon: "🧮", name: "Prozessor-Flüsterer", text: "Löse alle Assembler-Aufgaben.", ziel: AUFGABEN.length, wert: s => s.assembler.filter(p => p > 0).length },
  { id: "assembler-kurz", gruppe: "Wissen", icon: "✂️", name: "Kürzer geht's nicht", text: "Löse drei Assembler-Aufgaben mit der kürzesten Zeilenzahl.", ziel: 3, wert: s => s.marken.filter(m => m.startsWith("kurz:")).length },
];
