/** »Runoff« in Dashboard und Auswertung. */
import { liste, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { FARBEN, KAPITEL, TATEN, ZETTEL } from "./fortschritt";

export const runoffAnsicht = (): SitzungAnsicht => ({
  spalten: [
    { id: "kapitel", titel: "Kapitel geschafft", icon: "📜", art: "anteil", wert: d => liste(d, "kapitel").length, max: Object.keys(KAPITEL).length },
    { id: "farben", titel: "Farben gefunden", icon: "🎨", art: "anteil", wert: d => liste(d, "farben").length, max: Object.keys(FARBEN).length },
    { id: "zettel", titel: "Zettel gefunden", icon: "🗒️", art: "anteil", wert: d => (typeof d.zettel === "number" ? d.zettel : 0), max: ZETTEL.length },
  ],
  aufgaben: [
    ...Object.entries(KAPITEL).map(([id, titel]) => ({ id, titel, icon: "📜" })),
    ...Object.entries(FARBEN).map(([id, titel]) => ({ id: `farbe-${id}`, titel: `Farbe: ${titel}`, icon: "🎨" })),
    ...Object.entries(TATEN).map(([id, titel]) => ({ id: `tat-${id}`, titel: `Skizzenbuch: ${titel}`, icon: "✏️" })),
  ],
  geschafft: (d, id) => id.startsWith("farbe-") ? liste(d, "farben").includes(id.slice(6)) : id.startsWith("tat-") ? liste(d, "taten").includes(id.slice(4)) : liste(d, "kapitel").includes(id),
  log: d => liste(d, "log") as LogEintrag[],
});
