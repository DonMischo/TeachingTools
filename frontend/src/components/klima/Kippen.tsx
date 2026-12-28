"use client";
/** Blatt »Kippen«: Schneeball-Schleife, Kreisläufe mit Vorzeichen, Kippelemente. Die Rechnung steht in lib/klima. */
import { useState } from "react";
import type { BlattProps } from "@/lib/klima/sitzung";
import { Elemente } from "./kippen/Elemente";
import { Kreise } from "./kippen/Kreise";
import { Schneeball } from "./kippen/Schneeball";

const TEILE = [
  { id: "schneeball", name: "⛄ Schneeball", Teil: Schneeball },
  { id: "kreise", name: "🔁 Kreisläufe", Teil: Kreise },
  { id: "elemente", name: "🗺️ Kippelemente", Teil: Elemente },
] as const;

export default function Kippen(props: BlattProps) {
  const [wahl, setWahl] = useState<(typeof TEILE)[number]["id"]>("schneeball");
  const { Teil } = TEILE.find(t => t.id === wahl)!;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div role="group" aria-label="Teil wählen" data-lexi="teil-wahl" className="flex flex-wrap gap-1.5">
        {TEILE.map(t => (
          <button key={t.id} type="button" aria-pressed={t.id === wahl} onClick={() => setWahl(t.id)} className={`chip ${t.id === wahl ? "chip-on" : ""}`}>{t.name}</button>
        ))}
      </div>
      <Teil {...props} />
    </div>
  );
}
