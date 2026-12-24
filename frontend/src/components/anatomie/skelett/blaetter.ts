/** Reiter »Skelett« der Sim »Anatomie«: alle Knochen zum Antippen, Knochen von innen, Gelenke in Bewegung, Puzzle und Spiele. */
import type { BlattEintrag } from "../Blaetter";
import Aufbau from "./Aufbau";
import Finden from "./Finden";
import Gelenk from "./Gelenk";
import Gelenkarten from "./Gelenkarten";
import KnochenInnen from "./KnochenInnen";
import Puzzle from "./Puzzle";
import Roentgen from "./Roentgen";

export const SKELETT: BlattEintrag[] = [
  { id: "aufbau", titel: "🦴 Knochen", Blatt: Aufbau },
  { id: "innen", titel: "🔬 Knochen innen", Blatt: KnochenInnen },
  { id: "gelenk", titel: "🦵 Ellenbogen und Knie", Blatt: Gelenk },
  { id: "gelenkarten", titel: "⚙️ Gelenkarten", Blatt: Gelenkarten },
  { id: "puzzle", titel: "🧩 Skelett zusammensetzen", Blatt: Puzzle },
  { id: "roentgen", titel: "🩻 Röntgen-Detektiv", Blatt: Roentgen },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
