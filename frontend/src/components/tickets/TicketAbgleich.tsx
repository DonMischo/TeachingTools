"use client";
/**
 * Tickets zwischen Instanzen tragen (Schule ↔ zu Hause, nur Admin):
 * »⬇ Export« lädt alle Tickets als JSON, »⬆ Import« gleicht eine Datei ab.
 * Vor dem Übernehmen zeigt eine Probe, was neu ist, was aktualisiert wird und
 * wo die eigene Fassung neuer ist — so entsteht nichts doppelt.
 */
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type TicketImportErgebnis } from "@/lib/api";
import { dateiSpeichern } from "@/components/wiki/wikiDateien";

function Gruppe({ titel, namen, hinweis }: { titel: string; namen: string[]; hinweis: string }) {
  if (!namen.length) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer"><b>{namen.length}</b> {titel} <span className="text-muted">· {hinweis}</span></summary>
      <ul className="list-disc pl-6 mt-1 text-muted">{namen.map((n, i) => <li key={i}>{n}</li>)}</ul>
    </details>
  );
}

export function TicketAbgleich() {
  const qc = useQueryClient();
  const datei = useRef<HTMLInputElement>(null);
  const [inhalt, setInhalt] = useState<unknown>(null);
  const [probe, setProbe] = useState<TicketImportErgebnis | null>(null);
  const [fertig, setFertig] = useState<TicketImportErgebnis | null>(null);
  const [fehler, setFehler] = useState("");

  const pruefen = useMutation({
    mutationFn: (d: unknown) => api.tickets.importieren(d, true),
    onSuccess: setProbe,
    onError: (e: Error) => setFehler(`Datei passt nicht: ${e.message}`),
  });
  const uebernehmen = useMutation({
    mutationFn: () => api.tickets.importieren(inhalt, false),
    onSuccess: r => { setFertig(r); setProbe(null); qc.invalidateQueries({ queryKey: ["tickets"] }); },
    onError: (e: Error) => setFehler(`Import fehlgeschlagen: ${e.message}`),
  });

  async function exportieren() {
    const d = await api.tickets.exportieren();
    dateiSpeichern(JSON.stringify(d, null, 2), `tickets-${new Date().toISOString().slice(0, 10)}.json`, "application/json");
  }

  async function lesen(f: File | undefined) {
    if (!f) return;
    setFehler(""); setProbe(null); setFertig(null);
    try {
      const d = JSON.parse(await f.text());
      setInhalt(d);
      pruefen.mutate(d);
    } catch {
      setFehler("Die Datei ist kein gültiges JSON.");
    }
  }

  const schliessen = () => { setProbe(null); setFertig(null); setFehler(""); setInhalt(null); };
  const zuTun = probe ? probe.neu.length + probe.aktualisiert.length : 0;

  return (
    <>
      <button className="btn-secondary" onClick={exportieren} title="Alle Tickets als JSON, z. B. für die Instanz zu Hause">⬇ Export</button>
      <button className="btn-secondary" onClick={() => datei.current?.click()} title="Tickets aus einer JSON-Datei abgleichen">⬆ Import</button>
      <input ref={datei} type="file" accept=".json,application/json" className="hidden" aria-label="Ticket-Datei importieren"
        onChange={e => { lesen(e.target.files?.[0]); e.target.value = ""; }} />

      {(probe || fertig || fehler) && (
        <div className="fixed inset-0 z-90 bg-black/40 flex items-center justify-center p-4" onClick={schliessen}>
          <div className="card p-5 w-full max-w-lg flex flex-col gap-3 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}
            role="dialog" aria-label="Tickets abgleichen">
            <h2 className="text-lg font-black">{fertig ? "Import fertig" : "Tickets abgleichen"}</h2>
            {fehler && <p className="text-sm text-bad">{fehler}</p>}
            {probe && (
              <>
                <Gruppe titel="neu" namen={probe.neu} hinweis="werden angelegt" />
                <Gruppe titel="aktualisiert" namen={probe.aktualisiert} hinweis="Datei ist neuer oder bringt neue Zeiten" />
                <Gruppe titel="hier neuer" namen={probe.lokal_neuer} hinweis="bleiben wie hier, nur neue Zeiten kommen dazu" />
                <p className="text-sm text-muted"><b className="text-fg">{probe.gleich}</b> schon gleich vorhanden.</p>
                <p className="text-xs text-muted">Abgeglichen wird über die Ticket-Kennung, sonst über den Titel. Stimmen bleiben, wie sie hier sind.</p>
              </>
            )}
            {fertig && (
              <p className="text-sm">
                {fertig.neu.length} neu, {fertig.aktualisiert.length} aktualisiert, {fertig.gleich} unverändert
                {fertig.lokal_neuer.length > 0 && `, ${fertig.lokal_neuer.length} hier neuer (behalten)`}.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button className="btn-secondary" onClick={schliessen}>{fertig || fehler ? "Schließen" : "Abbrechen"}</button>
              {probe && (
                <button className="btn-primary" disabled={uebernehmen.isPending || (zuTun === 0 && probe.lokal_neuer.length === 0)}
                  onClick={() => uebernehmen.mutate()}>Übernehmen</button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
