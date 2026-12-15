"use client";
/** Bilder der angeschalteten Hilfsmittel an der Spielfigur (lib/bestiarium/hilfsmittel.ts): Fackel in der Hand, Hut auf dem Kopf … */
import { SICHTBAR, type Stelle } from "@/lib/bestiarium/hilfsmittel";

const LAGE: Record<Stelle, string> = {
  kopf: "left-1/2 -top-3 -translate-x-1/2 text-base",
  hand: "-right-3 top-1/2 text-sm animate-pulse",
  ruecken: "-left-3 top-1/3 text-sm",
  fuss: "left-1/2 bottom-0 -translate-x-1/2 text-xs",
  guertel: "-left-2 top-2/3 text-xs",
};

export function Ausstattung({ ids }: { ids?: string[] }) {
  if (!ids?.length) return null;
  return (
    <>
      {ids.map(id => SICHTBAR[id] && (
        <span key={id} aria-hidden className={`pointer-events-none absolute leading-none drop-shadow ${LAGE[SICHTBAR[id].stelle]}`}>{SICHTBAR[id].zeichen}</span>
      ))}
    </>
  );
}
