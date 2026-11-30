/** »Rechenzeichen« in Dashboard und Auswertung. Nur Erkunden: welche Zeichen angesehen wurden, keine Punkte. */
import { objekt, type Daten, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { ZEICHEN } from "@/components/rechenzeichen/Rechenzeichen";

const gesehen = (d: Daten, id: string) => ((objekt(d, "zaehler")[`zeichen-${id}`] as number) ?? 0) > 0;

export const rechenzeichenAnsicht = (): SitzungAnsicht => ({
  ...simAnsicht({
    extra: [{ id: "zeichen", titel: "Angesehene Zeichen", icon: "➗", art: "anteil", max: ZEICHEN.length,
      wert: d => ZEICHEN.filter(z => gesehen(d, z.id)).length }],
  }),
  aufgaben: ZEICHEN.map(z => ({ id: z.id, titel: z.name, icon: z.zeichen })),
  geschafft: gesehen,
});
