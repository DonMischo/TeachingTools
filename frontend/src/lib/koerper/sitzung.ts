/** »Körper« in Dashboard und Auswertung: Risse, Aufgabenblätter, Renovieren, Füllen, Wer fasst mehr? */
import { blattAufgaben, matheAnsicht } from "@/lib/mathe-stand";
import { ANWENDUNG_ARTEN, UEBUNG_ARTEN } from "@/lib/koerper-aufgaben";

export const koerperAnsicht = () => matheAnsicht({
  aufgaben: [
    { id: "risse-zeichnen", titel: "Ansichten zeichnen", icon: "✏️" },
    { id: "risse-bauen", titel: "Nach Plan bauen", icon: "🏗️" },
    ...blattAufgaben("uebungen", "Übung", UEBUNG_ARTEN),
    ...blattAufgaben("anwendungen", "Anwendung", ANWENDUNG_ARTEN),
    { id: "renovieren", titel: "Renovieren: Fläche rechnen", icon: "🖌️" },
    { id: "fuellen", titel: "Füllen: Volumen rechnen", icon: "💧" },
  ],
  spiele: [
    { id: "fass", titel: "Wer fasst mehr?", icon: "🚰", einheit: "P." },
    { id: "renovieren", titel: "Renovieren", icon: "🖌️", einheit: "P." },
    { id: "fuellen", titel: "Füllen", icon: "💧", einheit: "P." },
  ],
  rang: "fass",
});
