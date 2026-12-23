/** »anatomie« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

export const anatomieAnsicht = () => simAnsicht({
  aufgaben: [
    { id: "brille", titel: "Passende Brille", icon: "👓" },
    { id: "schaerfe", titel: "Scharf stellen", icon: "🔭" },
  ],
});
