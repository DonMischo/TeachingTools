/** »Rechenregeln« in Dashboard und Auswertung: Ergebnisse im Obstkorb und bei den Stufenzahlen. */
import type { SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

export const rechenregelnAnsicht = (): SitzungAnsicht => simAnsicht({
  aufgaben: [
    { id: "korb", titel: "Obstkorb: Term ausrechnen", icon: "🍎" },
    { id: "stufen", titel: "Stufenzahlen", icon: "🎚️" },
  ],
});
