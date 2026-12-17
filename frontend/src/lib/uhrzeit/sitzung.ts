/** »uhrzeit« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { ARTEN } from "./aufgaben";

/** Die Ids sind die Aufgabenarten, die Ueben.tsx an `melden.geloest` gibt. */
export const uhrzeitAnsicht = () => simAnsicht({
  aufgaben: ARTEN.map(a => ({ id: a.id, titel: a.label, icon: a.icon })),
  extra: [
    { id: "abgehakt", titel: "Schritte abgehakt", icon: "⭐", art: "zahl", wert: d => zaehler(d, "abgehakt") },
    { id: "plan", titel: "Plan gebaut", icon: "🌅", art: "zahl", wert: d => zaehler(d, "plan") },
  ],
});

const zaehler = (d: Daten, k: string) => Number(objekt(d, "zaehler")[k] ?? 0);
