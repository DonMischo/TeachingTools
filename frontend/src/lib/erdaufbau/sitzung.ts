/** »Aufbau der Erde« in Dashboard und Auswertung: Schicht-Quiz im Keilschnitt, sonst Erkunden. */
import { objekt, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { SCHICHTEN } from "@/lib/erde/schichten";

export function erdaufbauAnsicht(): SitzungAnsicht {
  return simAnsicht({
    aufgaben: SCHICHTEN.map(s => ({ id: `schicht-${s.id}`, titel: `Quiz: ${s.name}` })),
    extra: [
      { id: "schichten", titel: "Schichten angesehen", icon: "🧅", art: "zahl",
        wert: d => (objekt(d, "zaehler").schichten as number | undefined) ?? null },
    ],
  });
}
