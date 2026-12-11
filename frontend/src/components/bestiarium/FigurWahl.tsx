"use client";
/** Auswahl der Spielfigur in der Kachelansicht: acht Aussehen (Bögen aus scripts/bestiarium/figuren_bauen.py), jedes mit allen acht Blickrichtungen. */
import { useEffect, useState } from "react";
import type { Sprache } from "@/lib/bestiarium/daten";

export interface FigurInfo { id: string; name: { de: string; en: string } }
const URL_BASIS = "/bestiarium/figuren";
export const STANDARD_FIGUR = "wanderer";

/** Reihen im Bogen: runter, runter-rechts, rechts, hoch-rechts, hoch, hoch-links, links, runter-links */
export const REIHEN = ["runter", "runter-rechts", "rechts", "hoch-rechts", "hoch", "hoch-links", "links", "runter-links"] as const;
export type Blickrichtung = (typeof REIHEN)[number];

export const figurBogen = (id: string) => `${URL_BASIS}/${id}.png`;

export function FigurWahl({ figur, sprache, onWahl }: { figur: string; sprache: Sprache; onWahl(id: string): void }) {
  const de = sprache === "de";
  const [offen, setOffen] = useState(false);
  const [liste, setListe] = useState<FigurInfo[]>([]);
  useEffect(() => { fetch(`${URL_BASIS}/manifest.json`).then(r => r.json()).then(m => setListe(m.figuren)).catch(() => setListe([])); }, []);
  const vorschau = (id: string, z: number) => (
    <span aria-hidden className="inline-block" style={{ width: 16 * z, height: 32 * z, backgroundImage: `url(${figurBogen(id)})`, backgroundSize: `${64 * z}px ${256 * z}px`, backgroundPosition: "0 0", imageRendering: "pixelated" }} />
  );
  return (
    <div className="relative">
      <button type="button" className="btn-secondary" aria-expanded={offen} onClick={() => setOffen(o => !o)}>{vorschau(figur, 1)} {de ? "Figur" : "Character"}</button>
      {offen && (
        <div className="absolute right-0 z-30 mt-1 grid w-72 grid-cols-4 gap-2 rounded-xl border border-line bg-surface p-2 shadow-xl" role="listbox" aria-label={de ? "Figur wählen" : "Choose a character"}>
          {liste.map(f => (
            <button key={f.id} type="button" role="option" aria-selected={f.id === figur} title={de ? f.name.de : f.name.en}
              onClick={() => { onWahl(f.id); setOffen(false); }}
              className={`flex flex-col items-center rounded-lg p-1 text-[10px] ${f.id === figur ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}>
              {vorschau(f.id, 2)}
              <span className="mt-0.5 truncate">{de ? f.name.de : f.name.en}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
