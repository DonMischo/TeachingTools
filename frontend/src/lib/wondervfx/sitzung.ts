/** »wondervfx« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { objekt, type Daten, type Spalte } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";

const zahl = (d: Daten, k: string) => (objekt(d, "zaehler")[k] as number | undefined) ?? 0;
const spalte = (id: string, titel: string, icon: string): Spalte => ({ id, titel, icon, art: "zahl", wert: d => zahl(d, id) });

/** Erkunden ohne Richtig/Falsch: nur Zähler und Verlauf, keine Punkte. */
export const wondervfxAnsicht = () => simAnsicht({
  extra: [
    spalte("dinge", "Dinge gebaut", "🧩"),
    spalte("kraefte", "Kräfte vergeben", "⚡"),
    spalte("linsen", "Linsen gesetzt", "🔭"),
    spalte("zauber", "Zauber geladen oder gewürfelt", "🎲"),
    spalte("speichern", "Zauber gespeichert", "📸"),
  ],
});
