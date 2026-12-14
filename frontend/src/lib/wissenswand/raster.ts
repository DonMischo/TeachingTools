/**
 * Wissenswand: die Wand aus Kategorien × Werten, ohne React.
 *
 * Eine Wissenswand ist ein Caputh mit `type: "wissenswand"`; jede Frage trägt
 * `kategorie`, `wert` und optional `joker` (api/wissenswand.py). Hier steht,
 * was Editor, Beamer und Geräte daraus machen: Spalten bilden, Felder anlegen,
 * umbenennen, prüfen — dieselben Grenzen wie auf dem Server.
 */
import type { CaputhFrage, CaputhJson } from "@/components/vorlagen/CaputhForm";

export const ART = "wissenswand";
export const MAX_KATEGORIEN = 6;
export const MAX_JE_KATEGORIE = 6;
export const MAX_WERT = 10000;
export const STANDARD_WERTE = [100, 200, 300, 400, 500];

/** Frage auf der Wand: eine Caputh-Frage mit Kategorie und Wert. */
export type WandFrage = CaputhFrage & { kategorie: string; wert: number; joker?: boolean };

export type WandJson = Omit<CaputhJson, "questions" | "settings"> & {
  type: typeof ART;
  settings?: CaputhJson["settings"] & { minuspunkte?: boolean };
  questions: WandFrage[];
};

/** Ein Feld, wie der Server die Wand schickt (Event »wand«). Joker sind dort verborgen. */
export type WandFeld = { question_id: number; wert: number; gespielt: boolean };
export type WandSpalte = { name: string; felder: WandFeld[] };

/** Spalte im Editor: Kategorie mit den Positionen ihrer Fragen in `questions`. */
export type EditorSpalte = { name: string; indizes: number[] };

/** Kategorien in der Reihenfolge ihres ersten Vorkommens, Felder nach Wert. */
export function spalten(fragen: WandFrage[]): EditorSpalte[] {
  const out: EditorSpalte[] = [];
  fragen.forEach((q, i) => {
    const name = q.kategorie ?? "";
    let s = out.find(x => x.name === name);
    if (!s) out.push(s = { name, indizes: [] });
    s.indizes.push(i);
  });
  for (const s of out) s.indizes.sort((a, b) => (fragen[a].wert - fragen[b].wert) || (a - b));
  return out;
}

/** Wert für ein neues Feld: der nächste Standardwert, sonst 100 mehr als der höchste. */
export function naechsterWert(fragen: WandFrage[], kategorie: string): number {
  const werte = fragen.filter(q => q.kategorie === kategorie).map(q => q.wert);
  const frei = STANDARD_WERTE.find(w => !werte.includes(w));
  if (frei !== undefined) return frei;
  return Math.min(MAX_WERT, Math.max(0, ...werte) + 100);
}

export function neueFrage(kategorie: string, wert: number): WandFrage {
  return { kategorie, wert, type: "single", question: "", answers: [{ text: "", correct: true }, { text: "", correct: false }] };
}

/** Neue Kategorie mit einem Namen, den es noch nicht gibt (»Kategorie 2«, …). */
export function neueKategorie(fragen: WandFrage[]): string {
  const namen = new Set(fragen.map(q => q.kategorie));
  for (let i = namen.size + 1; ; i++) if (!namen.has(`Kategorie ${i}`)) return `Kategorie ${i}`;
}

export function umbenennen(fragen: WandFrage[], alt: string, neu: string): WandFrage[] {
  return fragen.map(q => (q.kategorie === alt ? { ...q, kategorie: neu } : q));
}

export function kategorieEntfernen(fragen: WandFrage[], name: string): WandFrage[] {
  return fragen.filter(q => q.kategorie !== name);
}

/** Spalte nach links (-1) oder rechts (+1): ihre Fragen wandern in der Liste mit. */
export function kategorieVerschieben(fragen: WandFrage[], name: string, richtung: -1 | 1): WandFrage[] {
  const reihe = spalten(fragen).map(s => s.name);
  const i = reihe.indexOf(name);
  const j = i + richtung;
  if (i < 0 || j < 0 || j >= reihe.length) return fragen;
  [reihe[i], reihe[j]] = [reihe[j], reihe[i]];
  return reihe.flatMap(k => fragen.filter(q => q.kategorie === k));
}

/** Caputh-Frage auf die Wand holen (aus einem anderen Quiz übernehmen). */
export function alsFeld(q: CaputhFrage, kategorie: string, wert: number): WandFrage {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { joker: _joker, ...rest } = q as WandFrage;
  return { ...rest, kategorie, wert };
}

/** Dieselben Regeln wie api/wissenswand.py feld_fehler — schon im Editor sichtbar. */
export function fehler(fragen: WandFrage[]): string[] {
  const out: string[] = [];
  if (fragen.length === 0) out.push("Die Wand braucht mindestens ein Feld.");
  const je: Record<string, number> = {};
  fragen.forEach((q, i) => {
    const wo = `Feld ${i + 1}`;
    const kat = (q.kategorie ?? "").trim();
    if (!kat) out.push(`${wo}: Kategorie fehlt`);
    else je[kat] = (je[kat] ?? 0) + 1;
    if (!Number.isInteger(q.wert) || q.wert < 1 || q.wert > MAX_WERT) out.push(`${wo}: Wert muss eine ganze Zahl von 1 bis ${MAX_WERT} sein`);
    if (q.type === "survey") out.push(`${wo}: Umfragen geben keine Punkte`);
  });
  const n = Object.keys(je).length;
  if (n > MAX_KATEGORIEN) out.push(`Höchstens ${MAX_KATEGORIEN} Kategorien (es sind ${n}).`);
  for (const [k, c] of Object.entries(je)) if (c > MAX_JE_KATEGORIE) out.push(`»${k}«: höchstens ${MAX_JE_KATEGORIE} Felder (es sind ${c}).`);
  return out;
}

/** Eine leere Wand zum Anfangen: zwei Kategorien mit je drei Feldern. */
export function leereWand(titel = "Neue Wissenswand"): WandJson {
  const questions: WandFrage[] = [];
  for (const k of ["Kategorie 1", "Kategorie 2"]) for (const w of [100, 200, 300]) questions.push(neueFrage(k, w));
  return {
    title: titel, type: ART, max_points: 12, time_limit_default: 30, preview_time_default: 3,
    settings: { randomize_answer_order: true, minuspunkte: false }, tags: [], grades: [], questions,
  };
}

/** Felder einer Wand ab 1 durchzählen (Server-Wand): gespielt / gesamt. */
export function fortschritt(wand: WandSpalte[]): { gespielt: number; gesamt: number } {
  const felder = wand.flatMap(s => s.felder);
  return { gespielt: felder.filter(f => f.gespielt).length, gesamt: felder.length };
}

/** Zeilen der Wand am Beamer: die längste Spalte bestimmt die Höhe. */
export function zeilen(wand: WandSpalte[]): number {
  return Math.max(0, ...wand.map(s => s.felder.length));
}

/** Punkte am Gerät: »+300«, »−200«, »0«. */
export function punkteText(p: number): string {
  const r = Math.round(p * 100) / 100;
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "0";
}
