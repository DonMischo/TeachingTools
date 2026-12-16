/**
 * Erfolge der Sim »Digitale Bilder«.
 *
 * Der Stand liegt im Browser unter `hp_bilder_erfolge` je Person (lib/person.ts; ohne Konto nutzbar,
 * getrennt vom Sitzungsstand). Die Blätter melden wie gewohnt über `useSimMelden()`; DigitaleBilder.tsx
 * schreibt dabei auch hier mit. Bildfunk-Sterne stehen schon unter `hp_bildfunk_sterne` und
 * werden nur gelesen. Die Übersicht /erfolge liest dieselben beiden Schlüssel.
 */
import { MISSIONEN } from "./bildfunk";
import { personSchluessel } from "@/lib/person";

export const SPEICHER = "hp_bilder_erfolge";
export const STERNE = "hp_bildfunk_sterne";
/** so viele Aufträge hat der IrfanView-Trainer (Test prüft es gegen die Liste) */
export const IRFAN_AUFTRAEGE = 15;
const MAX_LISTE = 100;

export interface Stand {
  /** Was schon angesehen wurde, je Art: blatt, modelle, packen, zoom, geheim */
  gesehen: Record<string, string[]>;
  /** Richtig gelöste Aufgaben je Kennung (speicher, echt, mischen-1 …) */
  richtig: Record<string, number>;
  /** Verschiedene richtig gelöste Aufgaben je Kennung (irfan: je Auftrag, decodieren: je Bild) */
  verschieden: Record<string, string[]>;
  /** Erfolge, die schon angezeigt wurden — damit jeder nur einmal aufpoppt */
  gemeldet: string[];
}

export const leer = (): Stand => ({ gesehen: {}, richtig: {}, verschieden: {}, gemeldet: [] });

/** Was aus dem Speicher kommt, ist ungeprüft: fehlende oder kaputte Teile auffüllen. */
export function sauber(roh: unknown): Stand {
  const s = (roh && typeof roh === "object" ? roh : {}) as Partial<Stand>;
  const obj = (x: unknown) => (x && typeof x === "object" && !Array.isArray(x) ? x : {}) as Record<string, unknown>;
  const listen = (x: unknown) => Object.fromEntries(Object.entries(obj(x))
    .map(([k, v]) => [k, Array.isArray(v) ? v.filter((t): t is string => typeof t === "string") : []]));
  return {
    gesehen: listen(s.gesehen),
    verschieden: listen(s.verschieden),
    richtig: Object.fromEntries(Object.entries(obj(s.richtig)).filter(([, v]) => typeof v === "number" && Number.isFinite(v))) as Record<string, number>,
    gemeldet: Array.isArray(s.gemeldet) ? s.gemeldet.filter((t): t is string => typeof t === "string") : [],
  };
}

const lies = <T>(k: string, aus: (x: unknown) => T, sonst: T): T => {
  try { const roh = localStorage.getItem(k); return roh ? aus(JSON.parse(roh)) : sonst; } catch { return sonst; }
};
export const lade = (schluessel = personSchluessel(SPEICHER)) => lies(schluessel, sauber, leer());
export const ladeSterne = (schluessel = personSchluessel(STERNE)): Record<string, number> => lies(schluessel, x => {
  const o = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
  return Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "number")) as Record<string, number>;
}, {});

// ── Änderungen ───────────────────────────────────────────────────────────────

const dazu = (liste: string[] | undefined, x: string) => (liste ?? []).includes(x) ? liste ?? [] : [...(liste ?? []), x].slice(-MAX_LISTE);

/** Etwas angesehen: ein Blatt, ein Farbmodell, ein Packverfahren … */
export const sieht = (s: Stand, art: string, was: string): Stand => ({ ...s, gesehen: { ...s.gesehen, [art]: dazu(s.gesehen[art], was) } });

/** Eine Aufgabe gelöst: zählt nur, wenn richtig. `text` unterscheidet verschiedene Aufgaben derselben Art. */
export function loest(s: Stand, id: string, ok: boolean, text: string): Stand {
  if (!ok) return s;
  return {
    ...s,
    richtig: { ...s.richtig, [id]: (s.richtig[id] ?? 0) + 1 },
    verschieden: { ...s.verschieden, [id]: dazu(s.verschieden[id], text) },
  };
}

// ── Erfolge ──────────────────────────────────────────────────────────────────

export type Werte = { stand: Stand; sterne: Record<string, number> };
export type Gruppe = "Entdecken" | "Können" | "Bildfunk";
export interface Erfolg { id: string; gruppe: Gruppe; icon: string; name: string; text: string; ziel: number; wert: (w: Werte) => number }

const gesehen = (art: string) => ({ stand }: Werte) => stand.gesehen[art]?.length ?? 0;
const richtig = (id: string) => ({ stand }: Werte) => stand.richtig[id] ?? 0;
const verschieden = (id: string) => ({ stand }: Werte) => stand.verschieden[id]?.length ?? 0;
const geschafft = ({ sterne }: Werte) => MISSIONEN.filter(m => (sterne[m.id] ?? 0) > 0).length;
const sternSumme = ({ sterne }: Werte) => MISSIONEN.reduce((a, m) => a + Math.min(3, sterne[m.id] ?? 0), 0);

