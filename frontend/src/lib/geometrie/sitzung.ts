/** »Geometrie« in Dashboard und Auswertung: Winkel, Winkel an Geraden, Symmetrie, Koordinaten, Aufgabenblätter, Winkel-Billard. */
import { blattAufgaben, matheAnsicht } from "@/lib/mathe-stand";
import { ANWENDUNG_ARTEN, UEBUNG_ARTEN } from "@/lib/geometrie-aufgaben";

export const geometrieAnsicht = () => matheAnsicht({
  aufgaben: [
    { id: "winkel-messen", titel: "Winkel messen", icon: "📐" },
    { id: "winkel-zeichnen", titel: "Winkel zeichnen", icon: "✏️" },
    { id: "saetze", titel: "Winkel an Geraden", icon: "🛤️" },
    { id: "symmetrie-achse", titel: "Achse spiegeln", icon: "🦋" },
    { id: "symmetrie-punkt", titel: "Punkt spiegeln", icon: "🔄" },
    { id: "symmetrie-finden", titel: "Achsen finden", icon: "🔎" },
    { id: "symmetrie-drehen", titel: "Drehen", icon: "🌀" },
    { id: "koordinaten", titel: "Spiegeln im Koordinatensystem", icon: "🪞" },
    ...blattAufgaben("uebungen", "Übung", UEBUNG_ARTEN),
    ...blattAufgaben("anwendungen", "Anwendung", ANWENDUNG_ARTEN),
  ],
  spiele: [{ id: "billard", titel: "Winkel-Billard", icon: "🎱", einheit: "P." }],
  rang: "billard",
});
