"use client";
import { STATIONEN, station } from "@/lib/klima/stationen";

const TEILE: [string, string[]][] = [
  ["Europa", ["erfurt", "dublin", "bergen", "athen", "moskau"]],
  ["Asien", ["jakutsk", "ulanbator", "shanghai", "tokio", "mumbai"]],
  ["Afrika", ["assuan", "bamako", "kapstadt"]],
  ["Amerika", ["utqiagvik", "nuuk", "lima", "quito", "manaus", "buenosaires", "ushuaia"]],
  ["Australien und Antarktis", ["alice", "perth", "wostok"]],
];

export function StationWahl({ titel, wert, waehle, fertig = [] }: { titel: string; wert: string; waehle: (id: string) => void; fertig?: string[] }) {
  return (
    <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-bold" data-lexi="station-wahl">
      {titel}
      <select className="input w-auto max-w-full" value={wert} onChange={e => waehle(e.target.value)}>
        {TEILE.map(([name, ids]) => (
          <optgroup key={name} label={name}>
            {ids.filter(id => STATIONEN.some(s => s.id === id)).map(id => <option key={id} value={id}>{station(id).name}, {station(id).land}{fertig.includes(id) ? " ✓" : ""}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
