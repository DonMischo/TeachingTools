"use client";
/**
 * Die Kettenbörse: was die Klasse gebaut hat. Teilen, ansehen, als Kopie laden.
 *
 * Es steht nur, von wem eine Kette ist und woraus sie besteht — nie ein Titel
 * oder ein Text. Die Kopie gehört dir; Änderungen daran sieht niemand, bis du
 * sie selbst wieder teilst.
 */
import { teilTyp } from "@/lib/physik/kern/teile";
import type { Boerse, BoersenFehler } from "@/lib/physik/live";

const FEHLER: Record<BoersenFehler, string> = {
  ungueltig: "Diese Kette kann nicht geteilt werden.",
  zu_schnell: "Einen Moment — du hast gerade erst geteilt.",
  voll: "Die Börse ist voll. Die Lehrkraft kann Platz schaffen.",
};

/** »2 × Kugel, 1 × Brett« */
export function artenText(arten: Record<string, number>): string {
  return Object.entries(arten)
    .sort((a, b) => b[1] - a[1])
    .map(([art, n]) => `${n} × ${teilTyp(art)?.name ?? art}`)
    .join(", ");
}

export function Kettenboerse({ boerse, leer, onTeilen, onZu }: {
  boerse: Boerse;
  /** Ob auf dem Tisch nichts steht — dann gibt es nichts zu teilen. */
  leer: boolean;
  onTeilen: () => void;
  onZu: () => void;
}) {
  const meine = boerse.ketten.find(k => k.meine);
  return (
    <section aria-label="Kettenbörse" className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <h3 className="font-bold grow">🔗 Kettenbörse
          <span className="font-normal text-[var(--text-muted)]"> · {boerse.verbunden ? `${boerse.ketten.length} in der Klasse` : "verbinde …"}</span>
        </h3>
        <button onClick={onZu} className="rounded-xl border border-[var(--border)] px-2 py-1" aria-label="Kettenbörse schließen">✕</button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button onClick={onTeilen} disabled={!boerse.verbunden || leer}
          className="rounded-xl bg-[var(--accent)] text-[var(--accent-text,#111)] px-3 py-2 font-bold disabled:opacity-50">
          📤 {meine ? "Meine Kette neu teilen" : "Meine Kette teilen"}
        </button>
        {meine && <button onClick={boerse.zurueck} className="rounded-xl border border-[var(--border)] px-3 py-2">Zurückziehen</button>}
        {boerse.leitung && boerse.ketten.length > 0 && (
          <button onClick={boerse.leeren} className="rounded-xl border border-[var(--border)] px-3 py-2 text-bad">Börse leeren</button>
        )}
        {boerse.fehler && <span role="alert" className="text-bad">{FEHLER[boerse.fehler]}</span>}
      </div>
      {leer && <p className="text-xs text-[var(--text-muted)]">Auf dem Tisch steht noch nichts, das du teilen könntest.</p>}

      {boerse.ketten.length === 0 ? (
        <p className="text-[var(--text-muted)]">Noch hat niemand eine Kette geteilt.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {boerse.ketten.map(k => (
            <li key={k.id} className="rounded-xl border border-[var(--border)] p-2 flex items-center gap-2">
              <div className="grow">
                <p className="font-bold">{k.meine ? "Deine Kette" : `Von ${k.von}`}
                  <span className="font-normal text-[var(--text-muted)]"> · {k.teile} Teile</span></p>
                <p className="text-xs text-[var(--text-muted)]">{artenText(k.arten)}</p>
              </div>
              {!k.meine && (
                <button onClick={() => boerse.holen(k.id)} className="rounded-xl border border-[var(--border)] px-3 py-1">
                  📥 Kopie laden
                </button>
              )}
              {boerse.leitung && !k.meine && (
                <button onClick={() => boerse.entfernen(k.id)} aria-label={`Kette von ${k.von} entfernen`}
                  className="rounded-xl border border-[var(--border)] px-2 py-1 text-bad">🗑️</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
