/**
 * Sitzungsstand der Mathe-Sims (vierecke, geometrie, dreiecke, kreis, koerper,
 * aehnlichkeit, trigonometrie, funktionen, quadratisch, lgs, stochastik):
 * je Aufgabenart richtig/Versuche, je Spiel der Bestwert, dazu der Verlauf.
 * Gemeldet wird über components/mathe/MatheStand.tsx, gezeigt über matheAnsicht().
 */
import { mitLog } from "@/hooks/useSimStand";
import { liste, objekt, type Aufgabe, type Daten, type LogEintrag, type SitzungAnsicht, type Spalte } from "@/lib/sitzung/typen";

export type Ergebnis = { richtig: number; versuche: number };
export type MatheStand = { aufgaben: Record<string, Ergebnis>; spiele: Record<string, number>; log: LogEintrag[] };

export const leererMatheStand = (): MatheStand => ({ aufgaben: {}, spiele: {}, log: [] });

/** Eine geprüfte Aufgabe: zählt den Versuch, bei ok auch als richtig. */
export function geprueft(s: MatheStand, id: string, ok: boolean, text: string): MatheStand {
  const alt = s.aufgaben[id] ?? { richtig: 0, versuche: 0 };
  const aufgaben = { ...s.aufgaben, [id]: { richtig: alt.richtig + (ok ? 1 : 0), versuche: alt.versuche + 1 } };
  return mitLog({ ...s, aufgaben }, text, ok);
}

/** Eine beendete Spielrunde: der Bestwert bleibt stehen. */
export function gespielt(s: MatheStand, id: string, punkte: number, text: string): MatheStand {
  const spiele = { ...s.spiele, [id]: Math.max(s.spiele[id] ?? 0, punkte) };
  return mitLog({ ...s, spiele }, text);
}

/** Nur erkundet (ohne richtig/falsch): ins Log, aber nicht zweimal hintereinander dasselbe. */
export function notiert(s: MatheStand, text: string): MatheStand {
  return s.log.at(-1)?.text === text ? s : mitLog(s, text);
}

const ergebnis = (d: Daten, id: string) => objekt(objekt(d, "aufgaben"), id) as Partial<Ergebnis>;
const summe = (d: Daten, k: keyof Ergebnis) =>
  Object.values(objekt(d, "aufgaben")).reduce<number>((n, e) => n + (Number((e as Partial<Ergebnis>)?.[k]) || 0), 0);
const best = (d: Daten, id: string): number | null => {
  const v = objekt(d, "spiele")[id];
  return typeof v === "number" ? v : null;
};

export type SpielSpalte = { id: string; titel: string; icon?: string; einheit?: string };

/**
 * Dashboard-Ansicht: gelöste Aufgabenarten (Matrix), richtig/Versuche gesamt,
 * je Spiel der Bestwert; `rang` = Spiel-Id für die Rangliste.
 */
export function matheAnsicht({ aufgaben, spiele = [], rang }: { aufgaben: Aufgabe[]; spiele?: SpielSpalte[]; rang?: string }): SitzungAnsicht {
  const gelöst = (d: Daten, id: string) => (Number(ergebnis(d, id).richtig) || 0) > 0;
  const spalten: Spalte[] = [
    { id: "geloest", titel: "Gelöste Aufgabenarten", icon: "✅", art: "anteil", max: aufgaben.length, wert: d => aufgaben.filter(a => gelöst(d, a.id)).length },
    { id: "richtig", titel: "Richtig gelöst", icon: "✔", art: "zahl", wert: d => summe(d, "richtig") },
    { id: "versuche", titel: "Geprüft", icon: "🔁", art: "zahl", wert: d => summe(d, "versuche") },
    ...spiele.map((s): Spalte => ({ id: `spiel-${s.id}`, titel: `Bestwert ${s.titel}`, icon: s.icon, art: "zahl", einheit: s.einheit, wert: d => best(d, s.id) })),
  ];
  const r = spiele.find(s => s.id === rang);
  return {
    spalten,
    aufgaben,
    geschafft: gelöst,
    ...(r ? { rang: { titel: r.titel, art: "zahl" as const, richtung: "max" as const, wert: (d: Daten) => best(d, r.id) } } : {}),
    log: d => liste(d, "log") as LogEintrag[],
  };
}

/** Matrix-Zeilen für ein Aufgabenblatt (components/bausteine/geometrie/Aufgabenblatt mit `bereich`). */
export const blattAufgaben = (bereich: string, vor: string, arten: readonly { id: string; icon: string; label: string }[]): Aufgabe[] =>
  arten.map(a => ({ id: `${bereich}-${a.id}`, titel: `${vor}: ${a.label}`, icon: a.icon }));
