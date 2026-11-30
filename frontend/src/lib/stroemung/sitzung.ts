/**
 * »Druck & Strömung« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts).
 * Die Stationen sind zum Ausprobieren da, ohne Richtig/Falsch: gemeldet wird,
 * welche Stationen jemand geöffnet hat — keine erfundenen Punkte.
 */
import { liste, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/hooks/useSimStand";
import { STATIONEN } from "./stationen";

export interface StroemungStand extends MitLog {
  /** Geöffnete Stationen (Ids), in der Reihenfolge des ersten Besuchs */
  besucht: string[];
}

export const leererStroemungStand = (): StroemungStand => ({ besucht: [], log: [] });

const station = (id: string) => STATIONEN.find(s => s.id === id);

/** Eine Station geöffnet; zweimal hintereinander dieselbe zählt einmal. */
export function stationGeoeffnet(s: StroemungStand, id: string): StroemungStand {
  const st = station(id);
  if (!st) return s;
  const text = `${st.icon} Station »${st.titel}« geöffnet`;
  if (s.log.at(-1)?.text === text) return s;
  return mitLog({ ...s, besucht: s.besucht.includes(id) ? s.besucht : [...s.besucht, id] }, text);
}

export function stroemungAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "besucht", titel: "Geöffnete Stationen", icon: "💧", art: "anteil", max: STATIONEN.length, wert: d => liste(d, "besucht").length },
    ],
    aufgaben: STATIONEN.map(s => ({ id: s.id, titel: s.titel, icon: s.icon })),
    geschafft: (d, id) => liste(d, "besucht").includes(id),
    log: d => liste(d, "log") as LogEintrag[],
  };
}
