"use client";
/** Blatt »Klimadiagramme«: lesen, vergleichen, zeichnen, eigene Werte. */
import { useState } from "react";
import type { BlattProps } from "@/lib/klima/sitzung";
import { Eigene, LEER } from "./diagramme/Eigene";
import { Lesen } from "./diagramme/Lesen";
import { Vergleichen } from "./diagramme/Vergleichen";
import { Zeichnen } from "./diagramme/Zeichnen";

const TEILE = [["lesen", "🔍 Lesen"], ["vergleichen", "⚖️ Vergleichen"], ["zeichnen", "✏️ Zeichnen"], ["eigene", "🏫 Unser Klima"]] as const;

export default function Diagramme(props: BlattProps) {
  const [teil, setTeil] = useState<(typeof TEILE)[number][0]>("lesen");
  // Die eigenen Werte bleiben nur, solange das Blatt offen ist.
  const [eingaben, setEingaben] = useState(LEER);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Teil wählen" className="flex flex-wrap gap-1.5" data-lexi="teil-wahl">
        {TEILE.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={teil === id} onClick={() => setTeil(id)} className={`chip ${teil === id ? "chip-on" : ""}`}>{name}</button>
        ))}
      </div>
      {teil === "lesen" ? <Lesen {...props} /> : teil === "vergleichen" ? <Vergleichen />
        : teil === "zeichnen" ? <Zeichnen {...props} /> : <Eigene eingaben={eingaben} setze={setEingaben} />}
    </div>
  );
}
