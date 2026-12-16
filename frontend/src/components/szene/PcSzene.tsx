"use client";
/**
 * PC-Werkstatt als Szene: die Realansicht eines Geräts (PC, 386er, Raspberry
 * Pi, Handy) aus der Sim, komplett zusammengebaut. Klickziele sind Bauteile
 * (ids aus lib/pcbau/geraete), genau wie im Erkennen-Quiz der Sim.
 */
import { useMemo } from "react";
import { GERAETE } from "@/lib/pcbau/geraete";
import { inSchicht, komplett } from "@/lib/pcbau/logik";
import { Realansicht } from "@/components/pcbau/Ansichten";
import type { SkizzenZiele } from "@/components/bausteine/geometrie/Skizze";

export const PC_GERAETE = GERAETE.map(g => ({ id: g.id, name: g.name, schichten: g.schichten?.map(s => s.name) }));

/** Abfragbare Teile eines Geräts (für das Formular) */
export function pcTeile(geraet: string, schicht?: number): { id: string; name: string }[] {
  const g = GERAETE.find(x => x.id === geraet);
  if (!g) return [];
  const s = g.schichten ? (schicht ?? 1) : undefined;
  return g.teile.filter(t => !t.nichtAbfragen && inSchicht(t, s)).map(t => ({ id: t.id, name: t.name }));
}

export function PcSzene({ geraet, schicht, namen = false, ziele }: { geraet: string; schicht?: number; namen?: boolean; ziele?: SkizzenZiele }) {
  const g = GERAETE.find(x => x.id === geraet) ?? GERAETE[0];
  const bau = useMemo(() => komplett(g), [g]);
  const klick = ziele?.onKlick;
  return (
    <div data-pc={g.id}>
      <Realansicht g={g} bau={bau} an namen={namen} schicht={g.schichten ? (schicht ?? 1) : undefined}
        zustaende={ziele?.zustand}
        onTeil={klick ? (id) => { if (ziele?.zustand[id]) klick(id); } : undefined} />
    </div>
  );
}
