import { zeitText } from "@/lib/tiefblau/anzeige";
import type { Ereignis } from "@/lib/tiefblau/typen";

/** Was geschah, mit einem Weg zurück zu jedem Zeitpunkt. */
export function Logbuch({ ereignisse, onSpulen, neuestes }: { ereignisse: Ereignis[]; onSpulen: (t: number) => void; neuestes?: boolean }) {
  const liste = neuestes ? [...ereignisse].reverse().slice(0, 60) : ereignisse;
  return (
    <ol className="flex flex-col gap-1.5 list-none p-0 m-0 max-h-96 overflow-y-auto pr-1">
      {liste.map((e, i) => (
        <li key={`${e.schluessel}-${i}`} className="flex flex-wrap sm:flex-nowrap items-center gap-x-2 text-sm">
          <span className="text-muted tabular-nums whitespace-nowrap w-full sm:w-32 shrink-0">{zeitText(e.t)}</span>
          <span className={`flex-1 min-w-0 ${e.schwere >= 2 ? "font-bold" : ""}`}>{e.text}</span>
          {e.art !== "ende" && e.schwere > 0 && <button type="button" className="chip ml-auto shrink-0" onClick={() => onSpulen(e.t)} aria-label={`Zurückspulen zu ${zeitText(e.t)}`}>⏪ hierher</button>}
        </li>
      ))}
    </ol>
  );
}
