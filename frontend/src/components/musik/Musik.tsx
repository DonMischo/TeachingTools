"use client";
/** Musik-Kompendium: Instrumente, Richtungen, Epochen und ein Harmonie-Labor. Jeder Eintrag öffnet sich im selben Pop-up. */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { SimMelden, useStandMelden } from "@/hooks/useSimStand";
import { eintrag } from "@/lib/musik/daten";
import type { Labor } from "@/lib/musik/typen";
import { EintragFenster } from "./EintragFenster";
import Epochen from "./Epochen";
import Harmonie from "./Harmonie";
import Instrumente from "./Instrumente";
import Richtungen from "./Richtungen";
import { useStapel } from "./useStapel";
import { EintragOeffnen } from "./Verweis";

const REITER = [["instrumente", "Instrumente"], ["richtungen", "Richtungen"], ["epochen", "Epochen"], ["harmonie", "Harmonie"]] as const;
type Reiter = (typeof REITER)[number][0];
const gibtEs = (id: string) => !!eintrag(id);

export default function Musik({ action }: { action?: ReactNode }) {
  const [reiter, setReiter] = useState<Reiter>("instrumente");
  const [labor, setLabor] = useState<Labor>("zwei");
  const { stapel, oeffnen, zurueck, schliessen } = useStapel(gibtEs);
  const offen = eintrag(stapel.at(-1) ?? "");
  const { melden } = useStandMelden("musik", offen?.name ?? REITER.find(([id]) => id === reiter)![1]);
  useEffect(() => { if (offen) melden.erkundet(`Gelesen: ${offen.name}`, "eintrag"); }, [offen, melden]);
  const gehoert = useCallback((name: string) => melden.erkundet(`Gehört: ${name}`, "ton"), [melden]);
  const zumLabor = (l: Labor) => { setLabor(l); setReiter("harmonie"); schliessen(); };

  return (
    <div className="page">
      <SimKopf titel="🪕 Musik-Kompendium" action={action}>
        Instrumente und Musik aus der ganzen Welt, von der Knochenflöte bis heute. Unterstrichene Wörter öffnen den nächsten Eintrag.
      </SimKopf>
      <div className="flex w-full max-w-full self-start overflow-x-auto rounded-xl sm:w-auto border border-line bg-surface p-1">
        {REITER.map(([id, name]) => (
          <button key={id} type="button" onClick={() => setReiter(id)} aria-pressed={reiter === id}
            className={`min-h-11 flex-1 rounded-lg px-1 text-[13px] font-bold sm:px-4 sm:text-sm ${reiter === id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{name}</button>
        ))}
      </div>
      <SimMelden.Provider value={melden}>
        <EintragOeffnen.Provider value={oeffnen}>
          {reiter === "instrumente" && <Instrumente />}
          {reiter === "richtungen" && <Richtungen gehoert={gehoert} />}
          {reiter === "epochen" && <Epochen />}
          {reiter === "harmonie" && <Harmonie labor={labor} setLabor={setLabor} />}
          <EintragFenster stapel={stapel} zurueck={zurueck} schliessen={schliessen} gehoert={gehoert} zumLabor={zumLabor} />
        </EintragOeffnen.Provider>
      </SimMelden.Provider>
    </div>
  );
}
