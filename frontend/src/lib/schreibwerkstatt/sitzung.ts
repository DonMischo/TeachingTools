/** »schreibwerkstatt« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

export const schreibwerkstattAnsicht = () => simAnsicht({
  aufgaben: [
    { id: "elemente", titel: "Textelemente", icon: "🧩" },
    { id: "tabelle", titel: "Tabelle", icon: "▦" },
    { id: "vorlage", titel: "Formatvorlage", icon: "🎨" },
    { id: "gliedern", titel: "Gliedern", icon: "📑" },
    { id: "rechtschreibung", titel: "Rechtschreibung", icon: "🔤" },
  ],
});
