/** »GTA – zu Fuß« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts). */
import { liste, zahl, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import type { MitLog } from "@/lib/simStand";
import { ERFOLGE, MAX_SCHWERE, MISSIONEN, type Fortschritt } from "./missionen";

export type VerkehrStand = MitLog & {
  erledigt: string[]; erfolge: string[]; schwere: number; querungen: number; meter: number;
  muell: number; fuehrerschein: boolean; karma: number;
};

export const leererVerkehrStand = (): VerkehrStand => ({
  erledigt: [], erfolge: [], schwere: 0, querungen: 0, meter: 0, muell: 0, fuehrerschein: false, karma: 0, log: [],
});

/** Kennzahlen aus dem Fortschritt der Aufträge übernehmen; der Verlauf bleibt. */
export function mitFortschritt(s: VerkehrStand, f: Fortschritt, karma: number): VerkehrStand {
  return {
    ...s,
    erledigt: [...f.erledigt], erfolge: [...(f.erfolge ?? [])], schwere: f.schwere,
    querungen: f.stat?.querungen ?? 0, meter: Math.round(f.stat?.meter ?? 0), muell: f.stat?.muell ?? 0,
    fuehrerschein: (f.stat?.fuehrerschein ?? 0) > 0, karma,
  };
}

/** Logtexte für frisch erledigte Aufträge und Erfolge. */
export function neuTexte(auftraege: string[], erfolge: string[]): string[] {
  return [
    ...auftraege.map(id => `Auftrag geschafft: ${MISSIONEN.find(m => m.id === id)?.titel ?? id}`),
    ...erfolge.map(id => { const e = ERFOLGE.find(x => x.id === id); return e ? `Erfolg: ${e.icon} ${e.titel}` : `Erfolg: ${id}`; }),
  ];
}

export function verkehrAnsicht(): SitzungAnsicht {
  const pflicht = MISSIONEN.filter(m => m.pflicht);
  return {
    spalten: [
      { id: "fuehrerschein", titel: "Fußgänger-Führerschein", icon: "🪪", art: "text", wert: d => (d.fuehrerschein ? "🪪" : null) },
      { id: "pflicht", titel: "Pflichtaufträge", icon: "📋", art: "anteil", max: pflicht.length,
        wert: d => pflicht.filter(m => liste(d, "erledigt").includes(m.id)).length },
      { id: "auftraege", titel: "Aufträge gesamt", icon: "✅", art: "anteil", max: MISSIONEN.length, wert: d => liste(d, "erledigt").length },
      { id: "schwere", titel: `Schwere Verstöße (bis ${MAX_SCHWERE} erlaubt)`, icon: "⛔", art: "zahl", wert: d => zahl(d, "schwere") },
      { id: "karma", titel: "Karma (diese Runde)", icon: "💚", art: "zahl", wert: d => zahl(d, "karma") },
      { id: "querungen", titel: "Sichere Querungen", icon: "🚸", art: "zahl", wert: d => zahl(d, "querungen") },
      { id: "erfolge", titel: "Erfolge", icon: "🏆", art: "anteil", max: ERFOLGE.length, wert: d => liste(d, "erfolge").length },
    ],
    aufgaben: MISSIONEN.map(m => ({ id: m.id, titel: m.titel, icon: m.icon })),
    geschafft: (d, id) => liste(d, "erledigt").includes(id),
    log: d => liste(d, "log") as LogEintrag[],
  };
}
