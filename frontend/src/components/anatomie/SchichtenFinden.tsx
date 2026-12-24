"use client";
/** »Finde es!« zu einer Sammlung: erst den Bereich wählen, dann Teile antippen. */
import { useCallback, useState } from "react";
import type { Ansicht, Sammlung } from "@/lib/anatomie/sammlung";
import { useEinstellungen } from "./Einstellungen";
import { Chips } from "./Chips";
import { Finden } from "./Finden";
import { Laden } from "./Laden";
import { useAnsichten } from "./useAnsichten";

export function SchichtenFinden({ sammlung: s, titel, laden }: { sammlung: Sammlung; titel: string; laden: string }) {
  const { klasse } = useEinstellungen();
  const [gewaehlt, setGruppe] = useState(s.gruppen[0]);
  const wahl = s.gruppen.filter(g => s.spielbar(g, klasse));
  const gruppe = wahl.includes(gewaehlt) ? gewaehlt : wahl[0] ?? s.gruppen[0];
  // Ohne die letzte Schicht, wenn dort nur Knochen sind.
  const lade = useCallback(async (a: Ansicht) => {
    const schichten = await s.lade(a.id);
    return s.knochenZuletzt ? schichten.slice(0, -1) : schichten;
  }, [s]);
  const { schichten, fehler, nochmal } = useAnsichten(gruppe.ansichten, lade);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Bereich" className="flex flex-wrap items-center gap-2">
        <Chips werte={wahl} wert={gruppe} onWahl={setGruppe} />
        {klasse < 10 && wahl.length < s.gruppen.length && <span className="text-xs text-muted">Für höhere Klassen kommen Bereiche dazu.</span>}
      </div>
      {schichten
        ? <Finden key={gruppe.id} schichten={schichten} bereich={`${titel}: ${gruppe.name}`} passend />
        : <Laden fehler={fehler} nochmal={nochmal} text={laden} />}
    </div>
  );
}
