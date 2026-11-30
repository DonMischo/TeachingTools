"use client";
/**
 * Zeiterfassung eines Tickets (nur Admin): Uhr starten/stoppen oder Zeit von
 * Hand nachtragen. Jede Aktion speichert sofort, unabhängig vom Formular der
 * Schublade.
 */
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type TicketOut, type TicketZeit } from "@/lib/api";

export function dauer(minuten: number): string {
  const h = Math.floor(minuten / 60), m = minuten % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}

/** Minuten seit `start`, für die laufende Uhr; tickt jede Sekunde neu. */
function useLaufzeit(start: string | null): number {
  const [jetzt, setJetzt] = useState(() => Date.now());
  useEffect(() => {
    if (!start) return;
    const id = setInterval(() => setJetzt(Date.now()), 1000);
    return () => clearInterval(id);
  }, [start]);
  return start ? Math.max(0, Math.floor((jetzt - new Date(start).getTime()) / 60000)) : 0;
}

export function UhrAnzeige({ t }: { t: TicketOut }) {
  const laufend = useLaufzeit(t.uhr_seit);
  if (!t.uhr_seit && !t.zeit_minuten) return null;
  return (
    <span className="text-xs text-muted tabular-nums" title="erfasste Zeit">
      {t.uhr_seit && <span className="text-green-500" aria-label="Uhr läuft">● </span>}⏱ {dauer(t.zeit_minuten + laufend)}
    </span>
  );
}

const heute = () => new Date().toISOString().slice(0, 10);

export function Zeiterfassung({ t }: { t: TicketOut }) {
  const qc = useQueryClient();
  const laufend = useLaufzeit(t.uhr_seit);
  const [minuten, setMinuten] = useState("");
  const [datum, setDatum] = useState(heute);
  const [notiz, setNotiz] = useState("");
  const neu = () => qc.invalidateQueries({ queryKey: ["tickets"] });
  const uhr = useMutation({ mutationFn: (a: "start" | "stopp") => api.tickets.uhr(t.id, a), onSuccess: neu });
  const zeiten = useMutation({ mutationFn: (z: TicketZeit[]) => api.tickets.verwalten(t.id, { zeiten: z }), onSuccess: neu });

  const nachtragen = () => {
    const m = parseInt(minuten, 10);
    if (!(m > 0)) return;
    zeiten.mutate([...t.zeiten, { start: new Date(`${datum}T12:00:00`).toISOString(), minuten: m, notiz: notiz.trim() }]);
    setMinuten("");
    setNotiz("");
  };
  const sortiert = t.zeiten.map((z, i) => ({ z, i })).sort((a, b) => b.z.start.localeCompare(a.z.start));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="label">Zeit · gesamt {dauer(t.zeit_minuten + laufend)}</div>
        {t.uhr_seit
          ? <button type="button" className="btn-danger text-sm ml-auto" onClick={() => uhr.mutate("stopp")} disabled={uhr.isPending}>
              ■ Stoppen ({dauer(laufend)})
            </button>
          : <button type="button" className="btn-primary text-sm ml-auto" onClick={() => uhr.mutate("start")} disabled={uhr.isPending}>
              ▶ Uhr starten
            </button>}
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <input className="input w-24 py-1 text-sm" type="number" min={1} max={1440} placeholder="Min." aria-label="Minuten"
          value={minuten} onChange={e => setMinuten(e.target.value)} />
        <input className="input w-auto py-1 text-sm" type="date" aria-label="Datum" value={datum} onChange={e => setDatum(e.target.value)} />
        <input className="input flex-1 min-w-32 py-1 text-sm" placeholder="Wofür? (optional)" maxLength={300} aria-label="Wofür"
          value={notiz} onChange={e => setNotiz(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); nachtragen(); } }} />
        <button type="button" className="btn-secondary text-sm" onClick={nachtragen} disabled={!(parseInt(minuten, 10) > 0) || zeiten.isPending}>
          ＋ Nachtragen
        </button>
      </div>
      {sortiert.length > 0 && (
        <ul className="flex flex-col divide-y divide-line text-sm">
          {sortiert.map(({ z, i }) => (
            <li key={`${z.start}-${i}`} className="flex items-center gap-3 py-1">
              <span className="text-muted tabular-nums w-20 shrink-0">{new Date(z.start).toLocaleDateString("de-DE")}</span>
              <span className="tabular-nums w-20 shrink-0">{z.minuten === null ? "läuft …" : dauer(z.minuten)}</span>
              <span className="text-muted flex-1 truncate">{z.notiz}</span>
              {z.minuten !== null && (
                <button type="button" aria-label="Eintrag löschen" className="text-muted hover:text-bad px-1"
                  onClick={() => zeiten.mutate(t.zeiten.filter((_, j) => j !== i))}>×</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
