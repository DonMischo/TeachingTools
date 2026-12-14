/**
 * »Knall-Duell« in Dashboard und Auswertung (lib/sitzung/typen.ts).
 *
 * Den Stand führt der Server (Duelle, Antworten, Treffer); das Gerät meldet
 * ihn nur weiter (`standAus`). So zählt dasselbe, was im Spiel passiert ist.
 */
import { liste, zahl, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import type { Stats } from "./typen";

export type KnallduellStand = Stats & { log: LogEintrag[] };

export function standAus(stats: Stats, log: LogEintrag[]): KnallduellStand {
  return { ...stats, log: log.slice(-50) };
}

/** Anteil richtiger Antworten in Prozent, null ohne Antworten. */
export function trefferquote(d: Daten): number | null {
  const r = zahl(d, "richtig") ?? 0, f = zahl(d, "falsch") ?? 0;
  return r + f ? Math.round((100 * r) / (r + f)) : null;
}

export function knallduellAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "siege", titel: "Siege", icon: "🏆", art: "zahl", wert: d => zahl(d, "siege") },
      { id: "duelle", titel: "Duelle", icon: "⚔️", art: "zahl", wert: d => zahl(d, "duelle") },
      { id: "richtig", titel: "Richtig beantwortet", icon: "✅", art: "zahl", wert: d => zahl(d, "richtig") },
      { id: "quote", titel: "Richtig (Anteil)", icon: "🎯", art: "zahl", einheit: "%", wert: trefferquote },
      { id: "schneller", titel: "Schneller als Gegner·in (Power-ups)", icon: "⚡", art: "zahl", wert: d => zahl(d, "schneller") },
      { id: "schnellste", titel: "Schnellste richtige Antwort", icon: "⏱", art: "zeit",
        wert: d => { const s = zahl(d, "schnellste"); return s == null ? null : Math.round(s * 1000); } },
      { id: "treffer", titel: "Treffer", icon: "💥", art: "zahl", wert: d => zahl(d, "treffer") },
    ],
    rang: { titel: "Richtig beantwortet", art: "zahl", richtung: "max", wert: d => zahl(d, "richtig") },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
