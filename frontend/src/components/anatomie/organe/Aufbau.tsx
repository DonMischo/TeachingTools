"use client";
/** Blatt »Organe«: Organsystem wählen, Organe Schicht für Schicht abnehmen, antippen oder suchen. */
import { ORGAN_SAMMLUNG } from "@/lib/anatomie/organe/ansichten";
import { BILDQUELLE, SchichtenBlatt } from "../SchichtenBlatt";

export default function Aufbau() {
  return (
    <SchichtenBlatt sammlung={ORGAN_SAMMLUNG} abnehmen="Organe abnehmen" was="jedes Teil" mehrzahl="Organe"
      laden="Die Organe werden geladen …" ueberblick={() => false}
      bildtext={(
        <>
          Die Farben sind kräftiger als in Wirklichkeit, damit du die Teile unterscheiden kannst.<br />{BILDQUELLE}
          {" "}Lungenflügel, Schilddrüse, Ohrspeicheldrüse, Mandeln, Rückenmark und Lymphsystem fehlen in dem Modell. Sie sind vereinfacht nachgebaut; auf ihrer Karte steht es dabei.
        </>
      )}
      liste="Alle Organe nach Organsystem. Geschlechtsorgane sind in diesen Bildern nicht zu sehen." />
  );
}
