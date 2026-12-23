/** »mikroskop« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

export const mikroskopAnsicht = () => simAnsicht({
  aufgaben: [{ id: "nachfolger", titel: "Nachfolger", icon: "➡️" }],
});
