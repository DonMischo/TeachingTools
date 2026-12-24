"use client";
/** Blatt »Muskeln«: Muskeln Schicht für Schicht abnehmen, bis nur noch die Knochen übrig sind. */
import { NACHGEBAUT } from "@/lib/anatomie/muskeln";
import { MUSKEL_SAMMLUNG, MUSKELZAHL } from "@/lib/anatomie/muskeln/ansichten";
import { BILDQUELLE, SchichtenBlatt } from "../SchichtenBlatt";

export default function Aufbau() {
  return (
    <SchichtenBlatt sammlung={MUSKEL_SAMMLUNG} abnehmen="Muskeln abnehmen" was="jeden Muskel" mehrzahl="Muskeln" nachRegion
      laden="Die Muskeln werden geladen …" ueberblick={a => a.id.startsWith("koerper-")}
      bildtext={(
        <>
          Hell sind Sehnen, rot ist Muskelfleisch.<br />{BILDQUELLE}
          {" "}{NACHGEBAUT.size} Muskeln fehlen in dem Modell, vor allem im Gesicht und am Bauch. Sie sind vereinfacht nachgebaut; auf ihrer Karte steht es dabei.
        </>
      )}
      liste={(
        <>
          {MUSKELZAHL} Muskeln und Muskelgruppen, die meisten auf beiden Seiten. Der ganze Körper hat rund 650, wenn man jeden einzeln
          zählt; sehr kleine fehlen hier. Die Augenmuskeln findest du im Reiter »👁️ Auge«.
        </>
      )} />
  );
}
