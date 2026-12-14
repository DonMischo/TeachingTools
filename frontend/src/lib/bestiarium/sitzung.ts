/**
 * Bestiarium in Dashboard und Auswertung: gewonnene Karten, gehörte Gerüchte, studierte Karten
 * (zwei richtige Fragen zur Wiki-Seite). Gemeldet über useStandMelden (lib/simStand.ts).
 */
import { simAnsicht } from "@/lib/simStand";
import { objekt, type Daten, type SitzungAnsicht } from "@/lib/sitzung/typen";

const zaehler = (d: Daten, k: string) => {
  const v = objekt(d, "zaehler")[k];
  return typeof v === "number" ? v : null;
};

export function bestiariumAnsicht(): SitzungAnsicht {
  return simAnsicht({
    aufgaben: [{ id: "studiert", titel: "Karten studiert", icon: "⭐" }],
    extra: [
      { id: "karten", titel: "Karten gewonnen", icon: "🃏", art: "zahl", wert: d => zaehler(d, "karten") },
      { id: "geruechte", titel: "Gerüchte gehört", icon: "👂", art: "zahl", wert: d => zaehler(d, "geruechte") },
      { id: "steine", titel: "Teleportsteine entdeckt", icon: "✨", art: "zahl", wert: d => zaehler(d, "steine") },
    ],
  });
}
