"use client";
/**
 * Eine Frage stellen: Auswahl (Antwortfelder wie im Caputh) oder Freitext.
 * Nach der Antwort zeigt die Karte die Rückmeldung des Spiels und »Weiter«.
 * Hilft die DDA, fehlt eine falsche Antwort bzw. steht der erste Buchstabe da.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { auswahl, istAuswahl, pruefe, STUFEN, type Frage } from "@/lib/minenquiz/fragen";
import { textHilfe } from "@/lib/minenquiz/dda";

const FARBEN = ["bg-antwort-1", "bg-antwort-2", "bg-antwort-3", "bg-antwort-4"];

export interface Rueckmeldung { titel: string; text?: string; ok: boolean }

export function FrageKarte({ frage, helfen, kopf, onAntwort, onWeiter, weiterText = "Weiter", abbrechen }: {
  frage: Frage;
  helfen: boolean;
  /** Zeile über der Frage (»Mine entschärfen«, »Frage 3 von 8«) */
  kopf?: string;
  /** Antwort melden; das Spiel sagt, was daraus wurde. */
  onAntwort: (ok: boolean, antwort: string, sekunden: number) => Rueckmeldung;
  onWeiter: () => void;
  weiterText?: string;
  /** Ausweg, solange noch nicht geantwortet ist (Minenfeld: Markierung entfernen) */
  abbrechen?: { text: string; onClick: () => void };
}) {
  const start = useRef(Date.now());
  const [eingabe, setEingabe] = useState("");
  const [ergebnis, setErgebnis] = useState<(Rueckmeldung & { antwort: string }) | null>(null);
  // Mischen nur einmal je Frage, sonst springen die Felder bei jedem Rendern
  const optionen = useMemo(() => (istAuswahl(frage) ? auswahl(frage, Math.random, helfen ? 1 : 0) : []), [frage, helfen]);
  const feld = useRef<HTMLInputElement>(null);
  const weiter = useRef<HTMLButtonElement>(null);

  useEffect(() => { start.current = Date.now(); setEingabe(""); setErgebnis(null); }, [frage]);
  useEffect(() => { (ergebnis ? weiter : feld).current?.focus(); }, [ergebnis, frage]);

  const antworten = (a: string) => {
    if (ergebnis) return;
    const ok = pruefe(frage, a);
    const r = onAntwort(ok, a, (Date.now() - start.current) / 1000);
    setErgebnis({ ...r, antwort: a });
  };

  return (
    <div className="card p-5 flex flex-col gap-4 w-full max-w-xl shadow-xl" role="dialog" aria-label="Frage">
      <div className="flex items-center gap-2 text-xs text-muted">
        {kopf && <span className="font-bold">{kopf}</span>}
        <span className="ml-auto rounded-full border border-line px-2 py-0.5">{STUFEN[frage.stufe]}</span>
      </div>
      <p className="text-lg font-bold leading-snug whitespace-pre-wrap">{frage.text}</p>

      {istAuswahl(frage) ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {optionen.map((o, i) => {
            const gewaehlt = ergebnis?.antwort === o;
            const richtig = ergebnis && pruefe(frage, o);
            return (
              <button key={o} type="button" disabled={!!ergebnis} onClick={() => antworten(o)}
                className={`${FARBEN[i % 4]} text-white font-bold rounded-xl px-4 py-3 text-left transition
                  ${ergebnis && !gewaehlt && !richtig ? "opacity-40" : ""} ${gewaehlt ? "ring-4 ring-fg/40" : ""}`}>
                {richtig ? "✓ " : gewaehlt ? "✗ " : ""}{o}
              </button>
            );
          })}
        </div>
      ) : (
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (eingabe.trim()) antworten(eingabe); }}>
          <input ref={feld} className="input flex-1" value={eingabe} disabled={!!ergebnis} aria-label="Antwort"
            placeholder="Antwort eintippen" onChange={e => setEingabe(e.target.value)} />
          <button type="submit" className="btn-primary" disabled={!!ergebnis || !eingabe.trim()}>Prüfen</button>
        </form>
      )}

      {helfen && !ergebnis && !istAuswahl(frage) && (
        <p className="text-sm text-muted">💡 {textHilfe(frage)}</p>
      )}
      {helfen && !ergebnis && istAuswahl(frage) && frage.falsch.length > 1 && (
        <p className="text-sm text-muted">💡 Eine falsche Antwort ist schon weg.</p>
      )}

      {abbrechen && !ergebnis && (
        <button type="button" className="btn-secondary self-start text-sm" onClick={abbrechen.onClick}>{abbrechen.text}</button>
      )}

      {ergebnis && (
        <div className={`rounded-xl border p-3 ${ergebnis.ok ? "border-ok bg-ok/10" : "border-bad bg-bad/10"}`} aria-live="polite">
          <p className="font-black">{ergebnis.titel}</p>
          {ergebnis.text && <p className="text-sm mt-1">{ergebnis.text}</p>}
          {!pruefe(frage, ergebnis.antwort) && (
            <p className="text-sm mt-1">Richtig wäre: <b>{frage.richtig.join(" / ")}</b></p>
          )}
          <button ref={weiter} type="button" className="btn-primary mt-3" onClick={onWeiter}>{weiterText}</button>
        </div>
      )}
    </div>
  );
}
