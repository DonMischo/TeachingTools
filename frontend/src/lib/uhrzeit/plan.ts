/**
 * Tagesplan: eine Liste von Schritten mit Beginn und Dauer. Rein rechnerisch, ohne Uhr im Hintergrund –
 * »jetzt« kommt immer als Zahl herein, damit alles prüfbar bleibt.
 */
import { TAG } from "./zeit";

export type Eintrag = { id: string; akt: string; start: number; dauer: number };
export type Plan = Eintrag[];

export const MAX_EINTRAEGE = 40;
export const DAUERN = [5, 10, 15, 20, 30, 45, 60, 90, 120];

export const sortiert = (plan: Plan): Plan => [...plan].sort((a, b) => a.start - b.start || a.dauer - b.dauer);
export const ende = (e: Eintrag) => e.start + e.dauer;

/** Beginn und Dauer so zurechtrücken, dass der Schritt in den Tag passt (5-Minuten-Raster, mindestens 5 Minuten). */
export function passend(start: number, dauer: number): { start: number; dauer: number } {
  const d = Math.max(5, Math.min(TAG, Math.round(dauer / 5) * 5));
  const s = Math.max(0, Math.min(TAG - d, Math.round(start / 5) * 5));
  return { start: s, dauer: d };
}

let zaehler = 0;
export const neueId = () => `e${Date.now().toString(36)}${(zaehler++).toString(36)}`;

export function hinzufuegen(plan: Plan, akt: string, start: number, dauer: number, id = neueId()): Plan {
  if (plan.length >= MAX_EINTRAEGE) return plan;
  return sortiert([...plan, { id, akt, ...passend(start, dauer) }]);
}

export const aendern = (plan: Plan, id: string, neu: Partial<Omit<Eintrag, "id">>): Plan =>
  sortiert(plan.map(e => (e.id === id ? { ...e, ...neu, ...passend(neu.start ?? e.start, neu.dauer ?? e.dauer) } : e)));

export const entfernen = (plan: Plan, id: string): Plan => plan.filter(e => e.id !== id);

/** Schritte, die sich zeitlich überlappen (gleichzeitig geht nur eines). */
export function ueberlappen(plan: Plan): Set<string> {
  const s = sortiert(plan);
  const doppelt = new Set<string>();
  for (let i = 0; i < s.length; i++) {
    for (let j = i + 1; j < s.length && s[j].start < ende(s[i]); j++) {
      doppelt.add(s[i].id); doppelt.add(s[j].id);
    }
  }
  return doppelt;
}

/** Der Schritt, der zur Zeit `jetzt` läuft (bei Überlappung der zuletzt begonnene). */
export const laeuft = (plan: Plan, jetzt: number): Eintrag | undefined =>
  sortiert(plan).filter(e => e.start <= jetzt && jetzt < ende(e)).pop();

/** Der nächste Schritt, der noch nicht begonnen hat. */
export const naechster = (plan: Plan, jetzt: number): Eintrag | undefined =>
  sortiert(plan).find(e => e.start > jetzt);

/** Noch so viele Minuten läuft der Schritt (aufgerundet, mindestens 1, solange er läuft). */
export const rest = (e: Eintrag, jetzt: number) => Math.max(0, ende(e) - jetzt);
/** Anteil, der noch übrig ist: 1 = gerade begonnen, 0 = vorbei. */
export const restAnteil = (e: Eintrag, jetzt: number) => Math.max(0, Math.min(1, rest(e, jetzt) / e.dauer));

export type Zustand = "vorbei" | "jetzt" | "gleich";
export const zustand = (e: Eintrag, jetzt: number): Zustand => (jetzt >= ende(e) ? "vorbei" : jetzt >= e.start ? "jetzt" : "gleich");

// ─── Vorlagen ───────────────────────────────────────────────────────────────

export type Vorlage = { id: string; name: string; icon: string; schritte: [akt: string, start: string, dauer: number][] };
const z = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };

export const VORLAGEN: Vorlage[] = [
  { id: "schultag", name: "Schultag", icon: "🏫", schritte: [
    ["aufwachen", "06:30", 10], ["toilette", "06:40", 10], ["waschen", "06:50", 10], ["anziehen", "07:00", 15],
    ["fruehstueck", "07:15", 25], ["zaehne", "07:40", 5], ["ranzen", "07:45", 5], ["losgehen", "07:50", 10],
    ["schule", "08:00", 300], ["mittag", "13:00", 45], ["hausaufgaben", "14:00", 45], ["spielen", "15:00", 120],
    ["abendessen", "18:00", 30], ["baden", "18:45", 20], ["zaehne", "19:15", 5], ["vorlesen", "19:30", 30], ["schlafen", "20:00", 60],
  ] },
  { id: "wochenende", name: "Wochenende", icon: "🧸", schritte: [
    ["aufwachen", "08:00", 15], ["fruehstueck", "08:30", 45], ["zaehne", "09:15", 5], ["anziehen", "09:20", 15],
    ["spazieren", "10:00", 90], ["mittag", "12:30", 45], ["spielen", "14:00", 120], ["sport", "16:00", 60],
    ["abendessen", "18:00", 30], ["fernsehen", "19:00", 45], ["zaehne", "20:00", 5], ["vorlesen", "20:15", 30], ["schlafen", "21:00", 60],
  ] },
];

export function ausVorlage(v: Vorlage): Plan {
  return sortiert(v.schritte.map(([akt, start, dauer], i) => ({ id: `${v.id}${i}`, akt, start: z(start), dauer })));
}
