/**
 * Gemeinsame Form des Sitzungsstands der Rechen-Sims (abacus, stellenwert,
 * brueche, prozent …): je Aufgabenart richtig/Versuche, je Spiel Bestwert und
 * Runden, ein paar Zähler fürs Erkunden und der Verlauf. `simAnsicht` macht
 * daraus die SitzungAnsicht für Dashboard und Auswertung (lib/sitzung/typen.ts).
 * Erkunden ohne Richtig/Falsch landet nur im Verlauf — keine erfundenen Punkte.
 */
import { liste, objekt, type Daten, type LogEintrag, type SitzungAnsicht, type Spalte } from "@/lib/sitzung/typen";

export type Ergebnis = { richtig: number; versuche: number };
export type Spielstand = { best: number; runden: number };
export type SimStand = {
  aufgaben: Record<string, Ergebnis>;
  spiele: Record<string, Spielstand>;
  zaehler: Record<string, number>;
  log: LogEintrag[];
};

export const leererSimStand = (): SimStand => ({ aufgaben: {}, spiele: {}, zaehler: {}, log: [] });

/** Jeder Sim-Stand hat einen Verlauf. */
export type MitLog = { log: LogEintrag[] };

/** Hängt ein Ereignis an den Verlauf; ältere als die letzten 50 fallen vorne heraus. */
export function mitLog<T extends MitLog>(s: T, text: string, ok?: boolean): T {
  const e: LogEintrag = { zeit: new Date().toISOString(), text, ...(ok === undefined ? {} : { ok }) };
  return { ...s, log: [...s.log, e].slice(-50) };
}

/** Eine geprüfte Aufgabe der Art `id`. */
export function geloest(s: SimStand, id: string, ok: boolean, text: string): SimStand {
  const alt = s.aufgaben[id] ?? { richtig: 0, versuche: 0 };
  const aufgaben = { ...s.aufgaben, [id]: { richtig: alt.richtig + (ok ? 1 : 0), versuche: alt.versuche + 1 } };
  return mitLog({ ...s, aufgaben }, text, ok);
}

/** Eine beendete Spielrunde mit Punkten. */
export function gespielt(s: SimStand, id: string, punkte: number, text: string): SimStand {
  const alt = s.spiele[id] ?? { best: 0, runden: 0 };
  const spiele = { ...s.spiele, [id]: { best: Math.max(alt.best, punkte), runden: alt.runden + 1 } };
  return mitLog({ ...s, spiele }, text);
}

/** Erkunden: nur Verlauf (und auf Wunsch ein Zähler). */
export function erkundet(s: SimStand, text: string, zaehler?: string): SimStand {
  const z = zaehler ? { ...s.zaehler, [zaehler]: (s.zaehler[zaehler] ?? 0) + 1 } : s.zaehler;
  return mitLog({ ...s, zaehler: z }, text);
}

export type Teil = { id: string; titel: string; icon?: string };

const ergebnisse = (d: Daten) => Object.values(objekt(d, "aufgaben")) as Partial<Ergebnis>[];
const summe = (d: Daten, k: keyof Ergebnis) => ergebnisse(d).reduce((n, e) => n + (e?.[k] ?? 0), 0);
const spiel = (d: Daten, id: string) => objekt(d, "spiele")[id] as Partial<Spielstand> | undefined;

/**
 * `aufgaben`: Aufgabenarten (geschafft = mindestens einmal richtig),
 * `spiele`: je Spiel eine Bestwert-Spalte (geschafft = gespielt),
 * `rang`: Spiel-Id für die Rangliste, sonst zählen die richtigen Aufgaben.
 */
export function simAnsicht({ aufgaben = [], spiele = [], rang, extra = [] }: {
  aufgaben?: Teil[]; spiele?: Teil[]; rang?: string; extra?: Spalte[];
}): SitzungAnsicht {
  const spalten: Spalte[] = [...extra];
  if (aufgaben.length) spalten.push(
    { id: "richtig", titel: "Richtig gelöst", icon: "✔", art: "zahl", wert: d => summe(d, "richtig") },
    { id: "versuche", titel: "Versuche", icon: "✍️", art: "zahl", wert: d => summe(d, "versuche") },
    { id: "quote", titel: "Trefferquote", icon: "🎯", art: "zahl", einheit: "%",
      wert: d => (summe(d, "versuche") ? Math.round((100 * summe(d, "richtig")) / summe(d, "versuche")) : null) },
  );
  for (const s of spiele) spalten.push(
    { id: `spiel-${s.id}`, titel: `Bestwert ${s.titel}`, icon: s.icon ?? "🎮", art: "zahl", wert: d => spiel(d, s.id)?.best ?? null },
  );
  const rangSpiel = rang ? spiele.find(s => s.id === rang) : undefined;
  return {
    spalten,
    ...(aufgaben.length || spiele.length ? {
      aufgaben: [...aufgaben, ...spiele],
      geschafft: (d: Daten, id: string) => spiele.some(s => s.id === id)
        ? (spiel(d, id)?.runden ?? 0) > 0
        : ((objekt(d, "aufgaben")[id] as Partial<Ergebnis> | undefined)?.richtig ?? 0) > 0,
    } : {}),
    ...(rangSpiel
      ? { rang: { titel: `Bestwert ${rangSpiel.titel}`, art: "zahl" as const, richtung: "max" as const, wert: (d: Daten) => spiel(d, rangSpiel.id)?.best ?? null } }
      : aufgaben.length ? { rang: { titel: "Richtig gelöst", art: "zahl" as const, richtung: "max" as const, wert: (d: Daten) => summe(d, "richtig") } } : {}),
    log: d => liste(d, "log") as LogEintrag[],
  };
}
