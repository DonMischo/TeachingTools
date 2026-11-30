/** »Ähnlichkeit und Maßstab« in Dashboard und Auswertung: Übungen je Art, Zoom-Treffer. */
import { matheAnsicht } from "@/lib/mathe-stand";
import { AUFGABEN_ARTEN } from "@/lib/aehnlichkeit";

export const aehnlichkeitAnsicht = () => matheAnsicht({
  aufgaben: AUFGABEN_ARTEN.map(a => ({ id: a.id, titel: a.label })),
  spiele: [{ id: "zoom", titel: "Zoom-Treffer", icon: "🎯", einheit: "P." }],
  rang: "zoom",
});
