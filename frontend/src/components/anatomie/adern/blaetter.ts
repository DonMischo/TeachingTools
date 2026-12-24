/** Reiter »Adern und Nerven« der Sim »Anatomie« und das Spiel dazu. */
import type { BlattEintrag } from "../Blaetter";
import Adern from "./Adern";
import Finden from "./Finden";
import Nerven from "./Nerven";

export const ADERN_BLAETTER: BlattEintrag[] = [
  { id: "adern", titel: "🩸 Blutgefäße", Blatt: Adern },
  { id: "nerven", titel: "⚡ Nerven", Blatt: Nerven },
  { id: "finden", titel: "🎯 Finde es!", Blatt: Finden },
];
