/**
 * »Periodensystem« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts).
 * Gewertet wird die PSE-Rallye (Antworten, Runden, Erfolge); Nachschlagen und
 * Atommodelle erscheinen als angesehene Elemente im Verlauf.
 */
import { liste, objekt, zahl, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/hooks/useSimStand";
import { ERFOLGE, PUNKTE_JE_RUNDE } from "./erfolge";
import { BEREICHE, type Aufgabenart, type Bereich } from "./rallye";

export type RallyeEreignis =
  | { art: "antwort"; aufgabe: Aufgabenart; frage: string; element: string; ok: boolean }
  | { art: "aufgegeben"; aufgabe: Aufgabenart; frage: string }
  | { art: "runde"; bereich: Bereich; punkte: number; sterne: number; erfolge: string[] };

export interface PseStand extends MitLog {
  /** Je Aufgabenart: richtig gelöst und Fehlversuche */
  aufgaben: Partial<Record<Aufgabenart, { richtig: number; falsch: number }>>;
  aufgegeben: number;
  runden: number;
  besteRunde: number | null;
  sterne: number;
  erfolge: string[];
  /** Ordnungszahlen der angesehenen Elemente (Steckbrief oder Modell) */
  angesehen: number[];
}

export const leererPseStand = (): PseStand =>
  ({ aufgaben: {}, aufgegeben: 0, runden: 0, besteRunde: null, sterne: 0, erfolge: [], angesehen: [], log: [] });

export const AUFGABENARTEN: { id: Aufgabenart; titel: string }[] = [
  { id: "ordnungszahl", titel: "Ordnungszahl" }, { id: "masse", titel: "Atommasse" }, { id: "name", titel: "Name" },
  { id: "symbol", titel: "Symbol" }, { id: "gruppenname", titel: "Gruppenname" }, { id: "gruppePeriode", titel: "Gruppe/Periode" },
];

const kurz = (t: string) => (t.length > 70 ? t.slice(0, 69) + "…" : t);

export function rallyeEreignis(s: PseStand, e: RallyeEreignis): PseStand {
  switch (e.art) {
    case "antwort": {
      const alt = s.aufgaben[e.aufgabe] ?? { richtig: 0, falsch: 0 };
      const neu = e.ok ? { ...alt, richtig: alt.richtig + 1 } : { ...alt, falsch: alt.falsch + 1 };
      return mitLog({ ...s, aufgaben: { ...s.aufgaben, [e.aufgabe]: neu } }, `Rallye: ${kurz(e.frage)} → ${e.element}`, e.ok);
    }
    case "aufgegeben":
      return mitLog({ ...s, aufgegeben: s.aufgegeben + 1 }, `Rallye: ${kurz(e.frage)} → aufgegeben`, false);
    case "runde": {
      let n = mitLog({ ...s, runden: s.runden + 1, besteRunde: Math.max(s.besteRunde ?? 0, e.punkte), sterne: s.sterne + e.sterne },
        `🏁 Rallye-Runde (${BEREICHE[e.bereich].label}): ${e.punkte} von ${PUNKTE_JE_RUNDE} Punkten, ${"★".repeat(e.sterne) || "kein Stern"}`);
      for (const id of e.erfolge) {
        if (n.erfolge.includes(id)) continue;
        n = mitLog({ ...n, erfolge: [...n.erfolge, id] }, `🏆 Erfolg: ${ERFOLGE.find(x => x.id === id)?.name ?? id}`, true);
      }
      return n;
    }
  }
}

/** Ein Element angesehen; dasselbe zweimal hintereinander zählt einmal. */
export function elementAngesehen(s: PseStand, z: number, name: string, wo: "Steckbrief" | "Atommodell"): PseStand {
  const text = `🔎 ${wo}: ${name}`;
  if (s.log.at(-1)?.text === text) return s;
  return mitLog({ ...s, angesehen: s.angesehen.includes(z) ? s.angesehen : [...s.angesehen, z] }, text);
}

const summe = (d: Daten, k: "richtig" | "falsch") =>
  Object.values(objekt(d, "aufgaben")).reduce<number>((n, x) => n + ((x as Record<string, number>)?.[k] ?? 0), 0);

export function pseAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "richtig", titel: "Rallye: richtig", icon: "✔", art: "zahl", wert: d => summe(d, "richtig") },
      { id: "falsch", titel: "Rallye: Fehlversuche", icon: "✘", art: "zahl", wert: d => summe(d, "falsch") },
      { id: "runden", titel: "Rallye-Runden", icon: "🏁", art: "zahl", wert: d => zahl(d, "runden") },
      { id: "beste", titel: `Beste Runde (von ${PUNKTE_JE_RUNDE})`, icon: "⭐", art: "zahl", wert: d => zahl(d, "besteRunde") },
      { id: "erfolge", titel: "Erfolge", icon: "🏆", art: "anteil", max: ERFOLGE.length, wert: d => liste(d, "erfolge").length },
      { id: "angesehen", titel: "Angesehene Elemente", icon: "🔎", art: "zahl", wert: d => liste(d, "angesehen").length },
    ],
    aufgaben: AUFGABENARTEN.map(a => ({ id: a.id, titel: `Rallye: ${a.titel}` })),
    geschafft: (d, id) => (((objekt(d, "aufgaben")[id] as { richtig?: number } | undefined)?.richtig) ?? 0) > 0,
    rang: { titel: "Beste Rallye-Runde", art: "zahl", richtung: "max", wert: d => zahl(d, "besteRunde") },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
