/** »KI-Werkstatt« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts und lib/simStand.ts). */
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { AUFTRAEGE } from "@/lib/ki/netzauftraege";

const zaehler = (k: string) => (d: Daten) => (objekt(d, "zaehler")[k] as number | undefined) ?? null;

export const kiAnsicht = () => simAnsicht({
  aufgaben: [
    { id: "zerlegen", titel: "Satz zerlegt (ab 70 % richtig)", icon: "✂️" },
    { id: "raten", titel: "Nächstes Wort geraten", icon: "🎯" },
    { id: "neuron", titel: "Neuron trainiert", icon: "🧠" },
    { id: "neuron2", titel: "Zwei Neuronen austrainiert", icon: "🧠" },
    ...AUFTRAEGE.map(a => ({ id: a.id, titel: `Dein Netz: ${a.titel}`, icon: a.icon })),
    { id: "echt", titel: "Echt oder KI erkannt", icon: "🕵️" },
  ],
  extra: [
    { id: "texte", titel: "Texte geschrieben", icon: "🔤", art: "zahl", wert: zaehler("texte") },
    { id: "erkannt", titel: "Zeichnungen erkennen lassen", icon: "✏️", art: "zahl", wert: zaehler("erkannt") },
  ],
});
