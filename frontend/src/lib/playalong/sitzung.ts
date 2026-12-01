/**
 * »Play-Along« in Dashboard und Auswertung (lib/sitzung/typen.ts).
 *
 * Gemeldet wird, welche Stimme jemand gerade spielt, und der Bestwert beim
 * Mittippen im Üben-Reiter (Treffsicherheit in Prozent). Gespielt wird mit
 * echten Instrumenten — das sieht der Server nicht, und es wird auch nichts
 * erfunden.
 */
import { liste, zahl, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import type { MitLog } from "@/lib/simStand";

export interface PlayalongStand extends MitLog {
  stueck: string | null;
  stimme: string | null;
  /** beste Treffsicherheit beim Mittippen, 0–100 */
  best: number | null;
  runden: number;
}

export const leererPlayalongStand = (): PlayalongStand => ({ stueck: null, stimme: null, best: null, runden: 0, log: [] });

const text = (d: Daten, k: string) => (typeof d[k] === "string" ? (d[k] as string) : null);

export function playalongAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "stimme", titel: "Stimme", icon: "🎼", art: "text", wert: d => text(d, "stimme") },
      { id: "stueck", titel: "Stück", icon: "🎵", art: "text", wert: d => text(d, "stueck") },
      { id: "best", titel: "Mittippen (Bestwert)", icon: "🎯", art: "zahl", einheit: "%", wert: d => zahl(d, "best") },
      { id: "runden", titel: "Übungsrunden", icon: "🔁", art: "zahl", wert: d => zahl(d, "runden") },
    ],
    rang: { titel: "Mittippen (Bestwert)", art: "zahl", richtung: "max", wert: d => zahl(d, "best") },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
