/** »Strahlensätze« in Dashboard und Auswertung: geprüfte Übungen je Art. */
import { matheAnsicht } from "@/lib/mathe-stand";
import { STRAHL_ARTEN } from "@/lib/strahlensaetze/aufgaben";

export const strahlensaetzeAnsicht = () => matheAnsicht({
  aufgaben: STRAHL_ARTEN.map(a => ({ id: a.id, titel: a.label })),
});
