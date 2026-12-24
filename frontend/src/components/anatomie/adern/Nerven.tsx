"use client";
/** Blatt »Nerven«: Gehirn, Rückenmark und die großen Nerven von Kopf, Rumpf, Arm und Bein. */
import { NERVEN_SAMMLUNG } from "@/lib/anatomie/adern/ansichten";
import { BILDQUELLE, SchichtenBlatt } from "../SchichtenBlatt";

export default function Nerven() {
  return (
    <SchichtenBlatt sammlung={NERVEN_SAMMLUNG} abnehmen="Schichten abnehmen" was="jeden Nerv" mehrzahl="Nerven" nachRegion
      laden="Die Nerven werden geladen …" ueberblick={a => a.id.startsWith("nerven-koerper")}
      bildtext={(
        <>
          Gelb sind Nerven. Sie sind dicker gezeichnet als in Wirklichkeit, damit man sie sieht.<br />{BILDQUELLE}
          {" "}Das Modell enthält nur Gehirn und Augennerven. Rückenmark und alle anderen Nerven sind vereinfacht nachgebaut.
        </>
      )}
      liste="Gehirn und Rückenmark sind das zentrale Nervensystem, alle Nerven zusammen das periphere. Feine Hautnerven fehlen hier." />
  );
}
