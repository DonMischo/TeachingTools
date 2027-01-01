import type { Frage } from "@/lib/tiefblau/auftraege";

/** Eine Frage mit Antworten zum Antippen. `gewaehlt` zeigt die letzte Wahl an. */
export function FrageKarte({ frage, gewaehlt, onWahl, gesperrt }: {
  frage: Frage; gewaehlt?: string | null; onWahl: (id: string) => void; gesperrt?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-2 border-0 p-0 m-0" disabled={gesperrt}>
      <legend className="font-bold mb-2">{frage.frage}</legend>
      {frage.wahl.map(w => (
        <button key={w.id} type="button" onClick={() => onWahl(w.id)} aria-pressed={gewaehlt === w.id}
          className={`text-left rounded-xl border px-3 py-2.5 text-sm font-semibold ${gewaehlt === w.id ? "border-line-active bg-surface-hover" : "border-line bg-surface hover:bg-surface-hover"}`}>
          {w.text}
        </button>
      ))}
    </fieldset>
  );
}
