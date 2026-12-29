/**
 * »Atommodelle« (Atomwerkstatt) in Dashboard und Auswertung (siehe lib/sitzung/typen.ts).
 * Ohne Richtig/Falsch: gemeldet wird, welche Moleküle im Lewis-Labor selbst
 * fertig gebaut wurden (alle Oktette/Duette voll), welche Elemente als
 * Atommodell angesehen und welche Versuche im Teilchenmodell und am Gitter
 * geöffnet wurden.
 */
import { liste, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/hooks/useSimStand";

export const ATOM_REITER = [
  { id: "atom", titel: "Atommodelle", icon: "⚛️" },
  { id: "bindung", titel: "Verbindungen", icon: "🔗" },
  { id: "lewis", titel: "Lewis-Labor", icon: "🧲" },
  { id: "teilchen", titel: "Teilchenmodell", icon: "🧊" },
  { id: "gitter", titel: "Gitter", icon: "🧱" },
] as const;

export type AtomEreignis =
  | { art: "reiter"; id: string }
  | { art: "element"; z: number; name: string }
  /** Ein vollständiges Molekül im Lewis-Labor; `vorlage`: aus der Vorlagenliste eingesetzt */
  | { art: "molekuel"; formel: string; name: string | null; vorlage: boolean }
  | { art: "vorlage"; label: string }
  | { art: "versuch"; text: string };

export interface AtomStand extends MitLog {
  reiter: string[];
  /** Ordnungszahlen der angesehenen Atommodelle */
  elemente: number[];
  /** Selbst gebaute Moleküle (Summenformeln) */
  molekuele: string[];
  /** Geöffnete Versuche im Teilchenmodell und am Gitter */
  versuche: string[];
}

export const leererAtomStand = (): AtomStand => ({ reiter: [], elemente: [], molekuele: [], versuche: [], log: [] });

const dazu = (l: readonly (string | number)[], x: string | number) => (l.includes(x) ? l : [...l, x]);

export function atomEreignis(s: AtomStand, e: AtomEreignis): AtomStand {
  const einmal = (n: AtomStand, text: string, ok?: boolean) => (s.log.at(-1)?.text === text ? s : mitLog(n, text, ok));
  switch (e.art) {
    case "reiter": {
      const r = ATOM_REITER.find(x => x.id === e.id);
      return r ? einmal({ ...s, reiter: dazu(s.reiter, e.id) as string[] }, `${r.icon} Reiter »${r.titel}«`) : s;
    }
    case "element":
      return einmal({ ...s, elemente: dazu(s.elemente, e.z) as number[] }, `⚛️ Atommodell: ${e.name}`);
    case "molekuel": {
      const wer = `${e.formel}${e.name ? ` (${e.name})` : ""}`;
      if (e.vorlage) return einmal(s, `🧲 Molekül ${wer} aus der Vorlage`);
      return mitLog({ ...s, molekuele: dazu(s.molekuele, e.formel) as string[] }, `🧲 Molekül ${wer} gebaut`, true);
    }
    case "vorlage":
      return einmal(s, `📋 Vorlage ${e.label} eingesetzt`);
    case "versuch":
      return einmal({ ...s, versuche: dazu(s.versuche, e.text) as string[] }, `${/^(Gitter|Lösen)/.test(e.text) ? "🧱" : "🧊"} ${e.text}`);
  }
}

export function atomAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "molekuele", titel: "Selbst gebaute Moleküle", icon: "🧲", art: "zahl", wert: d => liste(d, "molekuele").length },
      { id: "elemente", titel: "Angesehene Atommodelle", icon: "⚛️", art: "zahl", wert: d => liste(d, "elemente").length },
      { id: "versuche", titel: "Versuche mit Teilchen und Gittern", icon: "🧊", art: "zahl", wert: d => liste(d, "versuche").length },
      { id: "liste", titel: "Gebaute Moleküle", art: "text", wert: d => (liste(d, "molekuele") as string[]).join(", ") || null },
    ],
    aufgaben: ATOM_REITER.map(r => ({ id: r.id, titel: r.titel, icon: r.icon })),
    geschafft: (d, id) => liste(d, "reiter").includes(id),
    log: d => liste(d, "log") as LogEintrag[],
  };
}
