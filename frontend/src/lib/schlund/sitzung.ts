/** »schlund« in Dashboard und Auswertung: die größte Masse je Person. */
import { simAnsicht } from "@/lib/simStand";

export const schlundAnsicht = () => simAnsicht({ spiele: [{ id: "masse", titel: "Größte Masse", icon: "🕳️" }], rang: "masse" });
