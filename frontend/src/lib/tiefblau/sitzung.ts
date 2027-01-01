/** »Tiefblau« in Dashboard und Auswertung. */
import { simAnsicht } from "@/lib/simStand";
import { AUFTRAEGE } from "./auftraege";
import { etappen } from "./etappen";
import { THEMEN } from "./forschung";

export const tiefblauAnsicht = () => simAnsicht({
  aufgaben: [
    ...AUFTRAEGE.map(a => ({ id: a.id, titel: a.titel, icon: "🌊" })),
    ...AUFTRAEGE.filter(a => !a.frei).map(a => ({ id: `${a.id}-erklaert`, titel: `${a.titel}: erklärt`, icon: "💬" })),
    ...Object.entries(THEMEN).map(([id, t]) => ({ id: `forschung-${id}`, titel: `Forschung: ${t.name}`, icon: "🔬" })),
    ...etappen().flatMap(e => [{ id: `etappe-${e.id}`, titel: `Station: ${e.titel}`, icon: "🏗️" }, { id: `etappe-${e.id}-erklaert`, titel: `Station: ${e.titel}, erklärt`, icon: "💬" }]),
  ],
});
