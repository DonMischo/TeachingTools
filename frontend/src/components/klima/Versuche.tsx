"use client";
/** Blatt »Modellversuche«: sechs Analogieversuche, erst vermuten, dann zusehen und prüfen (Daten: lib/klima/versuche). */
import { useState } from "react";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";
import { VERSUCHE, type VersuchId } from "@/lib/klima/versuche";
import Ablauf from "./versuche/Ablauf";

export default function Versuche({ fortschritt, aendere }: BlattProps) {
  const [offen, setOffen] = useState<VersuchId>("dosen");
  const versuch = VERSUCHE.find(v => v.id === offen)!;
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Versuch wählen" data-lexi="versuch-wahl" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {VERSUCHE.map(v => (
          <button key={v.id} type="button" aria-pressed={v.id === offen} onClick={() => setOffen(v.id)}
            className={`card min-w-0 px-3 py-2 text-left text-sm font-bold ${v.id === offen ? "border-accent bg-accent/10" : "hover:bg-surface-hover"}`}>
            {v.titel}
            {fortschritt.versuche.includes(v.id) && <span className="block text-xs text-ok">✓ erledigt</span>}
          </button>
        ))}
      </div>
      <Ablauf key={versuch.id} versuch={versuch}
        geschafft={() => aendere(f => ({ ...f, versuche: dazu(f.versuche, versuch.id), geloest: dazu(f.geloest, `versuch:${versuch.id}`) }))} />
    </div>
  );
}
