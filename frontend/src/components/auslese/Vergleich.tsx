/** Populationen nebeneinander, wahlweise auf der Rinde oder im Schaukasten. */
import { useMemo, useState } from "react";
import { hash } from "@/lib/bausteine/rng";
import type { Genom } from "@/lib/auslese/werte";
import { fundchance } from "@/lib/auslese/zucht";
import { gitterPlaetze, RindenBild } from "./RindenBild";
import { Schaukasten } from "./Schaukasten";
import type { Rinde } from "./useRinde";

const ANSICHTEN = [["rinde", "Auf der Rinde"], ["kasten", "Im Schaukasten"]] as const;

export function Vergleich({ rinde, seed, bilder }: {
  rinde: Rinde | null; seed: number; bilder: { titel: string; pop: Genom[] }[];
}) {
  const [ansicht, setAnsicht] = useState<"rinde" | "kasten">("rinde");
  const [markiert, setMarkiert] = useState(false);
  const plaetze = useMemo(() => gitterPlaetze(hash([seed, 77])), [seed]);
  const aufRinde = ansicht === "rinde";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-line p-1 bg-surface">
          {ANSICHTEN.map(([id, name]) => (
            <button key={id} type="button" onClick={() => setAnsicht(id)} aria-pressed={ansicht === id}
              className={`min-h-11 px-3 rounded-lg text-sm font-bold ${ansicht === id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
              {name}
            </button>
          ))}
        </div>
        {aufRinde && (
          <button type="button" onClick={() => setMarkiert(m => !m)} aria-pressed={markiert}
            className={`min-h-11 px-3 rounded-xl border text-sm font-bold ${markiert ? "border-accent bg-accent/15" : "border-line"}`}>
            Falter einkreisen
          </button>
        )}
      </div>
      {aufRinde && <p className="text-sm text-muted">Auf jeder Rinde sitzen zwölf Falter. Findest du sie alle?</p>}
      <div className={`grid gap-4 ${bilder.length === 3 ? "min-[900px]:grid-cols-3" : "min-[900px]:grid-cols-2"}`}>
        {bilder.map(({ titel, pop }) => (
          <figure key={titel} className="flex flex-col gap-2 min-w-0 w-full max-w-xl">
            <figcaption className="font-bold text-sm">{titel}</figcaption>
            {!aufRinde ? <Schaukasten pop={pop} />
              : rinde ? <RindenBild rinde={rinde} pop={pop} markiert={markiert} plaetze={plaetze} />
              : <p className="text-muted text-sm">Die Rinde wächst noch …</p>}
            <p className="text-sm tabular-nums">Fundchance je Blick: {Math.round(fundchance(pop) * 100)} %</p>
          </figure>
        ))}
      </div>
    </div>
  );
}

/** Vorhersage gegen Ergebnis. */
export function Urteil({ gesagt, richtig }: { gesagt: string; richtig: boolean }) {
  return (
    <>
      <p>Du hast gesagt: »{gesagt}«</p>
      {richtig ? <p className="font-bold text-ok">Das ist eingetroffen.</p>
        : <p className="font-bold text-warn">Es kam anders.</p>}
    </>
  );
}
