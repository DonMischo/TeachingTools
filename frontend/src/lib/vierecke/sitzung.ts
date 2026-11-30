/** »Vierecke« in Dashboard und Auswertung: Zaun/Fläche legen, Aufgabenblätter, Bauhof, Flächen-Duell. */
import { blattAufgaben, matheAnsicht } from "@/lib/mathe-stand";
import { ANWENDUNG_ARTEN, UEBUNG_ARTEN } from "@/lib/vierecke-aufgaben";

export const viereckeAnsicht = () => matheAnsicht({
  aufgaben: [
    { id: "umfang", titel: "Weide einzäunen", icon: "🚧" },
    { id: "flaeche", titel: "Fläche auslegen", icon: "🧱" },
    ...blattAufgaben("uebungen", "Übung", UEBUNG_ARTEN),
    ...blattAufgaben("anwendungen", "Anwendung", ANWENDUNG_ARTEN),
    { id: "bauhof-gehege", titel: "Bauhof: Gehege bauen", icon: "🏗️" },
    { id: "bauhof-wand", titel: "Bauhof: Wand streichen", icon: "🖌️" },
  ],
  spiele: [{ id: "duell", titel: "Flächen-Duell", icon: "⚔️", einheit: "P." }],
  rang: "duell",
});
