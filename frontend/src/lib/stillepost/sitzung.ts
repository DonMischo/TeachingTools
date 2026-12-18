/** »stillepost« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { objekt, type Daten } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

const zaehler = (id: string) => (d: Daten) => (objekt(d, "zaehler")[id] as number | undefined) ?? null;

/** Zähler, die die Sim meldet: `spiel` (Partie zu Ende), `labor` (Kanal ausprobiert), `blatt` (Blatt geöffnet). */
export const STILLEPOST_ZAEHLER = [
  { id: "spiel", titel: "Partien mitgespielt", icon: "📡" },
  { id: "labor", titel: "Kanäle ausprobiert", icon: "🧪" },
  { id: "blatt", titel: "Blätter angesehen", icon: "📑" },
];

export const stillepostAnsicht = () => simAnsicht({
  extra: STILLEPOST_ZAEHLER.map(z => ({ id: z.id, titel: z.titel, icon: z.icon, art: "zahl" as const, wert: zaehler(z.id) })),
});
