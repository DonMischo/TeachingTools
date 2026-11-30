/** »Stellenwerttafeln« in Dashboard und Auswertung: Üben je Aufgabenart, Geheimbotschaft, Spiel-Bestwerte. */
import type { SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { UEB_ARTEN } from "@/lib/stellenwert";

export const stellenwertAnsicht = (): SitzungAnsicht => simAnsicht({
  aufgaben: [
    ...UEB_ARTEN.map(a => ({ id: a.id, titel: a.label })),
    { id: "geheim", titel: "Geheimbotschaft geknackt", icon: "🕵️" },
  ],
  spiele: [
    { id: "bitfall", titel: "Bit-Fall", icon: "🧱" },
    { id: "zaehlwerk", titel: "Zählwerk-Rennen", icon: "🚗" },
  ],
  rang: "bitfall",
});
