/** Reiter »Linse und Bild« der Sim »Anatomie«: optische Bank, Bildkonstruktion, Kamera und Auge. */
import type { BlattEintrag } from "../Blaetter";
import BildBauen from "./BildBauen";
import KameraAuge from "./KameraAuge";
import Schaerfe from "./Schaerfe";
import ZweiLinsen from "./ZweiLinsen";

export const LINSE: BlattEintrag[] = [
  { id: "linsen", titel: "🔍 Zwei Linsen", Blatt: ZweiLinsen },
  { id: "bauen", titel: "📐 Bild bauen", Blatt: BildBauen },
  { id: "scharf", titel: "🕯️ Scharf oder unscharf", Blatt: Schaerfe },
  { id: "geraete", titel: "📷 Kamera und Auge", Blatt: KameraAuge },
];
