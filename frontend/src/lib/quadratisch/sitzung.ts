/** »Quadratische Funktionen« in Dashboard und Auswertung: Üben je Art, Prüfungsaufgaben, Korbwurf, Feuerwehr. */
import { matheAnsicht } from "@/lib/mathe-stand";
import { PRUEF_ARTEN, UEB_ARTEN } from "@/lib/quadratisch";

export const quadratischAnsicht = () => matheAnsicht({
  aufgaben: [
    ...UEB_ARTEN.map(a => ({ id: `ueben-${a.id}`, titel: `Üben: ${a.label}` })),
    ...PRUEF_ARTEN.map(a => ({ id: `pruefung-${a.id}`, titel: `Prüfung: ${a.label}`, icon: a.icon })),
  ],
  spiele: [
    { id: "korbwurf", titel: "Korbwurf", icon: "🏀", einheit: "P." },
    { id: "feuerwehr", titel: "Feuerwehr", icon: "🚒", einheit: "P." },
  ],
  rang: "korbwurf",
});
