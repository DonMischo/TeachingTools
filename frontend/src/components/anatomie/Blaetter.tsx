"use client";
/** Ein Reiter aus mehreren Blättern: Chips zum Wechseln, darunter das offene Blatt. */
import { useEffect, useState, type ComponentType } from "react";

export type BlattEintrag = { id: string; titel: string; Blatt: ComponentType };

export function Blaetter({ blaetter, blatt, onBlatt }: {
  blaetter: BlattEintrag[];
  /** Fest vorgegebenes Blatt (TaskCrawler-Station) */
  blatt?: string;
  /** Sagt, welches Blatt offen ist (für das Dashboard) */
  onBlatt: (titel: string) => void;
}) {
  const fest = blaetter.find(b => b.id === blatt);
  const [gewaehlt, setGewaehlt] = useState(blaetter[0]);
  const { titel, Blatt } = fest ?? gewaehlt;
  useEffect(() => onBlatt(titel), [titel, onBlatt]);
  return (
    <div className="flex flex-col gap-4">
      {!fest && (
        <div className="flex flex-wrap gap-2">
          {blaetter.map(b => (
            <button key={b.id} type="button" onClick={() => setGewaehlt(b)} aria-pressed={b.titel === titel}
              className={`chip min-h-10 ${b.titel === titel ? "chip-on" : ""}`}>
              {b.titel}
            </button>
          ))}
        </div>
      )}
      <Blatt />
    </div>
  );
}
