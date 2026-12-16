/**
 * Fortschritt und Erfolge der Hacking-Spiele.
 *
 * Der Stand liegt im Browser unter `hp_hacking_stand` (ohne Konto nutzbar, auch an TaskCrawler-Stationen):
 * Bestwerte, Runden und Siege je Spiel, gelöste Ebenen und Aufgaben, kleine Marken für besondere Taten.
 * Jeder Erfolg liest nur Zahlen aus dem Stand – die Übersicht /erfolge liest denselben Schlüssel.
 */
import { AUFGABEN } from "./assembler";
import { AUFGABEN as GATTER_AUFGABEN } from "./gatter";
import { EINGAENGE, SPIEL_BAUTEIL } from "./platine";
import { EBENEN } from "./segmente";
import { SPIELE, type SpielId } from "./spiele";
import { STATIONEN } from "./strom";
import { kontoSchluessel } from "@/lib/person";

const BAUTEIL_ZAHL = Object.keys(EINGAENGE).length;
const GATTER_ZAHL = GATTER_AUFGABEN.length;
const STROM_ZAHL = STATIONEN.length;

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
  /** Beste Punkte je Aufgabe/Station der übrigen Spiele mit mehreren Stufen (Logikgatter, Strom umleiten …). */
  ebenen: Partial<Record<SpielId, number[]>>;
}

export const leer = (): Stand => ({ best: {}, runden: {}, siege: {}, segmente: [], assembler: [], marken: [], ebenen: {} });

export function sauber(roh: unknown): Stand {
  const s = (roh && typeof roh === "object" ? roh : {}) as Partial<Stand>;
  const obj = <T>(x: unknown): T => (x && typeof x === "object" && !Array.isArray(x) ? x : {}) as T;
  const zahlen = (x: unknown) => (Array.isArray(x) ? x.map(v => (typeof v === "number" && Number.isFinite(v) ? v : 0)) : []);
  return {
    best: obj(s.best), runden: obj(s.runden), siege: obj(s.siege),
    segmente: zahlen(s.segmente), assembler: zahlen(s.assembler),
    marken: Array.isArray(s.marken) ? s.marken.filter(x => typeof x === "string") : [],
    ebenen: Object.fromEntries(Object.entries(obj<Record<string, unknown>>(s.ebenen)).filter(([k]) => SPIELE.some(g => g.id === k)).map(([k, v]) => [k, zahlen(v)])),
  };
}

export function lade(schluessel = kontoSchluessel(SPEICHER)): Stand {
  try {
    const roh = localStorage.getItem(schluessel);
    return sauber(roh ? JSON.parse(roh) : null);
  } catch {
    return leer();
  }
}

