"use client";
/**
 * Eigene Sitzung mit Kolleg·innen teilen — etwa für eine Vertretungsstunde.
 * Die Kollegin darf die Sitzung dann leiten (Übersicht, Gastzugang, Schließen),
 * sie gehört ihr aber nicht: Weiterteilen kann nur die Besitzerin.
 * Siehe api/routers/play.py (Freigaben) und api/freigabe.py.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type SitzungFreigabe } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

/** `tool`: Schlüssel der Join-Code-Registry (»simulation« für alle Sims und Werkzeuge). */
export function SitzungTeilen({ tool, code }: { tool: string; code: string }) {
  const { auth } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [wahl, setWahl] = useState("");
  const key = ["sitzung-freigaben", tool, code];

  const { data: freigaben = [], isLoading, isError } = useQuery<SitzungFreigabe[]>({
    queryKey: key, queryFn: () => api.play.freigaben(tool, code), retry: false,
  });
  const { data: kollegium = [] } = useQuery({ queryKey: ["teachers"], queryFn: () => api.teachers.list() });

  const fertig = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["tool-sessions-list"] });
  };
  const fehler = (e: unknown) => toast((e as Error).message || "Fehler", "error");
  const teilen = useMutation({
    mutationFn: (id: number) => api.play.teilen(tool, code, id),
    onSuccess: f => { setWahl(""); fertig(); toast(`Geteilt mit ${f.name}`, "success"); },
    onError: fehler,
  });
  const entziehen = useMutation({ mutationFn: (id: number) => api.play.entziehen(tool, code, id), onSuccess: fertig, onError: fehler });

  const schon = new Set(freigaben.map(f => f.teacher_id));
  const moeglich = kollegium.filter(t => t.active && t.id !== auth?.teacher?.id && !schon.has(t.id));

  // Geteilte oder fremde Sitzung: teilen darf nur die Besitzerin
  if (isError) return <p className="text-sm text-muted">Teilen kann nur, wem die Sitzung gehört.</p>;

  return (
    <div className="flex flex-col gap-3" aria-label="Sitzung teilen">
      <p className="text-sm text-muted">
        Für eine Vertretung: Die Kollegin sieht die Sitzung <b>{code}</b> in ihrer Sitzungsliste und kann sie
        leiten — Übersicht, Gastzugang, Schließen. Die Sitzung bleibt deine; weiterteilen kannst nur du.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select className="input w-64" value={wahl} onChange={e => setWahl(e.target.value)} aria-label="Lehrkraft wählen">
          <option value="">Lehrkraft wählen …</option>
          {moeglich.map(t => <option key={t.id} value={t.id}>{t.last_name}, {t.first_name}</option>)}
        </select>
        <button type="button" className="btn-primary text-sm py-1.5 px-4" disabled={!wahl || teilen.isPending}
          onClick={() => teilen.mutate(Number(wahl))}>Teilen</button>
      </div>
      <div className="card p-3 flex flex-col gap-1.5">
        <h3 className="font-semibold text-sm">Geteilt mit</h3>
        {isLoading ? <p className="text-sm text-muted">Lädt …</p>
          : freigaben.length === 0 ? <p className="text-sm text-muted">Mit niemandem.</p>
          : freigaben.map(f => (
            <div key={f.teacher_id} className="flex items-center gap-2 text-sm">
              <span className="flex-1">👥 {f.name}</span>
              <button type="button" className="text-xs border border-line rounded-lg px-2.5 py-1 hover:border-bad"
                disabled={entziehen.isPending} onClick={() => entziehen.mutate(f.teacher_id)}>Entziehen</button>
            </div>
          ))}
      </div>
    </div>
  );
}
