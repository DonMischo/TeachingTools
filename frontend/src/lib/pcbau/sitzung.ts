/** »PC-Werkstatt« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts und lib/simStand.ts). */
import { simAnsicht } from "@/lib/simStand";
import { ALLTAGSGERAETE } from "./evas";
import { GERAETE } from "./geraete";

export const pcbauAnsicht = () => simAnsicht({
  aufgaben: [
    ...GERAETE.filter(g => g.bauen).map(g => ({ id: `bauen-${g.id}`, titel: `${g.name} gebaut`, icon: "🔧" })),
    ...GERAETE.map(g => ({ id: `erkennen-${g.id}`, titel: `Teile erkannt: ${g.name}`, icon: "🔍" })),
    { id: "evas-tippen", titel: "EVAS: Signal verfolgt", icon: "⌨️" },
    { id: "evas-vergessen", titel: "EVAS: ohne Speichern ausgeschaltet", icon: "🫥" },
    { id: "evas-gemerkt", titel: "EVAS: gespeichert und wieder geöffnet", icon: "💾" },
    { id: "evas-unsichtbar", titel: "EVAS: ohne Monitor getippt", icon: "🙈" },
    { id: "evas-ton", titel: "EVAS: Ton abgespielt", icon: "🔊" },
    ...ALLTAGSGERAETE.map(g => ({ id: `evas-geraet-${g.id}`, titel: `EVAS: ${g.name} eingeteilt`, icon: g.icon })),
  ],
  spiele: [
    ...GERAETE.map(g => ({ id: `quiz-${g.id}`, titel: `Quiz ${g.name}`, icon: g.icon })),
    { id: "evas-kaputt", titel: "EVAS: Was ist kaputt?", icon: "🔧" },
  ],
});
