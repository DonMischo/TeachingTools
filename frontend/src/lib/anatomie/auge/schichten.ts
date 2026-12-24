/** Die zwei Schichten des Auges, von außen nach innen. Gezeichnet beim ersten Aufruf (nur im Browser). */
import type { Schicht } from "@/components/anatomie/PixelAnsicht";
import { zeichneAussen } from "./aussen";
import { zeichneSchnitt } from "./schnitt";

let schichten: Schicht[] | undefined;

export function augeSchichten(): Schicht[] {
  return schichten ??= [
    { id: "aussen", name: "Außen: Augapfel und Muskeln", bild: zeichneAussen() },
    { id: "schnitt", name: "Schnitt: Blick hinein", bild: zeichneSchnitt() },
  ];
}
