/** »Zahlenbereiche« in Dashboard und Auswertung: Einsortieren, Zahlen-Detektiv, Zahlenregen. */
import type { SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

export const zahlenbereicheAnsicht = (): SitzungAnsicht => simAnsicht({
  aufgaben: [
    { id: "einsortieren", titel: "Einsortieren im Mengenbild", icon: "🪆" },
    { id: "bereiche", titel: "Alle Bereiche einer Zahl (Detektiv)", icon: "🔎" },
  ],
  spiele: [
    { id: "detektiv", titel: "Zahlen-Detektiv", icon: "🕵️" },
    { id: "regen", titel: "Zahlenregen", icon: "🌧️" },
  ],
  rang: "detektiv",
});
