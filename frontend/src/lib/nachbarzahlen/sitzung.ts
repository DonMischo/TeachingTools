/** »nachbarzahlen« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

export const nachbarzahlenAnsicht = () => simAnsicht({
  aufgaben: [{ id: "nachfolger", titel: "Nachfolger", icon: "➡️" }],
});
