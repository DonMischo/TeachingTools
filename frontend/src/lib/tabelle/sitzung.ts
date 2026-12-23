/** »Lebende Tabelle« in Dashboard und Auswertung (lib/simStand.ts): die drei Fälle als Aufgaben,
 *  dazu Zähler fürs Erkunden. */
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { FAELLE } from "./faelle";

const zaehler = (id: string) => (d: Daten) => (objekt(d, "zaehler")[id] as number | undefined) ?? null;

export const TABELLE_ZAEHLER = [
  { id: "formel", titel: "Formeln gebaut", icon: "✏️" },
  { id: "anker", titel: "Mit Anker $ gerechnet", icon: "⚓" },
  { id: "kopieren", titel: "Formeln kopiert", icon: "⬇️" },
  { id: "kreis", titel: "Kreise gebaut", icon: "🔁" },
];

export const tabelleAnsicht = () => simAnsicht({
  aufgaben: FAELLE.map(f => ({ id: f.id, titel: f.titel, icon: f.icon })),
  extra: TABELLE_ZAEHLER.map(z => ({ id: z.id, titel: z.titel, icon: z.icon, art: "zahl" as const, wert: zaehler(z.id) })),
});
