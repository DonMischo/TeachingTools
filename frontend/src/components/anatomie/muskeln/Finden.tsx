"use client";
/** Blatt »Finde es!« bei den Muskeln: erst die Region wählen, dann Muskeln antippen. */
import { useState } from "react";
import { GRUPPEN, ladeAnsicht, spielbar, type Ansicht } from "@/lib/anatomie/muskeln/ansichten";
import { useEinstellungen } from "../Einstellungen";
import { Chips } from "../Chips";
import { Finden } from "../Finden";
import { Laden } from "../Laden";
import { useAnsichten } from "../useAnsichten";

/** Ohne die letzte Schicht: Dort sind nur Knochen. */
const lade = async (a: Ansicht) => (await ladeAnsicht(a.id)).slice(0, -1);

export default function MuskelnFinden() {
  const { klasse } = useEinstellungen();
  const [gewaehlt, setGruppe] = useState(GRUPPEN[0]);
  const wahl = GRUPPEN.filter(g => spielbar(g, klasse));
  const gruppe = wahl.includes(gewaehlt) ? gewaehlt : GRUPPEN[0];
  const { schichten, fehler, nochmal } = useAnsichten(gruppe.ansichten, lade);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Körperregion" className="flex flex-wrap items-center gap-2">
        <Chips werte={wahl} wert={gruppe} onWahl={setGruppe} />
        {klasse < 10 && <span className="text-xs text-muted">Für höhere Klassen kommen Regionen dazu.</span>}
      </div>
      {schichten
        ? <Finden key={gruppe.id} schichten={schichten} bereich={`Muskeln: ${gruppe.name}`} passend />
        : <Laden fehler={fehler} nochmal={nochmal} text="Die Muskeln werden geladen …" />}
    </div>
  );
}
