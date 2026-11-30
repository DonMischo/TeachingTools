/** »Funktionen und Koordinatensystem« in Dashboard und Auswertung: geschaffte Level im Koordinaten-Lauf. */
import { matheAnsicht } from "@/lib/mathe-stand";
import { LEVEL, WELTEN } from "@/lib/koordinaten/level";

export const funktionenAnsicht = () => matheAnsicht({
  aufgaben: LEVEL.map(l => ({ id: `lauf-${l.id}`, titel: `Welt ${l.welt}: ${l.titel}`, icon: WELTEN.find(w => w.nr === l.welt)?.icon })),
});
