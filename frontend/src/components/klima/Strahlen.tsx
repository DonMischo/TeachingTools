"use client";
/** Blatt »Strahlen und Luft«: Lichtteilchen durch die Luftsäule schicken, ausprobieren oder erst vermuten. */
import { useState } from "react";
import type { BlattProps } from "@/lib/klima/sitzung";
import { Ausprobieren } from "./strahlen/Ausprobieren";
import { Vermuten } from "./strahlen/Vermuten";

const MODI = [{ id: "probe", name: "Ausprobieren" }, { id: "vermuten", name: "Vermuten" }] as const;

export default function Strahlen({ fortschritt, aendere }: BlattProps) {
  const [modus, setModus] = useState<(typeof MODI)[number]["id"]>("probe");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Art">
        {MODI.map(m => (
          <button key={m.id} type="button" aria-pressed={modus === m.id} onClick={() => setModus(m.id)} className={modus === m.id ? "chip chip-on" : "chip"}>
            {m.name}
          </button>
        ))}
      </div>
      {modus === "probe" ? <Ausprobieren /> : <Vermuten fortschritt={fortschritt} aendere={aendere} />}
    </div>
  );
}
