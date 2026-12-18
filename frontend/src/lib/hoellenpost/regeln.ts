/** Reine Rechnung der Höllenpost: Drama, Rettungen, Rang, entdeckte Kanäle und Regelbausteine. */
import { FAELLE } from "./faelle";
import { KANAELE, RETTUNGEN, trick } from "./tricks";
import type { Drama, Fall, KanalId, Rettung, RettungId, TrickId } from "./typen";

export const fall = (id: string): Fall | undefined => FAELLE.find(f => f.id === id);

/** Die angebotenen Tricks eines Falls in Katalog-Reihenfolge. */
export const angeboteneTricks = (f: Fall): TrickId[] => Object.keys(f.tricks) as TrickId[];

export const drama = (f: Fall, t: TrickId): Drama => f.tricks[t]?.drama ?? 0;

/** Der Trick mit Drama 3: Ihn zu finden löst den Fall. */
export function besterTrick(f: Fall): TrickId {
  return angeboteneTricks(f).reduce((b, t) => (drama(f, t) > drama(f, b) ? t : b));
}

/** Drama nach der Rettung: 0 wenn geheilt, die Hälfte (aufgerundet) bei »halb«, sonst unverändert. */
export function restDrama(f: Fall, t: TrickId, r: RettungId): Drama {
  const d = drama(f, t);
  const w = f.rettungen[r];
  if (!w) return d;
  if (w.heilt.includes(t)) return 0;
  if (w.halb?.includes(t)) return Math.ceil(d / 2) as Drama;
  return d;
}

export const RAENGE = [
  { ab: 0, titel: "Lehrling", icon: "🥚" },
  { ab: 2, titel: "Funkenteufel", icon: "✨" },
  { ab: 4, titel: "Unterteufel", icon: "😈" },
  { ab: 6, titel: "Oberteufel", icon: "👹" },
  { ab: 8, titel: "Meister der Missverständnisse", icon: "👑" },
] as const;

/** Rang nach Anzahl gelöster Teufelsfälle (0 bis 8). */
export function rang(geloest: number) {
  let aktuell: (typeof RAENGE)[number] = RAENGE[0];
  for (const r of RAENGE) if (geloest >= r.ab) aktuell = r;
  const idx = RAENGE.indexOf(aktuell);
  return { ...aktuell, naechster: RAENGE[idx + 1] as (typeof RAENGE)[number] | undefined };
}

/** Kanäle, die in gelösten Fällen aufgetaucht sind (alle drei Tricks eines gelösten Falls), in fester Reihenfolge. */
export function entdeckteKanaele(geloesteFaelle: string[]): KanalId[] {
  const da = new Set<KanalId>();
  for (const id of geloesteFaelle) {
    const f = fall(id);
    if (f) for (const t of angeboteneTricks(f)) da.add(trick(t).fehlt);
  }
  return KANAELE.map(k => k.id).filter(k => da.has(k));
}

/** Die Regelsätze der Rettungen, die geholfen haben, in Katalog-Reihenfolge. */
export function regelBausteine(geschaffteRettungen: RettungId[]): Rettung[] {
  return RETTUNGEN.filter(r => geschaffteRettungen.includes(r.id));
}

export const MAX_REGELN = 5;
export const MAX_LAENGE = 120;
