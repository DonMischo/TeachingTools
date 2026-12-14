"use client";
/**
 * Die Wissenswand: Kategorien als Spalten, Felder mit ihrem Wert darunter.
 * Gleich am Beamer (groß, Lehrkraft wählt), auf den Geräten (klein, nur
 * schauen — außer die mitspielende Lehrkraft steuert) und in der Vorschau.
 *
 * Eigenes Aussehen aus den TT-Tokens — bewusst nicht das einer Fernsehshow.
 */
import { zeilen, type WandSpalte } from "@/lib/wissenswand/raster";

export function WandBrett({ kategorien, onWaehle, gross = false, className = "" }: {
  kategorien: WandSpalte[];
  /** Feld wählen; ohne ist die Wand nur zum Anschauen. */
  onWaehle?: (questionId: number) => void;
  /** Beamer: große Schrift, Felder füllen die Höhe. */
  gross?: boolean;
  className?: string;
}) {
  const n = zeilen(kategorien);
  return (
    <div className={`grid gap-2 ${className}`} data-wand
      style={{ gridTemplateColumns: `repeat(${Math.max(1, kategorien.length)}, minmax(0, 1fr))` }}>
      {kategorien.map(k => (
        <div key={k.name} className="flex flex-col gap-2 min-w-0">
          <div className={`rounded-xl bg-accent text-accent-fg font-bold text-center px-2 flex items-center justify-center leading-tight
            ${gross ? "text-xl min-h-[4.5rem] py-2" : "text-xs min-h-[2.5rem] py-1"}`}>
            <span className="line-clamp-2 break-words">{k.name}</span>
          </div>
          {Array.from({ length: n }, (_, z) => {
            const f = k.felder[z];
            if (!f) return <div key={z} className={gross ? "min-h-[4.5rem]" : "min-h-[2.5rem]"} aria-hidden />;
            const waehlbar = !!onWaehle && !f.gespielt;
            return (
              <button key={f.question_id} type="button" disabled={!waehlbar}
                onClick={() => waehlbar && onWaehle!(f.question_id)}
                aria-label={`${k.name} für ${f.wert}${f.gespielt ? " (gespielt)" : ""}`}
                data-feld={f.question_id} data-gespielt={f.gespielt || undefined}
                className={`rounded-xl border-2 font-black tabular-nums transition-all
                  ${gross ? "text-4xl min-h-[4.5rem] flex-1" : "text-base min-h-[2.5rem]"}
                  ${f.gespielt
                    ? "border-line bg-page text-muted opacity-40 line-through decoration-2"
                    : "border-line-active bg-surface text-fg"}
                  ${waehlbar ? "hover:border-accent hover:bg-surface-hover hover:scale-[1.03] cursor-pointer" : "cursor-default"}`}>
                {f.wert}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
