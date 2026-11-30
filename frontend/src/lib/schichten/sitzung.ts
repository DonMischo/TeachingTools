/** »Schichtenmodell« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts und lib/simStand.ts). */
import { simAnsicht } from "@/lib/simStand";

export const schichtenAnsicht = () => simAnsicht({
  aufgaben: [
    { id: "ascii", titel: "Mission: ASCII", icon: "🔤" },
    { id: "bits", titel: "Mission: Bits", icon: "0️⃣" },
    { id: "dns", titel: "Mission: DNS-Jagd", icon: "📖" },
    { id: "packen", titel: "Mission: Packen", icon: "📦" },
    { id: "routing", titel: "Mission: Routing", icon: "🧭" },
    { id: "fehlersuche", titel: "Fehlersuche: Schicht gefunden", icon: "🔧" },
  ],
  spiele: [{ id: "mission", titel: "Mission (Punkte)", icon: "🎮" }],
  rang: "mission",
});
