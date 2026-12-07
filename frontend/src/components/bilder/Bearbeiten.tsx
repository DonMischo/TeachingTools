"use client";
/** Blatt »Bearbeiten«: Zoom bis zum Pixel, IrfanView-Trainer, Echt oder bearbeitet? */
import { useGemerkt } from "@/hooks/useGemerkt";
import Zoom from "./Zoom";
import IrfanTrainer from "./IrfanTrainer";
import EchtOderBearbeitet from "./EchtOderBearbeitet";

type Teil = "zoom" | "irfan" | "echt";

export default function Bearbeiten() {
  const [teil, setTeil] = useGemerkt<Teil>("hp_bilder_bearbeiten", "zoom");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {([["zoom", "🔍 Zoom bis zum Pixel"], ["irfan", "🛠️ IrfanView-Trainer"], ["echt", "🕵️ Echt oder bearbeitet?"]] as const).map(([id, l]) => (
          <button key={id} onClick={() => setTeil(id)} className={`chip ${teil === id ? "chip-on" : ""}`}>{l}</button>
        ))}
      </div>
      {teil === "zoom" && <Zoom />}
      {teil === "irfan" && <IrfanTrainer />}
      {teil === "echt" && <EchtOderBearbeitet />}
    </div>
  );
}
