/** »Farbmodelle« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts und lib/simStand.ts). */
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

const modelle = (d: Daten) => (objekt(d, "zaehler").modelle as number | undefined) ?? null;

export const farbmodelleAnsicht = () => simAnsicht({
  aufgaben: [
    { id: "mischen-1", titel: "Farbe gemischt (⭐ 00/80/FF)", icon: "1️⃣" },
    { id: "mischen-2", titel: "Farbe gemischt (⭐⭐ Einer 0)", icon: "2️⃣" },
    { id: "mischen-3", titel: "Farbe gemischt (⭐⭐⭐ alles)", icon: "3️⃣" },
  ],
  spiele: [{ id: "farbmischer", titel: "Farbmischer (Sterne je Runde)", icon: "🎨" }],
  rang: "farbmischer",
  extra: [{ id: "modelle", titel: "Farbmodelle angesehen", icon: "🌈", art: "zahl", wert: modelle }],
});
