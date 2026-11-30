/** »Wilson-Zyklus« in Dashboard und Auswertung: Quiz »Welche Phase?« je Phase, Querschnitt als Erkunden. */
import { objekt, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { PHASEN } from "./modell";

export function wilsonAnsicht(): SitzungAnsicht {
  return simAnsicht({
    aufgaben: PHASEN.map(p => ({ id: `phase-${p.id}`, titel: p.name })),
    extra: [
      { id: "phasen", titel: "Phasen im Querschnitt angesehen", icon: "🌋", art: "zahl",
        wert: d => (objekt(d, "zaehler").phasen as number | undefined) ?? null },
    ],
  });
}
