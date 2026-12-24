/** Reiter »Organe« der Sim »Anatomie«: Organe abnehmen und das Spiel dazu. */
import type { BlattEintrag } from "../Blaetter";
import Aufbau from "./Aufbau";
import Finden from "./Finden";

export const ORGANE_BLAETTER: BlattEintrag[] = [
  { id: "aufbau", titel: "🫀 Organe", Blatt: Aufbau },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
