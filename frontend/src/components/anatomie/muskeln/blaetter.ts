/** Reiter »Muskeln« der Sim »Anatomie«: Muskeln Schicht für Schicht abnehmen und das Spiel dazu. */
import type { BlattEintrag } from "../Blaetter";
import Aufbau from "./Aufbau";
import Finden from "./Finden";

export const MUSKELN_BLAETTER: BlattEintrag[] = [
  { id: "aufbau", titel: "💪 Muskeln", Blatt: Aufbau },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
