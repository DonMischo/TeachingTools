/** Reiter »Ohr« der Sim »Anatomie«: der Aufbau, vier Blätter dazu, wie Hören funktioniert, und das Spiel. */
import type { BlattEintrag } from "../Blaetter";
import Aufbau from "./Aufbau";
import Finden from "./Finden";
import Hoerreise from "./Hoerreise";
import Laerm from "./Laerm";
import Richtung from "./Richtung";
import Stimme from "./Stimme";

export const OHR: BlattEintrag[] = [
  { id: "aufbau", titel: "🧩 Aufbau", Blatt: Aufbau },
  { id: "reise", titel: "🎢 Weg des Schalls", Blatt: Hoerreise },
  { id: "stimme", titel: "🎤 Deine Stimme", Blatt: Stimme },
  { id: "laerm", titel: "🔊 Lärm", Blatt: Laerm },
  { id: "richtung", titel: "🧭 Richtung", Blatt: Richtung },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