export const ERFOLGE: Erfolg[] = [
  { id: "rundgang", gruppe: "Entdecken", icon: "🗺️", name: "Rundgang", text: "Öffne alle acht Blätter.", ziel: 8, wert: gesehen("blatt") },
  { id: "zoom", gruppe: "Entdecken", icon: "🔍", name: "Bis zum Pixel", text: "Zoome so weit hinein, dass du die Zahlen der Pixel siehst.", ziel: 1, wert: gesehen("zoom") },
  { id: "farbmodelle", gruppe: "Entdecken", icon: "🌈", name: "Farbforscher·in", text: "Schau dir alle vier Farbmodelle an: RGB, CMYK, HSV und HSL.", ziel: 4, wert: gesehen("modelle") },
  { id: "packen", gruppe: "Entdecken", icon: "🗜️", name: "Packmeister·in", text: "Probiere alle fünf Packverfahren aus.", ziel: 5, wert: gesehen("packen") },
  { id: "geheim", gruppe: "Entdecken", icon: "✉️", name: "Geheimagent·in", text: "Entschlüssle das Geheimbild von jemand anderem.", ziel: 1, wert: gesehen("geheim") },

  { id: "netpbm", gruppe: "Können", icon: "✍️", name: "Bild von Hand", text: "Schreib je ein eigenes PBM-, PGM- und PPM-Bild.", ziel: 3,
    wert: ({ stand }) => ["netpbm-P1", "netpbm-P2", "netpbm-P3"].filter(id => (stand.richtig[id] ?? 0) > 0).length },
  { id: "speicher", gruppe: "Können", icon: "🧮", name: "Speicher-Rechner·in", text: "Berechne fünfmal richtig, wie viel Speicher ein Bild braucht.", ziel: 5, wert: richtig("speicher") },
  { id: "decodieren", gruppe: "Können", icon: "🧩", name: "Bit-Detektiv·in", text: "Mal fünf verschiedene Bilder richtig aus ihrer Bitfolge.", ziel: 5, wert: verschieden("decodieren") },
  { id: "codieren", gruppe: "Können", icon: "🔐", name: "Bit-Schreiber·in", text: "Schreib fünf verschiedene Bilder richtig als Bitfolge.", ziel: 5, wert: verschieden("codieren") },
  { id: "endungen", gruppe: "Können", icon: "🏷️", name: "Endungs-Profi", text: "Ordne in einer Runde mindestens acht Dateiendungen richtig zu.", ziel: 1, wert: richtig("endungen") },
  { id: "irfan-5", gruppe: "Können", icon: "🛠️", name: "IrfanView-Lehrling", text: "Erledige fünf Aufträge im IrfanView-Trainer.", ziel: 5, wert: verschieden("irfan") },
  { id: "irfan-alle", gruppe: "Können", icon: "🧰", name: "IrfanView-Profi", text: `Erledige alle ${IRFAN_AUFTRAEGE} Aufträge im IrfanView-Trainer.`, ziel: IRFAN_AUFTRAEGE, wert: verschieden("irfan") },
  { id: "echt", gruppe: "Können", icon: "🕵️", name: "Fälschungs-Detektiv·in", text: "Erkenne zehnmal richtig, ob ein Bild echt oder bearbeitet ist.", ziel: 10, wert: richtig("echt") },
  { id: "mischen", gruppe: "Können", icon: "🎨", name: "Farbmischer·in", text: "Misch zehn Farben mit mindestens zwei Sternen.", ziel: 10,
    wert: ({ stand }) => Object.entries(stand.richtig).filter(([k]) => k.startsWith("mischen-")).reduce((a, [, v]) => a + v, 0) },

  { id: "funk-1", gruppe: "Bildfunk", icon: "🛰️", name: "Erster Funkspruch", text: "Schaffe die erste Mission.", ziel: 1, wert: geschafft },
  { id: "funk-alle", gruppe: "Bildfunk", icon: "🌕", name: "Mondkarte komplett", text: `Schaffe alle ${MISSIONEN.length} Missionen.`, ziel: MISSIONEN.length, wert: geschafft },
  { id: "sterne-halb", gruppe: "Bildfunk", icon: "⭐", name: "Sternensammler·in", text: `Sammle ${Math.round(MISSIONEN.length * 1.5)} Sterne.`, ziel: Math.round(MISSIONEN.length * 1.5), wert: sternSumme },
  { id: "sterne-alle", gruppe: "Bildfunk", icon: "🌟", name: "Perfekte Verbindung", text: "Hol in jeder Mission drei Sterne — jedes Bild mit so wenig Byte wie möglich.", ziel: MISSIONEN.length * 3, wert: sternSumme },
];

export const erreicht = (w: Werte) => ERFOLGE.filter(e => e.wert(w) >= e.ziel);

/** Liest, ändert, speichert — und gibt die Erfolge zurück, die jetzt zum ersten Mal erreicht sind. */
export function merke(aendern: (s: Stand) => Stand = s => s): Erfolg[] {
  const neu = aendern(lade());
  const w: Werte = { stand: neu, sterne: ladeSterne() };
  const frisch = erreicht(w).filter(e => !neu.gemeldet.includes(e.id));
  const gespeichert = frisch.length ? { ...neu, gemeldet: [...neu.gemeldet, ...frisch.map(e => e.id)] } : neu;
  try { localStorage.setItem(personSchluessel(SPEICHER), JSON.stringify(gespeichert)); } catch { /* privates Fenster */ }
  return frisch;
}
