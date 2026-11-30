/** »Bildformate« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts). */
import { liste, objekt, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import type { MitLog } from "@/hooks/useSimStand";

export type BildFormat = "P1" | "P2" | "P3";
export const FORMAT_NAME: Record<BildFormat, string> = { P1: "PBM", P2: "PGM", P3: "PPM" };

/** Je Format: eigenes fertiges Bild (Größe) und wie viele Pixel per Klick gemalt wurden. */
export type BildStand = MitLog & {
  formate: Partial<Record<BildFormat, { fertig?: string; gemalt?: number }>>;
};
export const leererBildStand = (): BildStand => ({ formate: {}, log: [] });

const format = (d: Daten, f: string) => objekt(objekt(d, "formate"), f) as { fertig?: string; gemalt?: number };
const gemalt = (d: Daten) =>
  (Object.keys(FORMAT_NAME) as BildFormat[]).reduce((s, f) => s + (format(d, f).gemalt ?? 0), 0);

export function bildformateAnsicht(): SitzungAnsicht {
  const formate = Object.keys(FORMAT_NAME) as BildFormat[];
  return {
    spalten: [
      { id: "fertig", titel: "Eigene Bilder fertig", icon: "🖼️", art: "anteil", max: formate.length,
        wert: d => formate.filter(f => !!format(d, f).fertig).length },
      { id: "gemalt", titel: "Pixel ins Bild geklickt", icon: "🖌️", art: "zahl", wert: gemalt },
    ],
    aufgaben: formate.map(f => ({ id: f, titel: `${FORMAT_NAME[f]} (${f}) selbst geschrieben` })),
    geschafft: (d, id) => !!format(d, id).fertig,
    log: d => liste(d, "log") as LogEintrag[],
  };
}
