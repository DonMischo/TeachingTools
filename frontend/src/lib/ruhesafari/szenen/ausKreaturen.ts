import type { Szene, Tier } from "../typen";
import { KREATUREN } from "@/lib/pixel/kreaturen";

/**
 * Szene, deren Tiere als Bögen in lib/pixel/kreaturen stehen (Gruppe = Szenen-id; gezeichnet von
 * scripts/ruhesafari/tiere_<szene>.py). Name, Seltenheit, Größe und Infotext kommen von dort;
 * hier steht nur, wo im Bild jedes Tier leben darf. Die Reihenfolge der Orte ist die der Tiere.
 */
export function ausKreaturen(kopf: Pick<Szene, "id" | "name" | "icon" | "beschreibung">, orte: Record<string, Tier["ort"]>): Szene {
  const tiere = Object.entries(orte).map(([id, ort]): Tier => {
    const k = KREATUREN.find(x => x.id === id && x.gruppe === kopf.id);
    if (!k) throw new Error(`Ruhe-Safari: Tier »${id}« fehlt in kreaturen.json (Gruppe ${kopf.id})`);
    return { id, name: k.name, seltenheit: k.seltenheit, ort, groesse: k.groesse, ruhe: k.fliegt ? "schweben" : "atmen", info: k.info };
  });
  return { ...kopf, tiere };
}
