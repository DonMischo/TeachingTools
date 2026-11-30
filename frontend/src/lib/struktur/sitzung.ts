/**
 * »Strukturformeln« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts).
 * Gemeldet wird, welche Verbindungen jemand gezeichnet hat — selbst getippt
 * oder als Beispiel — und welche Namen das Programm nicht erkannt hat.
 */
import { liste, zahl, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/hooks/useSimStand";

/** Beispiele nach Stoffgruppe — der Weg durch die Organik der Mittelstufe. */
export const BEISPIELE: { gruppe: string; namen: string[] }[] = [
  { gruppe: "Alkane", namen: ["Methan", "Propan", "Octan", "2,3-Dimethylbutan", "Cyclohexan"] },
  { gruppe: "Alkene und Alkine", namen: ["Ethen", "Prop-2-en", "Buta-1,3-dien", "Ethin", "3-Methylbut-1-in"] },
  { gruppe: "Halogenalkane", namen: ["2-Chlorpropan", "1,2-Dibromcyclohexan", "1-Chlor-3-Iodpropan"] },
  { gruppe: "Alkohole", namen: ["Methanol", "Ethanol", "Propan-2-ol", "Glycerin"] },
  { gruppe: "Aldehyde und Ketone", namen: ["Methanal", "Pentanal", "Aceton", "Butan-2-on"] },
  { gruppe: "Säuren und Ester", namen: ["Ameisensäure", "Essigsäure", "Butansäure", "Butansäurepropylester"] },
  { gruppe: "Aromaten und Amine", namen: ["Benzol", "Phenol", "Toluol", "Methanamin"] },
];

export interface StrukturStand extends MitLog {
  /** Selbst getippte, erkannte Namen */
  getippt: string[];
  /** Angesehene Beispiele */
  beispiele: string[];
  /** Namen, die nicht erkannt wurden */
  fehler: number;
}

export const leererStrukturStand = (): StrukturStand => ({ getippt: [], beispiele: [], fehler: 0, log: [] });

export interface Gezeichnet { name: string; ok: boolean; formel?: string; beispiel: boolean }

const norm = (n: string) => n.trim().toLowerCase();

export function formelGezeichnet(s: StrukturStand, g: Gezeichnet): StrukturStand {
  const name = g.name.trim();
  if (!name) return s;
  if (!g.ok) return mitLog({ ...s, fehler: s.fehler + 1 }, `Name nicht erkannt: »${name.slice(0, 60)}«`, false);
  const text = `⬡ ${name}${g.formel ? ` → ${g.formel}` : ""}${g.beispiel ? " (Beispiel)" : ""}`;
  if (s.log.at(-1)?.text === text) return s;
  if (g.beispiel) return mitLog({ ...s, beispiele: s.beispiele.includes(name) ? s.beispiele : [...s.beispiele, name] }, text);
  const getippt = s.getippt.some(x => norm(x) === norm(name)) ? s.getippt : [...s.getippt, name];
  return mitLog({ ...s, getippt }, text, true);
}

const gezeigt = (d: Record<string, unknown>) => [...liste(d, "getippt"), ...liste(d, "beispiele")].map(x => norm(String(x)));

export function strukturAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "getippt", titel: "Selbst getippte Verbindungen", icon: "⌨️", art: "zahl", wert: d => liste(d, "getippt").length },
      { id: "beispiele", titel: "Angesehene Beispiele", icon: "📋", art: "zahl", wert: d => liste(d, "beispiele").length },
      { id: "fehler", titel: "Nicht erkannte Namen", icon: "❓", art: "zahl", wert: d => zahl(d, "fehler") },
    ],
    aufgaben: BEISPIELE.map(g => ({ id: g.gruppe, titel: g.gruppe })),
    geschafft: (d, id) => {
      const g = gezeigt(d);
      return !!BEISPIELE.find(x => x.gruppe === id)?.namen.some(n => g.includes(norm(n)));
    },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
