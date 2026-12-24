/** Reiter »Adern und Nerven« der Sim »Anatomie«: Schichten, Gehirn und Nervenzelle bei der Arbeit und die Spiele dazu. */
import type { BlattEintrag } from "../Blaetter";
import Adern from "./Adern";
import Finden from "./Finden";
import Gehirn from "./Gehirn";
import Nerven from "./Nerven";
import Nervenzelle from "./Nervenzelle";
import Reaktion from "./Reaktion";
import Reise from "./Reise";

export const ADERN_BLAETTER: BlattEintrag[] = [
  { id: "adern", titel: "🩸 Blutgefäße", Blatt: Adern },
  { id: "nerven", titel: "⚡ Nerven", Blatt: Nerven },
  { id: "gehirn", titel: "🧠 Gehirn", Blatt: Gehirn },
  { id: "nervenzelle", titel: "🔌 Nervenzelle", Blatt: Nervenzelle },
  { id: "reise", titel: "🔴 Reise eines Blutkörperchens", Blatt: Reise },
  { id: "reaktion", titel: "⏱️ Reaktionsrennen", Blatt: Reaktion },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
