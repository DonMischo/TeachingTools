/** »anatomie« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente). */
import { simAnsicht } from "@/lib/simStand";

export const anatomieAnsicht = () => simAnsicht({
  aufgaben: [
    { id: "brille", titel: "Passende Brille", icon: "👓" },
    { id: "schaerfe", titel: "Scharf stellen", icon: "🔭" },
    { id: "brennweite", titel: "Brennweite messen", icon: "🔍" },
    { id: "strahlen", titel: "Bild bauen", icon: "📐" },
    { id: "scharf", titel: "Schirm scharf stellen", icon: "🕯️" },
    { id: "kamera-auge", titel: "Kamera und Auge", icon: "📷" },
    { id: "hoerweg", titel: "Weg des Schalls", icon: "👂" },
    { id: "richtung", titel: "Richtung hören", icon: "🧭" },
    { id: "finden", titel: "Finde es!", icon: "🎯" },
  ],
});
