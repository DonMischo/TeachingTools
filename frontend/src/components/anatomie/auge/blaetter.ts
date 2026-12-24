/** Reiter »Auge« der Sim »Anatomie«: der Aufbau fünf Versuche und das Spiel »Finde es!«. */
import type { BlattEintrag } from "../Blaetter";
import Aufbau from "./Aufbau";
import BlinderFleck from "./BlinderFleck";
import Brille from "./Brille";
import Farbsehen from "./Farbsehen";
import AugeFinden from "./Finden";
import HellDunkel from "./HellDunkel";
import NahUndFern from "./NahUndFern";

export const AUGE: BlattEintrag[] = [
  { id: "aufbau", titel: "🧩 Aufbau", Blatt: Aufbau },
  { id: "nah", titel: "🔭 Nah und fern", Blatt: NahUndFern },
  { id: "brille", titel: "👓 Brille", Blatt: Brille },
  { id: "licht", titel: "💡 Hell und dunkel", Blatt: HellDunkel },
  { id: "fleck", titel: "⚫ Blinder Fleck", Blatt: BlinderFleck },
  { id: "farben", titel: "🎨 Farben sehen", Blatt: Farbsehen },
  { id: "finden", titel: "🎯 Finde es!", Blatt: AugeFinden },
];
