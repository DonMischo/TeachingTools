"use client";
/** Blatt »Mensch und CO₂«: natürlichen und zusätzlichen Treibhauseffekt trennen, dann die Badewanne bis 2200. */
import { useState } from "react";
import type { BlattProps } from "@/lib/klima/sitzung";
import { Anteil } from "./mensch/Anteil";
import { Wanne } from "./mensch/Wanne";

const TEILE = [
  { id: "anteil", name: "Natürlich oder menschengemacht?", Teil: Anteil },
  { id: "wanne", name: "Badewanne", Teil: Wanne },
];

export default function Mensch(props: BlattProps) {
  const [teil, setTeil] = useState("anteil");
  const { Teil } = TEILE.find(t => t.id === teil)!;
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Teil" className="flex flex-wrap gap-1.5">
        {TEILE.map(t => <button key={t.id} type="button" aria-pressed={teil === t.id} className={`chip ${teil === t.id ? "chip-on" : ""}`} onClick={() => setTeil(t.id)}>{t.name}</button>)}
      </div>
      <Teil {...props} />
    </div>
  );
}
