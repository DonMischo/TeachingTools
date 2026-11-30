/** »Trigonometrie« in Dashboard und Auswertung: Dreiecks-Aufgaben je Fall, Anwendungen, Welle treffen, Küstenwache. */
import { matheAnsicht } from "@/lib/mathe-stand";
import { AUFGABEN_ARTEN, SZENARIO_ARTEN } from "@/lib/trigonometrie";

export const trigonometrieAnsicht = () => matheAnsicht({
  aufgaben: [
    ...AUFGABEN_ARTEN.map(a => ({ id: `aufgabe-${a.id}`, titel: `Aufgabe: ${a.label}` })),
    ...SZENARIO_ARTEN.map(a => ({ id: `anwendung-${a.id}`, titel: `Anwendung: ${a.label}`, icon: a.icon })),
  ],
  spiele: [
    { id: "kuestenwache", titel: "Küstenwache", icon: "🚨", einheit: "P." },
    { id: "welle", titel: "Welle treffen", icon: "〰️", einheit: "P." },
  ],
  rang: "kuestenwache",
});
