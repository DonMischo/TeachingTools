/** »PC-Werkstatt« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts und lib/simStand.ts). */
import { simAnsicht } from "@/lib/simStand";
import { GERAETE } from "./geraete";

export const pcbauAnsicht = () => simAnsicht({
  aufgaben: [
    ...GERAETE.filter(g => g.bauen).map(g => ({ id: `bauen-${g.id}`, titel: `${g.name} gebaut`, icon: "🔧" })),
    ...GERAETE.map(g => ({ id: `erkennen-${g.id}`, titel: `Teile erkannt: ${g.name}`, icon: "🔍" })),
  ],
  spiele: GERAETE.map(g => ({ id: `quiz-${g.id}`, titel: `Quiz ${g.name}`, icon: g.icon })),
});
