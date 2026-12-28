"use client";
/** Das Bedienfeld der beiden Dosierpumpen: Menge wählen, Säure oder Lauge zugeben. */
import { useState } from "react";
import type { Dosis } from "@/lib/saeuren/becken";

export const liter = (x: number) => `${x.toLocaleString("de-DE")} L`;

export function Dosierung({ mengen, onDosis, gesperrt = false }: { mengen: number[]; onDosis: (d: Dosis) => void; gesperrt?: boolean }) {
  const [menge, setMenge] = useState(mengen[0]);
  return (
    <section className="card p-4 flex flex-col gap-3" aria-label="Dosierung">
      <h3 className="font-bold">Dosierpumpen</h3>
      <div role="group" aria-label="Menge wählen" className="flex flex-wrap gap-1.5">
        {mengen.map(m => (
          <button key={m} type="button" aria-pressed={menge === m} onClick={() => setMenge(m)} className={`chip ${menge === m ? "chip-on" : ""}`}>{liter(m)}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {([["hcl", "Säure zugeben", "border-bad"], ["naoh", "Lauge zugeben", "border-info"]] as const).map(([stoff, name, rand]) => (
          <button key={stoff} type="button" disabled={gesperrt} onClick={() => onDosis({ stoff, liter: menge })}
            className={`btn-secondary py-3 font-bold border-b-4 ${rand}`}>
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}
