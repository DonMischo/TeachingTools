/** »Musik-Kompendium« in Dashboard und Auswertung: was geöffnet, gehört und ausprobiert wurde (nichts davon ist richtig oder falsch). */
import { simAnsicht } from "@/lib/simStand";
import { objekt } from "@/lib/sitzung/typen";

export const ZAEHLER = { eintrag: "Einträge gelesen", ton: "Aufnahmen gehört", labor: "Klänge ausprobiert" } as const;
export const musikAnsicht = () => simAnsicht({
  extra: ([["eintrag", "📖"], ["ton", "🔊"], ["labor", "🎚️"]] as const).map(([id, icon]) => ({
    id, titel: ZAEHLER[id], icon, art: "zahl" as const, wert: d => (objekt(d, "zaehler")[id] as number | undefined) ?? 0,
  })),
});
