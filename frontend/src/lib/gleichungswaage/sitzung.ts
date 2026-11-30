/** »Gleichungswaage« in Dashboard und Auswertung: gelöste Aufgaben je Modus. */
import type { SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

export const gleichungswaageAnsicht = (): SitzungAnsicht => simAnsicht({
  aufgaben: [
    { id: "rechnen-zeichen", titel: "Rechnen: <, = oder >", icon: "🍎" },
    { id: "rechnen-fuellen", titel: "Rechnen: Waage auffüllen", icon: "🍎" },
    { id: "zahlen", titel: "Gleichung mit x gelöst", icon: "🔢" },
    { id: "variablen", titel: "Formel umgestellt", icon: "🔤" },
    { id: "chemie", titel: "Reaktionsgleichung ausgeglichen", icon: "⚗️" },
  ],
});
