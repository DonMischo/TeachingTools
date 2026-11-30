/** »Brüche« in Dashboard und Auswertung: Üben je Rechenart, Bruchteile, Bruch-Memory. */
import type { SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { OPS } from "@/lib/brueche";

const NAME: Record<string, string> = { "+": "Addieren", "−": "Subtrahieren", "·": "Multiplizieren", ":": "Dividieren" };

export const bruecheAnsicht = (): SitzungAnsicht => simAnsicht({
  aufgaben: [
    ...OPS.map(o => ({ id: `rechnen${o}`, titel: `Brüche ${NAME[o]}`, icon: o })),
    { id: "bruchteil", titel: "Bruchteile von Größen", icon: "⚖️" },
    { id: "memory", titel: "Bruch-Memory geschafft", icon: "⭐" },
  ],
});
