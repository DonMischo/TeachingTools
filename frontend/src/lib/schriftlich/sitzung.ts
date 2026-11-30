/** »Schriftliche Rechenverfahren« in Dashboard und Auswertung: Karopapier je Rechenart, Fehlerdetektiv. */
import type { SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

export const schriftlichAnsicht = (): SitzungAnsicht => simAnsicht({
  aufgaben: [
    { id: "ueben+", titel: "Schriftlich addieren", icon: "➕" },
    { id: "ueben−", titel: "Schriftlich subtrahieren", icon: "➖" },
    { id: "ueben·", titel: "Schriftlich multiplizieren", icon: "✖️" },
    { id: "ueben:", titel: "Schriftlich dividieren", icon: "➗" },
    { id: "fehler", titel: "Fehler gefunden (Detektiv)", icon: "🔎" },
  ],
  spiele: [{ id: "detektiv", titel: "Fehlerdetektiv", icon: "🕵️" }],
  rang: "detektiv",
});
