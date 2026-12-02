"use client";
/**
 * Auswahl des Bereichs (freie Kategorie): schon benutzte Bereiche aus
 * /api/tickets/bereiche oder ein neuer, selbst getippter. Leer = kein Bereich.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

const NEU = "__neuer_bereich__";

export function BereichWahl({ wert, onChange, id }: { wert: string; onChange: (b: string) => void; id?: string }) {
  const { data: bereiche = [] } = useQuery({ queryKey: ["tickets", "bereiche"], queryFn: api.tickets.bereiche, staleTime: 60_000 });
  const [tippen, setTippen] = useState(false);
  const liste = wert && !bereiche.includes(wert) && !tippen ? [wert, ...bereiche] : bereiche;

  if (tippen) {
    return (
      <div className="flex gap-1.5">
        <input id={id} className="input" autoFocus maxLength={80} placeholder="Neuer Bereich …" value={wert}
          onChange={e => onChange(e.target.value)} />
        <button type="button" className="btn-secondary text-sm" title="Aus der Liste wählen"
          onClick={() => { setTippen(false); if (!wert.trim()) onChange(""); }}>Liste</button>
      </div>
    );
  }
  return (
    <select id={id} className="input" value={wert} onChange={e => {
      if (e.target.value === NEU) { setTippen(true); onChange(""); } else onChange(e.target.value);
    }}>
      <option value="">— kein Bereich —</option>
      {liste.map(b => <option key={b} value={b}>{b}</option>)}
      <option value={NEU}>＋ neuer Bereich …</option>
    </select>
  );
}
