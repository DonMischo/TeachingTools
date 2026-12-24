/** Reiter »Adern und Nerven« der Sim »Anatomie« und das Spiel dazu. */
import type { BlattEintrag } from "../Blaetter";
import Adern from "./Adern";
import Finden from "./Finden";
import Nerven from "./Nerven";
import Reaktion from "./Reaktion";
import Reise from "./Reise";

export const ADERN_BLAETTER: BlattEintrag[] = [
  { id: "adern", titel: "🩸 Blutgefäße", Blatt: Adern },
  { id: "nerven", titel: "⚡ Nerven", Blatt: Nerven },
  { id: "reise", titel: "🔴 Reise eines Blutkörperchens", Blatt: Reise },
  { id: "reaktion", titel: "⏱️ Reaktionsrennen", Blatt: Reaktion },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
