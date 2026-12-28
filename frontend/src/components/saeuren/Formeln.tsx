"use client";
/** Blatt »Formeln«: Neutralisationen ausgleichen und die Namen der Säuren und ihrer Reste lernen. */
import { useState } from "react";
import type { BlattProps } from "@/lib/saeuren/sitzung";
import { Ausgleichen } from "./formeln/Ausgleichen";
import { Namen } from "./formeln/Namen";

export default function Formeln(props: BlattProps) {
  const [teil, setTeil] = useState<"ausgleichen" | "namen">("ausgleichen");
  const [fest, setFest] = useState<string[]>([]);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Teil wählen" className="flex flex-wrap gap-1.5">
        {([["ausgleichen", "⚖️ Ausgleichen"], ["namen", "🏷️ Namen"]] as const).map(([id, name]) => (
          <button key={id} type="button" aria-pressed={teil === id} onClick={() => setTeil(id)} className={`chip ${teil === id ? "chip-on" : ""}`}>{name}</button>
        ))}
      </div>
      {teil === "ausgleichen" ? <Ausgleichen {...props} /> : <Namen fest={fest} setFest={setFest} />}
    </div>
  );
}
