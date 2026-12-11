"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api, ExitTicketSummary } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import { useAuth } from "@/contexts/AuthContext";
import { useAvailability } from "@/hooks/useAvailability";

const STATUS_LABEL: Record<string, string> = { open: "Offen", closed: "Geschlossen" };

export default function ExitTicketPage() {
  const { auth } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const qc = useQueryClient();
  const canEdit = auth?.role === "teacher" || auth?.role === "admin";
  const { can } = useAvailability();

  const [title, setTitle] = useState("");
  const [question, setQuestion] = useState("");
  const [ratingEnabled, setRatingEnabled] = useState(true);
  const [solution, setSolution] = useState("");
  const [editing, setEditing] = useState<ExitTicketSummary | null>(null);
  const [eTitle, setETitle] = useState("");
  const [eQuestion, setEQuestion] = useState("");
  const [eRating, setERating] = useState(true);
  const [eSolution, setESolution] = useState("");

  const { data: sessions = [], isLoading } = useQuery<ExitTicketSummary[]>({
    queryKey: ["exit-ticket"],
    queryFn: () => api.exitTicket.list(),
    staleTime: 30_000,
  });

  const createMut = useMutation({
    mutationFn: () => api.exitTicket.create({ title, question, rating_enabled: ratingEnabled, solution }),
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: ["exit-ticket"] });
      router.push(`/tools/exit-ticket/host/${s.code}`);
    },
    onError: (e: any) => toast(e.message ?? "Fehler", "error"),
  });

  const updateMut = useMutation({
    mutationFn: () => api.exitTicket.update(editing!.code, {
      title: eTitle, question: eQuestion, rating_enabled: eRating, solution: eSolution,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exit-ticket"] });
      setEditing(null);
      toast("Gespeichert", "success");
    },
    onError: (e: any) => toast(e.message ?? "Fehler", "error"),
  });

  function startEdit(s: ExitTicketSummary) {
    setEditing(s);
    setETitle(s.title);
    setEQuestion(s.question);
    setERating(s.rating_enabled);
    setESolution(s.solution ?? "");
  }

  const deleteMut = useMutation({
    mutationFn: (code: string) => api.exitTicket.delete(code),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exit-ticket"] }),
    onError: (e: any) => toast(e.message ?? "Fehler", "error"),
  });

  if (!canEdit) {
    return <div className="p-8 text-muted">Nur für Lehrkräfte.</div>;
  }

  return (
    <div className="page">
      <button onClick={() => router.push("/tools")} className="self-start text-sm text-muted hover:text-fg transition-colors">
        ← Tools
      </button>
      <div>
        <h1 className="text-2xl font-black tracking-tight">🎫 Exit Ticket</h1>
        <p className="text-muted text-sm mt-1">
          Anonymes Schnell-Feedback am Ende einer Stunde.
        </p>
      </div>

      {canEdit && can("exit-ticket", "host") && (
        <div className="card p-4 flex flex-col gap-3">
          <h2 className="font-semibold text-sm">Neues Exit Ticket</h2>
          <input className="input" placeholder="Titel (z. B. Stunde vom 30.6.)" value={title}
            onChange={e => setTitle(e.target.value)} />
          <textarea className="input resize-none text-sm" rows={3}
            placeholder="Frage / Aufgabe (z. B. Was war heute dein wichtigster Lernmoment?)"
            value={question} onChange={e => setQuestion(e.target.value)} />
          <textarea className="input resize-none text-sm" rows={2}
            placeholder="Rückmeldung / Musterlösung (optional, die Klasse sieht sie nach dem Abschicken)"
            value={solution} onChange={e => setSolution(e.target.value)} />
          <label className="flex items-center gap-3 cursor-pointer text-sm">
            <div
              onClick={() => setRatingEnabled(v => !v)}
              className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${ratingEnabled ? "bg-accent" : "bg-line"}`}
            >
              <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${ratingEnabled ? "translate-x-4" : "translate-x-0.5"}`} />
            </div>
            Bewertungsskala (1–5 Sterne) aktivieren
          </label>
          <button
            onClick={() => createMut.mutate()}
            disabled={!title.trim() || !question.trim() || createMut.isPending}
            className="btn-primary self-start"
          >
            {createMut.isPending ? "Erstelle…" : "Exit Ticket starten"}
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="text-muted text-sm">Laden…</div>
      ) : sessions.length === 0 ? (
        <div className="flex items-center justify-center h-32 border border-dashed border-line rounded-2xl text-muted text-sm">
          Noch keine Exit Tickets.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sessions.map(s => editing?.id === s.id ? (
            <div key={s.id} className="card p-4 flex flex-col gap-3">
              <h2 className="font-semibold text-sm">Exit Ticket bearbeiten</h2>
              <input className="input" value={eTitle} onChange={e => setETitle(e.target.value)} />
              <textarea className="input resize-none text-sm" rows={3} value={eQuestion}
                onChange={e => setEQuestion(e.target.value)} />
              <textarea className="input resize-none text-sm" rows={2}
                placeholder="Rückmeldung / Musterlösung (optional)"
                value={eSolution} onChange={e => setESolution(e.target.value)} />
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={eRating} onChange={e => setERating(e.target.checked)} />
                Bewertungsskala (1–5 Sterne)
              </label>
              <div className="flex gap-2">
                <button onClick={() => updateMut.mutate()}
                  disabled={!eTitle.trim() || !eQuestion.trim() || updateMut.isPending}
                  className="btn-primary">Speichern</button>
                <button onClick={() => setEditing(null)}
                  className="rounded-lg border border-line text-fg font-semibold py-1 px-3 text-xs hover:bg-surface-hover transition-colors">Abbrechen</button>
              </div>
            </div>
          ) : (
            <div key={s.id} className="rounded-xl border border-line bg-surface p-4 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate">{s.title}</div>
                <div className="text-xs text-muted truncate">{s.question}</div>
                <div className="text-xs text-muted mt-0.5">
                  {STATUS_LABEL[s.status] ?? s.status} · {s.response_count} Antworten
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => router.push(`/tools/exit-ticket/host/${s.code}`)}
                  className="shrink-0 w-auto rounded-lg border border-line text-fg font-semibold py-1 px-3 text-xs hover:bg-surface-hover transition-colors">Öffnen</button>
                {canEdit && (
                  <button onClick={() => startEdit(s)}
                    className="shrink-0 w-auto rounded-lg border border-line text-fg font-semibold py-1 px-3 text-xs hover:bg-surface-hover transition-colors">Bearbeiten</button>
                )}
                {canEdit && (
                  <button onClick={() => deleteMut.mutate(s.code)}
                    className="shrink-0 w-auto text-xs border border-red-400/50 text-red-400 hover:bg-red-400/10 rounded-xl px-3 py-1 transition-colors">
                    Löschen
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