/** Liest, ändert, speichert – meldet neue Erfolge (auch per Fensterereignis, damit die Oberfläche sie zeigen kann). */
export function melde(aendern: (s: Stand) => Stand): Erfolg[] {
  const vorher = lade();
  const nachher = aendern(sauber(JSON.parse(JSON.stringify(vorher))));
  try { localStorage.setItem(kontoSchluessel(SPEICHER), JSON.stringify(nachher)); } catch { /* privates Fenster */ }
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
/** Stufe k eines Spiels mit mehreren Aufgaben geschafft (Logikgatter, Strom umleiten, Login-Lücke …). */
export const ebeneGeschafft = (id: SpielId, k: number, punkte: number) => melde(s => ({ ...s, ebenen: { ...s.ebenen, [id]: setzeIn(s.ebenen[id] ?? [], k, punkte) } }));
export const geschafftIn = (s: Stand, id: SpielId) => (s.ebenen[id] ?? []).filter(p => p > 0).length;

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
  // ---- Platine und Räume
  { id: "raumfahrt", gruppe: "Im Netz", icon: "🚪", name: "Raumfahrer", text: "Betritt alle Bauteile der Platine.", ziel: BAUTEIL_ZAHL, wert: s => s.marken.filter(m => m.startsWith("raum:")).length },
  { id: "busfahrt", gruppe: "Im Netz", icon: "🚌", name: "Busfahrt", text: "Halte auf einem Bus der oberen Lage an (Speicherbus, DMI, PCIe, Stromschiene).", ziel: 1, wert: s => hat(s, "bus") },
  { id: "jedes-bauteil", gruppe: "Im Netz", icon: "🏅", name: "Überall drin", text: "Schaffe in jedem Bauteil mindestens ein Spiel.", ziel: BAUTEIL_ZAHL, wert: s => new Set((Object.keys(s.siege) as SpielId[]).filter(id => (s.siege[id] ?? 0) > 0).map(id => SPIEL_BAUTEIL[id])).size },
  // ---- Wissen: Kryptografie, Zahlen, Logik, Sicherheit
  { id: "chiffre-vigenere", gruppe: "Wissen", icon: "📜", name: "Geheimschrift", text: "Entschlüssle im Chiffre-Knacker eine Vigenère-Nachricht.", ziel: 1, wert: s => hat(s, "chiffre-vigenere") },
  { id: "chiffre-ohne-tipp", gruppe: "Wissen", icon: "🧐", name: "Ohne Spickzettel", text: "Knacke alle drei Nachrichten ohne den E-Trick.", ziel: 1, wert: s => hat(s, "chiffre-ohne-tipp") },
  { id: "bits", gruppe: "Wissen", icon: "🎚️", name: "Byte-Flüsterer", text: "Stelle beim Bit-Schalter alle zwölf Zahlen.", ziel: 1, wert: s => s.siege.bits ?? 0 },
  { id: "bits-schnell", gruppe: "Geschick", icon: "⚡", name: "Binär-Blitz", text: "Stelle alle zwölf Zahlen in höchstens 60 Sekunden.", ziel: 1, wert: s => hat(s, "bits-schnell") },
  { id: "gatter-halb", gruppe: "Wissen", icon: "➕", name: "1 + 1 = 10", text: "Baue im Logikgatter-Spiel den Halbaddierer.", ziel: 1, wert: s => ((s.ebenen.gatter ?? [])[4] ?? 0) > 0 ? 1 : 0 },
  { id: "gatter-alle", gruppe: "Wissen", icon: "🔌", name: "Alles aus NAND", text: "Baue alle Schaltungen bis zum Volladdierer.", ziel: GATTER_ZAHL, wert: s => geschafftIn(s, "gatter") },
  { id: "gatter-kurz", gruppe: "Wissen", icon: "✂️", name: "Sparsame Schaltung", text: "Baue drei Schaltungen mit der kleinstmöglichen Zahl Gatter.", ziel: 3, wert: s => s.marken.filter(m => m.startsWith("gatter-kurz:")).length },
  { id: "phishing-alle", gruppe: "Wissen", icon: "🎣", name: "Kein Köder", text: "Ordne im Phishing-Check alle acht Mails richtig ein.", ziel: 1, wert: s => hat(s, "phishing-alle") },
  { id: "phishing-adlerauge", gruppe: "Wissen", icon: "🦅", name: "Adlerauge", text: "Alle Mails richtig, jedes Warnzeichen gefunden, kein falscher Alarm.", ziel: 1, wert: s => hat(s, "phishing-adlerauge") },
  { id: "login-repariert", gruppe: "Wissen", icon: "🚪", name: "Tür zu", text: "Brich in die Login-Lücke ein – und schließe sie.", ziel: 1, wert: s => hat(s, "login-repariert") },
  { id: "passwort-fuenf", gruppe: "Wissen", icon: "🔑", name: "Fünf von sechs", text: "Knacke im Passwort-Knacker fünf Passwörter.", ziel: 1, wert: s => hat(s, "passwort-fuenf") },
  { id: "passwort-sparsam", gruppe: "Wissen", icon: "⏱️", name: "Sparsam gerechnet", text: "Knacke mindestens vier Passwörter und behalte mehr als 12 Stunden Rechenzeit.", ziel: 1, wert: s => hat(s, "passwort-sparsam") },
  { id: "strom-alle", gruppe: "Wissen", icon: "🔋", name: "Elektrikerin", text: "Versorge alle Stationen bei »Strom umleiten«.", ziel: STROM_ZAHL, wert: s => geschafftIn(s, "strom") },
  { id: "strom-fehlerlos", gruppe: "Wissen", icon: "💡", name: "Kurzschlussfrei", text: "Schaffe alle Stationen ohne einen einzigen Fehlversuch.", ziel: 1, wert: s => hat(s, "strom-fehlerlos") },
  { id: "wette", gruppe: "Wissen", icon: "🎲", name: "Glücksritter", text: "Durchquere alle drei Netze der Knoten-Wette.", ziel: 1, wert: s => s.siege.wette ?? 0 },
  // ---- Geschick
  { id: "digipick", gruppe: "Geschick", icon: "🗝️", name: "Meisterdieb", text: "Öffne alle drei Schlösser im Digipick.", ziel: 1, wert: s => s.siege.digipick ?? 0 },
  { id: "digipick-sauber", gruppe: "Geschick", icon: "🎯", name: "Ohne Zögern", text: "Öffne ein Digipick-Schloss, ohne einen Dietrich zurückzunehmen.", ziel: 1, wert: s => hat(s, "digipick-sauber") },
  { id: "glyphen", gruppe: "Geschick", icon: "🔣", name: "Glyphenleserin", text: "Löse alle drei Glyphen-Raster.", ziel: 1, wert: s => s.siege.glyphen ?? 0 },
  { id: "glyphen-fehlerlos", gruppe: "Geschick", icon: "✨", name: "Fehlerlos", text: "Löse alle Glyphen-Raster ohne einen Konflikt.", ziel: 1, wert: s => hat(s, "glyphen-fehlerlos") },
  { id: "frequenz", gruppe: "Geschick", icon: "📡", name: "Auf Empfang", text: "Fange alle drei Signale im Frequenz-Scanner.", ziel: 1, wert: s => s.siege.frequenz ?? 0 },
  { id: "frequenz-flink", gruppe: "Geschick", icon: "🎛️", name: "Feine Finger", text: "Fange das verrauschte letzte Signal in unter 15 Sekunden.", ziel: 1, wert: s => hat(s, "frequenz-flink") },
  { id: "wette-mutig", gruppe: "Geschick", icon: "🍀", name: "Mutig gewonnen", text: "Gewinne die Knoten-Wette, nachdem ein Knoten mit höchstens 55 % geklappt hat.", ziel: 1, wert: s => hat(s, "wette-mutig") },
  { id: "labyrinth", gruppe: "Geschick", icon: "🌀", name: "Pfadfinderin", text: "Durchquere alle drei Signal-Labyrinthe.", ziel: 1, wert: s => s.siege.labyrinth ?? 0 },
  { id: "labyrinth-kristalle", gruppe: "Geschick", icon: "💎", name: "Kristallsammler", text: "Sammle in allen drei Labyrinthen jeden Kristall.", ziel: 1, wert: s => hat(s, "labyrinth-kristalle") },
];
