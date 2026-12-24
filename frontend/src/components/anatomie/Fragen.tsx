"use client";
/** Fragen zum Antippen am Ende eines Blattes. Jede falsche Antwort sagt, was nicht stimmt. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import type { Frage } from "@/lib/anatomie/typen";

export function Fragen({ id, thema, fragen }: {
  /** Aufgabe in lib/anatomie/sitzung.ts */
  id: string;
  /** steht in der Meldung hinter »Fragen«: »zum Gasaustausch« */
  thema: string;
  fragen: Frage[];
}) {
  const melden = useSimMelden();
  const [wahl, setWahl] = useState<(number | null)[]>(() => fragen.map(() => null));
  const tippe = (f: number, a: number) => {
    const neu = wahl.map((w, i) => (i === f ? a : w));
    setWahl(neu);
    if (neu.some(w => w === null)) return;
    const ok = neu.every((w, i) => w === fragen[i].richtig);
    melden.geloest(id, ok, ok ? `Fragen ${thema} richtig beantwortet` : `Fragen ${thema} noch nicht alle richtig`);
  };
  return (
    <section aria-label="Aufgaben" className="card p-4 flex flex-col gap-4">
      <h3 className="font-black">Verstanden? Tippe an.</h3>
      {fragen.map((f, i) => (
        <fieldset key={f.frage} className="flex flex-col gap-2">
          <legend className="text-sm font-bold mb-2">{i + 1}. {f.frage}</legend>
          <div className="flex flex-wrap gap-2">
            {f.antworten.map((a, n) => (
              <button key={a} type="button" aria-pressed={wahl[i] === n} onClick={() => tippe(i, n)}
                className={`chip min-h-10 text-left ${wahl[i] === n ? "chip-on" : ""}`}>{a}</button>
            ))}
          </div>
          {wahl[i] !== null && (
            <p role="status" className={`text-sm ${wahl[i] === f.richtig ? "text-ok" : "text-warn"}`}>
              {wahl[i] === f.richtig ? `Richtig. ${f.grund}` : `Noch nicht. ${f.falsch[wahl[i]]}`}
            </p>
          )}
        </fieldset>
      ))}
    </section>
  );
}
