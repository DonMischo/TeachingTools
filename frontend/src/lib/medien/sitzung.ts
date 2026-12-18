/** »Geschichte der Medien« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts). */
import { liste, zahl, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import type { MitLog } from "@/lib/simStand";
import { MEDIEN } from "./medien";
import { DEMO_AUFGABEN, ERPROBT, istSpiel } from "./erprobt";
import { ERFOLGE, erreichte } from "./erfolge";
import type { Fortschritt } from "./fortschritt";

export type MedienStand = MitLog & { stationen: string[]; demos: string[]; eilbote: number; sortieren: number; sender: number; erfolge: number };

export const leererMedienStand = (): MedienStand => ({ stationen: [], demos: [], eilbote: 0, sortieren: 0, sender: 0, erfolge: 0, log: [] });

/** Kennzahlen aus dem Fortschritt (Server oder Browser) übernehmen; der Verlauf bleibt. */
export function mitFortschritt(s: MedienStand, f: Fortschritt): MedienStand {
  // `demos` zählt nur die Demos an den Stationen; die Marken der Spiele stecken in den Erfolgen
  const demos = f.erprobt.filter(id => DEMO_AUFGABEN.some(d => d.id === id));
  // »Wer sendet, wer zahlt?«: 0 = noch nicht, 1 = durchgespielt, 2 = mit höchstens zwei Fehlern
  const sender = f.erprobt.includes("sender-profi") ? 2 : f.erprobt.includes("sender") ? 1 : 0;
  return { ...s, stationen: [...f.geschafft], demos, eilbote: f.eilbote, sortieren: f.sortieren, sender, erfolge: erreichte(f).size };
}

/** Was eine Änderung Neues gebracht hat, als Logtexte. */
export function medienTexte(vorher: Fortschritt, nachher: Fortschritt): string[] {
  const t: string[] = [];
  for (const id of nachher.geschafft.filter(x => !vorher.geschafft.includes(x))) {
    const m = MEDIEN.find(x => x.id === id);
    t.push(`Station geschafft: ${m ? `${m.icon} ${m.name}` : id}`);
  }
  for (const id of nachher.erprobt.filter(x => !vorher.erprobt.includes(x))) {
    const d = ERPROBT.find(x => x.id === id);
    t.push(`${d && istSpiel(d) ? "Spiel geschafft" : "Demo gelöst"}: ${d ? `${d.icon} ${d.name}` : id}`);
  }
  if (nachher.eilbote > vorher.eilbote) t.push(`Eilbote: neuer Rekord ${nachher.eilbote}`);
  if (nachher.sortieren > vorher.sortieren) t.push(`Wer war zuerst?: neuer Rekord ${nachher.sortieren}`);
  const alt = erreichte(vorher);
  for (const e of ERFOLGE.filter(e => !alt.has(e.id) && e.wert(nachher) >= e.ziel)) t.push(`Erfolg: ${e.icon} ${e.name}`);
  return t;
}

export function medienAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "stationen", titel: "Geschaffte Stationen", icon: "🏁", art: "anteil", max: MEDIEN.length, wert: d => liste(d, "stationen").length },
      { id: "demos", titel: "Gelöste Demos", icon: "🧪", art: "anteil", max: DEMO_AUFGABEN.length, wert: d => liste(d, "demos").length },
      { id: "eilbote", titel: "Rekord Eilbote", icon: "🏃", art: "zahl", wert: d => zahl(d, "eilbote") },
      { id: "sortieren", titel: "Rekord Wer war zuerst?", icon: "🧩", art: "zahl", wert: d => zahl(d, "sortieren") },
      { id: "sender", titel: "Wer sendet, wer zahlt?", icon: "📡", art: "text", wert: d => (zahl(d, "sender") === 2 ? "höchstens 2 Fehler" : zahl(d, "sender") === 1 ? "geschafft" : null) },
      { id: "erfolge", titel: "Erfolge", icon: "🏆", art: "anteil", max: ERFOLGE.length, wert: d => zahl(d, "erfolge") ?? 0 },
    ],
    aufgaben: MEDIEN.map(m => ({ id: m.id, titel: m.name, icon: m.icon })),
    geschafft: (d, id) => liste(d, "stationen").includes(id),
    rang: { titel: "Geschaffte Stationen", art: "zahl", richtung: "max", wert: d => liste(d, "stationen").length },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
