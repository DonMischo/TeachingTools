/** »mikroskop« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";
import { objekt } from "@/lib/sitzung/typen";

const zaehler = (name: string) => (d: Parameters<typeof objekt>[0]) => Number(objekt(d, "zaehler")[name] ?? 0);

export const mikroskopAnsicht = () => simAnsicht({
  extra: [
    { id: "stationen", titel: "Stationen erreicht", icon: "🔬", art: "zahl", wert: zaehler("station") },
    { id: "schnitt", titel: "Blatt geschnitten", icon: "🪒", art: "zahl", wert: zaehler("schnitt") },
  ],
});
