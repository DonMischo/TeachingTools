/** »Lineare Gleichungssysteme« in Dashboard und Auswertung: Verfahren, Üben je Stufe, Sachaufgaben, Tarif-Check. */
import { matheAnsicht } from "@/lib/mathe-stand";

export const lgsAnsicht = () => matheAnsicht({
  aufgaben: [
    { id: "verfahren-addition", titel: "Additionsverfahren durchgerechnet", icon: "➕" },
    { id: "verfahren-gleichsetzung", titel: "Gleichsetzungsverfahren durchgerechnet", icon: "🟰" },
    { id: "verfahren-einsetzung", titel: "Einsetzungsverfahren durchgerechnet", icon: "🧩" },
    { id: "rechnen-1", titel: "System lösen, Stufe 1", icon: "✍️" },
    { id: "rechnen-2", titel: "System lösen, Stufe 2", icon: "✍️" },
    { id: "rechnen-3", titel: "System lösen, Stufe 3", icon: "✍️" },
    { id: "sach", titel: "Sachaufgabe", icon: "🛒" },
    { id: "tarif-gleich", titel: "Tarif-Check: Gleichstand", icon: "📱" },
    { id: "tarif-wahl", titel: "Tarif-Check: günstiger Tarif", icon: "💶" },
  ],
  spiele: [{ id: "tarife", titel: "Tarif-Check", icon: "📱", einheit: "P." }],
  rang: "tarife",
});
