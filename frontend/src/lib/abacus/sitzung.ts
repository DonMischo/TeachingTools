/** »Abakus« in Dashboard und Auswertung. Nur Erkunden: gelegte Zahlen, keine Punkte. */
import { objekt, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

export const abakusAnsicht = (): SitzungAnsicht => simAnsicht({
  extra: [{ id: "gelegt", titel: "Gelegte Zahlen", icon: "🧮", art: "zahl", wert: d => (objekt(d, "zaehler").gelegt as number) ?? 0 }],
});
