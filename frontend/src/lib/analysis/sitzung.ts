/** »Analysis« in Dashboard und Auswertung. */
import { simAnsicht } from "@/lib/simStand";
import { LEKTIONEN } from "./lektionen";
import { SPIELE } from "./spiele";

export const analysisAnsicht = () => simAnsicht({
  aufgaben: LEKTIONEN.map(({ id, titel, icon }) => ({ id, titel, icon })),
  spiele: SPIELE.map(({ id, titel, icon }) => ({ id, titel, icon })),
});
