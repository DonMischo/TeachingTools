"use client";
/** Suche und Region, gleich für Instrumente und Richtungen. */
import { REGIONEN, type Region } from "@/lib/musik/typen";

export function Suchfeld({ wert, setzen, platzhalter }: { wert: string; setzen: (s: string) => void; platzhalter: string }) {
  return <input type="search" className="input min-h-11 text-base" value={wert} onChange={e => setzen(e.target.value)} placeholder={platzhalter} aria-label={platzhalter} />;
}

export function RegionWahl({ wahl, setzen }: { wahl: Region | null; setzen: (r: Region | null) => void }) {
  return (
    <div role="group" aria-label="Region" className="flex flex-wrap gap-1.5">
      <button type="button" aria-pressed={!wahl} onClick={() => setzen(null)} className={`chip min-h-8 ${wahl ? "" : "chip-on"}`}>Ganze Welt</button>
      {(Object.keys(REGIONEN) as Region[]).map(r => (
        <button key={r} type="button" aria-pressed={wahl === r} onClick={() => setzen(wahl === r ? null : r)} className={`chip min-h-8 ${wahl === r ? "chip-on" : ""}`}>{REGIONEN[r]}</button>
      ))}
    </div>
  );
}
