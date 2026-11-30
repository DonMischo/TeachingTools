/** »Größen & Einheiten« in Dashboard und Auswertung. Nur Erkunden: geöffnete Größen und Umrechnungen, keine Punkte. */
import { objekt, type Daten, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { KATEGORIEN } from "@/lib/groessen";

const z = (d: Daten, k: string) => (objekt(d, "zaehler")[k] as number) ?? 0;

export const groessenAnsicht = (): SitzungAnsicht => ({
  ...simAnsicht({
    extra: [
      { id: "groessen", titel: "Angesehene Größen", icon: "🪜", art: "anteil", max: KATEGORIEN.length,
        wert: d => KATEGORIEN.filter(k => z(d, `kat-${k.id}`) > 0).length },
      { id: "umgerechnet", titel: "Umrechnungen ausprobiert", icon: "🔁", art: "zahl", wert: d => z(d, "umgerechnet") },
    ],
  }),
  aufgaben: KATEGORIEN.map(k => ({ id: k.id, titel: k.name, icon: k.icon })),
  geschafft: (d, id) => z(d, `kat-${id}`) > 0,
});
