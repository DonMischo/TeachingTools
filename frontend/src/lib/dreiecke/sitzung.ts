/** »Dreiecke« in Dashboard und Auswertung: Übungen und Anwendungen je Aufgabenart, Dreiecks-Blitz. */
import { blattAufgaben, matheAnsicht } from "@/lib/mathe-stand";
import { ANWENDUNG_ARTEN, UEBUNG_ARTEN } from "@/lib/dreiecke-aufgaben";

export const dreieckeAnsicht = () => matheAnsicht({
  aufgaben: [...blattAufgaben("uebungen", "Übung", UEBUNG_ARTEN), ...blattAufgaben("anwendungen", "Anwendung", ANWENDUNG_ARTEN)],
  spiele: [{ id: "blitz", titel: "Dreiecks-Blitz", icon: "⚡", einheit: "P." }],
  rang: "blitz",
});
