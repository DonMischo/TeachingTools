/** »nobody« in Dashboard und Auswertung: nur, was der Wurm geschafft hat. Es gibt bewusst keine Rangliste. */
import { simAnsicht } from "@/lib/simStand";

export const nobodyAnsicht = () => simAnsicht({ spiele: [{ id: "wurm", titel: "Lichter eures Wurms", icon: "🪱" }] });
