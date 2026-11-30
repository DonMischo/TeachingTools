/** »Kreis« in Dashboard und Auswertung: Übungen und Anwendungen je Aufgabenart. */
import { blattAufgaben, matheAnsicht } from "@/lib/mathe-stand";
import { ANWENDUNG_ARTEN, UEBUNG_ARTEN } from "@/lib/kreis-aufgaben";

export const kreisAnsicht = () => matheAnsicht({
  aufgaben: [...blattAufgaben("uebungen", "Übung", UEBUNG_ARTEN), ...blattAufgaben("anwendungen", "Anwendung", ANWENDUNG_ARTEN)],
  spiele: [{ id: "rad", titel: "Rad-Rollen", icon: "🛞", einheit: "P." }],
  rang: "rad",
});
