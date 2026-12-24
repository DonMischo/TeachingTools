/** Reiter »Skelett« der Sim »Anatomie«: alle Knochen zum Antippen, Gelenke in Bewegung und das Spiel dazu. */
import type { BlattEintrag } from "../Blaetter";
import Aufbau from "./Aufbau";
import Finden from "./Finden";
import Gelenk from "./Gelenk";
import Gelenkarten from "./Gelenkarten";

export const SKELETT: BlattEintrag[] = [
  { id: "aufbau", titel: "🦴 Knochen", Blatt: Aufbau },
  { id: "gelenk", titel: "🦵 Ellenbogen und Knie", Blatt: Gelenk },
  { id: "gelenkarten", titel: "⚙️ Gelenkarten", Blatt: Gelenkarten },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
