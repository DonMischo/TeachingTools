"use client";
/** Blatt »Finde es!« für Adern und Nerven: erst den Bereich wählen, dann Teile antippen. */
import { ADERN_SAMMLUNG, NERVEN_SAMMLUNG } from "@/lib/anatomie/adern/ansichten";
import { useState } from "react";
import { Chips } from "../Chips";
import { useEinstellungen } from "../Einstellungen";
import { SchichtenFinden } from "../SchichtenFinden";

const WAHL = [
  { id: "adern", name: "Blutgefäße", sammlung: ADERN_SAMMLUNG },
  { id: "nerven", name: "Nerven", sammlung: NERVEN_SAMMLUNG },
];

export default function AdernFinden() {
  const { klasse } = useEinstellungen();
  const [gewaehlt, setWahl] = useState(WAHL[0]);
  // In Klasse 6 sind erst wenige Nerven beschriftet, das reicht nicht für ein Spiel.
  const offen = WAHL.filter(w => w.sammlung.gruppen.some(g => w.sammlung.spielbar(g, klasse)));
  const wahl = offen.includes(gewaehlt) ? gewaehlt : offen[0];
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Blutgefäße oder Nerven" className="flex flex-wrap items-center gap-2">
        <Chips werte={offen} wert={wahl} onWahl={setWahl} />
        {offen.length < WAHL.length && <span className="text-xs text-muted">Nerven kommen ab Klasse 8 dazu.</span>}
      </div>
      <SchichtenFinden key={wahl.id} sammlung={wahl.sammlung} titel={wahl.name} laden="Die Bilder werden geladen …" />
    </div>
  );
}
