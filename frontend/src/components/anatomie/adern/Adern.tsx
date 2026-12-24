"use client";
/** Blatt »Blutgefäße«: erst die Hautvenen abnehmen, dann die tiefen Venen, bis nur die Arterien übrig sind. */
import { ADERN_SAMMLUNG } from "@/lib/anatomie/adern/ansichten";
import { BILDQUELLE, SchichtenBlatt } from "../SchichtenBlatt";

export default function Adern() {
  return (
    <SchichtenBlatt sammlung={ADERN_SAMMLUNG} abnehmen="Adern abnehmen" was="jede Ader" mehrzahl="Adern" nachRegion
      laden="Die Blutgefäße werden geladen …" ueberblick={a => a.id.startsWith("adern-koerper")}
      bildtext={(
        <>
          Rot sind Gefäße mit sauerstoffreichem Blut, blau mit sauerstoffarmem. Echtes Blut ist immer rot, mit wenig Sauerstoff nur dunkler.<br />{BILDQUELLE}
          {" "}Am Hals, im Gesicht und am Unterschenkel fehlen in dem Modell einige Gefäße, von anderen fehlt ein Stück. Das ist vereinfacht ergänzt; ist ein Gefäß ganz nachgebaut, steht es auf seiner Karte.
        </>
      )}
      liste="Arterien führen vom Herzen weg, Venen zum Herzen hin. Kleine Äste gehören hier zum Namen der größeren Ader. Haargefäße sind so dünn, dass man sie nur im Mikroskop sieht." />
  );
}
