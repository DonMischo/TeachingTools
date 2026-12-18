/** »physik« in Dashboard und Auswertung (lib/sitzung/typen.ts). */
import { simAnsicht } from "@/lib/simStand";

export const physikAnsicht = () => simAnsicht({
  aufgaben: [{ id: "aufbau", titel: "Aufbau", icon: "🔧" }],
});
