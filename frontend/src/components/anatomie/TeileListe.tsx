"use client";
/** Suchfeld und alle Teile einer Ansicht, nach Körperregion bzw. Organsystem gruppiert. */
import { useState } from "react";
import { REGION_NAME, suche, SYSTEM_NAME } from "@/lib/anatomie/teile";
import type { Teil } from "@/lib/anatomie/typen";
import { useEinstellungen } from "./Einstellungen";

export function TeileListe({ teile, gewaehlt, onWahl, nachRegion }: {
  teile: Teil[]; gewaehlt: string | null; onWahl: (id: string) => void;
  /** Immer nach Körperregion gruppieren, auch wenn mehrere Organsysteme dabei sind. */
  nachRegion?: boolean;
}) {
  const { namen } = useEinstellungen();
  const [text, setText] = useState("");
  const treffer = suche(teile, text);

  // Beim Suchen zählt die Reihenfolge der Treffer, sonst die Gruppen.
  const nachSystem = !nachRegion && new Set(teile.map(t => t.system)).size > 1;
  const gruppen = new Map<string, Teil[]>();
  for (const t of treffer) {
    const g = text.trim() ? "Treffer" : nachSystem ? SYSTEM_NAME[t.system] : REGION_NAME[t.region];
    gruppen.set(g, [...(gruppen.get(g) ?? []), t]);
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="label">Teil suchen</span>
        <input type="search" className="input" value={text} onChange={e => setText(e.target.value)} />
      </label>
      <div className="max-h-[50vh] overflow-y-auto flex flex-col gap-2">
        {[...gruppen].map(([gruppe, liste]) => (
          <section key={gruppe}>
            <h3 className="text-xs font-black uppercase text-muted px-2 py-1">{gruppe}</h3>
            <ul>
              {liste.map(t => {
                const an = t.id === gewaehlt;
                const [erst, dann] = namen === "fach" ? [t.la, t.de] : [t.alltag ?? t.de, t.la];
                return (
                  <li key={t.id}>
                    <button type="button" onClick={() => onWahl(t.id)} aria-current={an ? "true" : undefined}
                      className={`w-full text-left rounded-lg px-2 py-1 ${an ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}>
                      <span className="block text-sm font-bold">{erst}</span>
                      <span className={`block text-xs ${an ? "" : "text-muted"}`}>{dann}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {!treffer.length && <p className="text-sm text-muted px-2">Nichts gefunden.</p>}
      </div>
    </div>
  );
}
