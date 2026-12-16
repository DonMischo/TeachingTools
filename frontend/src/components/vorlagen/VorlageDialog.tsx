"use client";
/**
 * Vor dem Herunterladen einer KI-Vorlage (TaskCrawler, Caputh): Was soll die
 * KI können? Bausteine (Zeitstrahl, Karte, Boss …) kommen vom Server, die
 * Werkzeuge aus SIM_STATIONEN. Was nicht gewählt ist, fehlt in Anleitung und
 * Beispiel — mit jeder Simulation würde die Vorlage sonst länger, und
 * kostenlose KI-Modelle brechen lange Antworten ab.
 */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, type VorlageAuswahl, type VorlageModul } from "@/lib/api";
import { alleFaecher, faecherFuer, passtZumFach } from "@/lib/faecher";
import { FachFilter } from "@/components/Faecher";
import { SIM_STATIONEN } from "@/components/exitgame/SimStation";
import { useSimAus } from "@/hooks/useSimAus";

const WERKZEUGE = Object.keys(SIM_STATIONEN);

/** Die heruntergeladene Vorlage als Datei speichern. */
export function vorlageSpeichern(inhalt: unknown, dateiname: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(inhalt, null, 2)], { type: "application/json" }));
  a.download = dateiname;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function VorlageDialog({ titel, immer, optionen, onClose, onDownload, mitWerkzeugen = true, bausteineTitel = "Bausteine" }: {
  titel: string;
  /** Simulationen als Werkzeuge anbieten (TaskCrawler, Caputh) — Play-Along kennt keine */
  mitWerkzeugen?: boolean;
  /** Überschrift der Bausteine (Play-Along: Instrumente) */
  bausteineTitel?: string;
  /** Was ohne Auswahl immer drin ist, in einem Satz. */
  immer: string;
  optionen: () => Promise<{ module: VorlageModul[] }>;
  onClose: () => void;
  onDownload: (auswahl: VorlageAuswahl) => void;
}) {
  const { data: opt } = useQuery({ queryKey: ["vorlage-optionen", titel], queryFn: optionen, staleTime: 300_000 });
  const { data: fach } = useQuery({ queryKey: ["tool-faecher"], queryFn: api.school.toolFaecher, staleTime: 60_000 });
  const [module, setModule] = useState<string[] | null>(null);
  const [werkzeuge, setWerkzeuge] = useState<string[]>([]);
  const [faecherGewaehlt, setFaecherGewaehlt] = useState<string[]>([]);
  const { aus } = useSimAus();

  // Vorgewählte Bausteine, sobald die Optionen da sind
  useEffect(() => {
    if (opt && module === null) setModule(opt.module.filter(m => m.standard).map(m => m.id));
  }, [opt, module]);

  useEffect(() => {
    const zu = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", zu);
    return () => window.removeEventListener("keydown", zu);
  }, [onClose]);

  const vonHand = fach?.faecher;
  const faecher = alleFaecher(WERKZEUGE.map(w => faecherFuer(w, vonHand)));
  const sichtbar = WERKZEUGE.filter(w => !aus(w) && passtZumFach(faecherFuer(w, vonHand), faecherGewaehlt));
  const umschalten = <T,>(liste: T[], x: T) => liste.includes(x) ? liste.filter(y => y !== x) : [...liste, x];

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-60" onClick={onClose} />
      <div role="dialog" aria-label={titel}
        className="card fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2xl max-w-[calc(100vw-2rem)] max-h-[85vh] overflow-y-auto shadow-2xl p-5 flex flex-col gap-4 z-70">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">📄 {titel}</h3>
          <button onClick={onClose} aria-label="Schließen" className="text-muted hover:text-fg text-lg leading-none">×</button>
        </div>
        <p className="text-xs text-muted">
          Wähl, was die KI verwenden darf. Was du weglässt, steht nicht in der Anleitung. So bleibt sie kurz, und auch
          kostenlose KI-Modelle schaffen die Antwort. Immer dabei: {immer}
        </p>

        <section className="flex flex-col gap-2">
          <h4 className="text-sm font-semibold">{bausteineTitel}</h4>
          {!opt ? <p className="text-xs text-muted">Lade …</p> : (
            <div className="grid gap-1.5 sm:grid-cols-2">
              {opt.module.map(m => (
                <label key={m.id} className="flex items-start gap-2 text-sm cursor-pointer rounded-lg border border-line p-2 hover:border-accent">
                  <input type="checkbox" className="mt-0.5" checked={module?.includes(m.id) ?? false}
                    onChange={() => setModule(umschalten(module ?? [], m.id))} />
                  <span>
                    <b>{m.name}</b>
                    <span className="block text-xs text-muted">{m.beschreibung}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </section>

        {mitWerkzeugen && <section className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <h4 className="text-sm font-semibold">Werkzeuge (Simulationen)</h4>
            <span className="text-xs text-muted">{werkzeuge.length === 0 ? "keine gewählt" : `${werkzeuge.length} gewählt`}</span>
          </div>
          <p className="text-xs text-muted">
            Schüler öffnen ein Werkzeug an der Aufgabe, z. B. die Gleichungswaage mit genau einer Gleichung. Die Anleitung erklärt der KI,
            wie sie es einbindet und welche Einstellungen es kennt.
          </p>
          <FachFilter faecher={faecher} gewaehlt={faecherGewaehlt} setzen={setFaecherGewaehlt} />
          <div className="flex gap-2 text-xs">
            <button type="button" className="underline text-muted hover:text-fg"
              onClick={() => setWerkzeuge([...new Set([...werkzeuge, ...sichtbar])])}>
              {faecherGewaehlt.length ? "Alle gezeigten wählen" : "Alle wählen"}
            </button>
            <button type="button" className="underline text-muted hover:text-fg" onClick={() => setWerkzeuge([])}>Keine</button>
          </div>
          <div className="grid gap-1 grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
            {sichtbar.map(w => (
              <label key={w} className="flex items-center gap-1.5 text-xs cursor-pointer rounded px-1.5 py-1 hover:bg-surface-hover">
                <input type="checkbox" checked={werkzeuge.includes(w)} onChange={() => setWerkzeuge(umschalten(werkzeuge, w))} />
                <span>{SIM_STATIONEN[w].icon}</span>
                <span className="truncate">{SIM_STATIONEN[w].name}</span>
              </label>
            ))}
          </div>
        </section>}

        <p className="text-xs text-muted">
          Tipp: Bricht die Antwort der KI ab, lass sie erst einen Plan schreiben und dann Abschnitt für Abschnitt.
        </p>
        <button disabled={module === null}
          onClick={() => onDownload({ module: module ?? [], werkzeuge: WERKZEUGE.filter(w => werkzeuge.includes(w)) })}
          className="btn-primary text-sm py-1.5 px-4 self-start">
          ⬇ Herunterladen
        </button>
      </div>
    </>
  );
}
