"use client";
/** Blatt »Finde es!« beim Skelett: erst die Region wählen, dann Knochen antippen. */
import { useState } from "react";
import { GRUPPEN, spielbar } from "@/lib/anatomie/skelett/ansichten";
import { useEinstellungen } from "../Einstellungen";
import { Finden } from "../Finden";
import { Laden } from "./Laden";
import { useAnsichten } from "./useAnsichten";

export default function SkelettFinden() {
  const { klasse } = useEinstellungen();
  const [gewaehlt, setGruppe] = useState(GRUPPEN[0]);
  const wahl = GRUPPEN.filter(g => spielbar(g, klasse));
  const gruppe = wahl.includes(gewaehlt) ? gewaehlt : GRUPPEN[0];
  const { schichten, fehler, nochmal } = useAnsichten(gruppe.ansichten);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Körperregion" className="flex flex-wrap items-center gap-2">
        {wahl.map(g => (
          <button key={g.id} type="button" onClick={() => setGruppe(g)} aria-pressed={g === gruppe}
            className={`chip min-h-10 ${g === gruppe ? "chip-on" : ""}`}>
            {g.name}
          </button>
        ))}
        {wahl.length < GRUPPEN.length && <span className="text-xs text-muted">Für höhere Klassen kommen Regionen dazu.</span>}
      </div>
      {schichten ? <Finden key={gruppe.id} schichten={schichten} bereich={gruppe.name} passend /> : <Laden fehler={fehler} nochmal={nochmal} />}
    </div>
  );
}
