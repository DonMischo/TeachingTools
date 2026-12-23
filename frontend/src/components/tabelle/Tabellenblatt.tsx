"use client";
/** Blatt »Tabellenblatt«: freie Vorlagen zum Ausprobieren. */
import { useMemo } from "react";
import { Chips } from "@/components/bausteine/ui";
import type { Blatt } from "@/lib/tabelle/rechnen";
import { beschriftungen, VORLAGEN, type Vorlage } from "@/lib/tabelle/vorlagen";
import Rechenblatt from "./Rechenblatt";
import { unterschiede, useBlatt, useMeldungen } from "./useBlatt";

function Bogen({ vorlage, blatt, setze }: { vorlage: Vorlage; blatt: Blatt; setze: (b: Blatt) => void }) {
  const b = useBlatt(blatt, setze);
  const gesperrt = useMemo(() => beschriftungen(vorlage.start), [vorlage]);
  const meldungen = useMeldungen();
  const geaendert = unterschiede(blatt, vorlage.start);
  return (
    <>
      <Rechenblatt b={b} blatt={blatt} spalten={vorlage.spalten} zeilen={vorlage.zeilen} format={vorlage.format}
        gesperrt={gesperrt} startwahl={vorlage.wahl} {...meldungen} />
      <button type="button" className="btn-secondary self-start text-sm" disabled={!geaendert.length}
        onClick={() => b.aendere(vorlage.start, geaendert)}>↺ Vorlage neu laden</button>
    </>
  );
}

export default function Tabellenblatt({ vorlage, blaetter, waehle, setze }: {
  vorlage: string; blaetter: Record<string, Blatt>; waehle: (id: string) => void; setze: (id: string, b: Blatt) => void;
}) {
  const v = VORLAGEN.find(x => x.id === vorlage) ?? VORLAGEN[0];
  return (
    <div className="flex flex-col gap-3">
      <Chips wahl={v.id} setze={waehle} optionen={VORLAGEN.map(x => ({ id: x.id, label: `${x.icon} ${x.titel}` }))} />
      <p className="text-sm text-muted">{v.hinweis}</p>
      <Bogen key={v.id} vorlage={v} blatt={blaetter[v.id] ?? v.start} setze={b => setze(v.id, b)} />
    </div>
  );
}
