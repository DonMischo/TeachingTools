/**
 * »Erosion« in Dashboard und Auswertung. Reines Erkunden: kein Richtig/Falsch,
 * nur was gerechnet wurde (Zähler je Bereich) und der Verlauf.
 */
import { objekt, type Daten, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

const BEREICHE = [
  { id: "fluss", titel: "Flüsse & Täler", icon: "🏞️" },
  { id: "kueste", titel: "Küste", icon: "🌊" },
  { id: "gestein", titel: "Gesteine & Verwitterung", icon: "🪨" },
];

const zaehler = (d: Daten, id: string) => (objekt(d, "zaehler")[id] as number | undefined) ?? null;

export function erosionAnsicht(): SitzungAnsicht {
  return {
    ...simAnsicht({
      extra: BEREICHE.map(b => ({ id: b.id, titel: `Versuche ${b.titel}`, icon: b.icon, art: "zahl" as const, wert: (d: Daten) => zaehler(d, b.id) })),
    }),
    aufgaben: BEREICHE,
    geschafft: (d, id) => (zaehler(d, id) ?? 0) > 0,
  };
}
