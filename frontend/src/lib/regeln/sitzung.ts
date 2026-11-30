/** »Regel-Labor« in Dashboard und Auswertung: Rätsel als Aufgaben, der Rest nur Erkunden (lib/simStand.ts). */
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { RAETSEL } from "./lehrgang";

const zaehler = (k: string) => (d: Daten) => (objekt(d, "zaehler")[k] as number | undefined) ?? null;

export const regelnAnsicht = () => simAnsicht({
  aufgaben: RAETSEL.map(r => ({ id: r.id, titel: `Rätsel: ${r.titel}`, icon: "🧩" })),
  extra: [
    { id: "laeufe", titel: "Programme durchlaufen (Lehrgang/Labor)", icon: "🧪", art: "zahl", wert: zaehler("laeufe") },
    { id: "labyrinthe", titel: "Labyrinthe gelöst", icon: "🌀", art: "zahl", wert: zaehler("labyrinthe") },
    { id: "gebaeude", titel: "Gebäude durchlaufen", icon: "🏢", art: "zahl", wert: zaehler("gebaeude") },
  ],
});
