/** »ShroomWorld« in Dashboard und Auswertung. */
import { liste, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { ERFOLGE, SEITEN, WAELDER } from "./fortschritt";

export const shroomworldAnsicht = (): SitzungAnsicht => ({
  spalten: [
    { id: "waelder", titel: "Gewonnene Wälder", icon: "🌲", art: "anteil", wert: d => liste(d, "waelder").length, max: WAELDER.length },
    { id: "erfolge", titel: "Erfolge", icon: "🏅", art: "anteil", wert: d => liste(d, "erfolge").length, max: Object.keys(ERFOLGE).length },
    { id: "seiten", titel: "Seiten im Pilzführer", icon: "📖", art: "anteil", wert: d => (typeof d.seiten === "number" ? d.seiten : 0), max: SEITEN },
  ],
  aufgaben: [
    ...Object.entries(ERFOLGE).map(([id, titel]) => ({ id, titel, icon: "🏅" })),
    ...WAELDER.map((titel, i) => ({ id: `wald-${i}`, titel: `Gewonnen: ${titel}`, icon: "🌲" })),
  ],
  geschafft: (d, id) => (id.startsWith("wald-") ? liste(d, "waelder").includes(Number(id.slice(5))) : liste(d, "erfolge").includes(id)),
  log: d => liste(d, "log") as LogEintrag[],
});
