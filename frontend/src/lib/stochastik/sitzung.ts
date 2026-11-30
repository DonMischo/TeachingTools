/** »Daten und Stochastik« in Dashboard und Auswertung: Übungen je Lektion, Spiele mit Bestwert. */
import { matheAnsicht } from "@/lib/mathe-stand";
import { UEB_LEKTIONEN } from "./aufgaben";
import { lektion } from "./lektionen";
import { SPIELE } from "./spiele";

export const stochastikAnsicht = () => matheAnsicht({
  aufgaben: UEB_LEKTIONEN.map(id => { const l = lektion(id); return { id: `ueben-${id}`, titel: l.label, icon: l.icon }; }),
  spiele: SPIELE.map(s => ({ id: s.id, titel: s.name, icon: s.icon })),
  rang: "blitz",
});
