/** Reiter »Skelett« der Sim »Anatomie«: alle Knochen zum Antippen und das Spiel dazu. */
import type { BlattEintrag } from "../Blaetter";
import Aufbau from "./Aufbau";
import Finden from "./Finden";

export const SKELETT: BlattEintrag[] = [
  { id: "aufbau", titel: "🦴 Knochen", Blatt: Aufbau },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
