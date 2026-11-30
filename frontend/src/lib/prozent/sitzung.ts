/** »Prozent- und Zinsrechnung« in Dashboard und Auswertung: Üben je Aufgabenart, Handy-Check-Fälle, Spiel-Bestwerte. */
import type { SitzungAnsicht } from "@/lib/sitzung/typen";
import { simAnsicht } from "@/lib/simStand";
import { AUFGABEN_ARTEN } from "@/lib/prozent";

export const prozentAnsicht = (): SitzungAnsicht => simAnsicht({
  aufgaben: [
    ...AUFGABEN_ARTEN.map(a => ({ id: a.id, titel: a.label })),
    { id: "handyfall", titel: "Handy-Check: günstigstes Angebot gefunden", icon: "📱" },
  ],
  spiele: [
    { id: "blitz", titel: "Prozent-Blitz", icon: "⚡" },
    { id: "saft", titel: "Saftbar (Sterne)", icon: "🧃" },
    { id: "handy", titel: "Handy-Check", icon: "📱" },
    { id: "kiosk", titel: "Mein Kiosk (Gewinn in €)", icon: "🏪" },
  ],
  rang: "blitz",
});
