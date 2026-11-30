/** »Wellenfunktionskollaps« in Dashboard und Auswertung: nur Erkunden, keine Punkte (lib/simStand.ts). */
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

const zaehler = (k: string) => (d: Daten) => (objekt(d, "zaehler")[k] as number | undefined) ?? null;

export const wfcAnsicht = () => simAnsicht({
  extra: [
    { id: "fertig", titel: "Fertige Läufe (Kacheln/Vorlage)", icon: "🧩", art: "zahl", wert: zaehler("fertig") },
    { id: "texturen", titel: "Texturen synthetisiert", icon: "🧵", art: "zahl", wert: zaehler("texturen") },
  ],
});
