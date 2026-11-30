"use client";
/**
 * Auswahl des betroffenen Features (aus features.yml, über /api/tickets/features),
 * nach Bereich gruppiert. Leer = kein Feature.
 */
import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useFeatures() {
  const { data = [] } = useQuery({ queryKey: ["ticket-features"], queryFn: api.tickets.features, staleTime: 10 * 60_000 });
  const namen = useMemo(() => new Map(data.map(f => [f.id, f.name])), [data]);
  const gruppen = useMemo(() => {
    const m = new Map<string, typeof data>();
    for (const f of data) m.set(f.gruppe, [...(m.get(f.gruppe) ?? []), f]);
    return [...m.entries()];
  }, [data]);
  /** Anzeigename; unbekannte ids (z. B. aus einem Import) bleiben sichtbar */
  const name = useCallback((id: string) => (id ? namen.get(id) ?? id : ""), [namen]);
  return { gruppen, name };
}

export function FeatureWahl({ wert, onChange, id }: { wert: string; onChange: (id: string) => void; id?: string }) {
  const { gruppen, name } = useFeatures();
  const bekannt = !wert || gruppen.some(([, l]) => l.some(f => f.id === wert));
  return (
    <select id={id} className="input" value={wert} onChange={e => onChange(e.target.value)}>
      <option value="">— kein bestimmtes Feature —</option>
      {!bekannt && <option value={wert}>{name(wert)}</option>}
      {gruppen.map(([gruppe, liste]) => (
        <optgroup key={gruppe} label={gruppe}>
          {liste.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </optgroup>
      ))}
    </select>
  );
}
