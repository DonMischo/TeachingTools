"use client";
import { useState } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SitzungKopf, KOPF_KNOPF } from "@/components/sitzung/SitzungKopf";

type Response = {
  id: number;
  student_name: string;
  rating: number | null;
  comment: string | null;
  submitted_at: string;
};

type State = {
  status: "open" | "closed";
  title: string;
  question: string;
  rating_enabled: boolean;
  solution: string | null;
  responses: Response[];
  participant_count: number;
};

const STARS = [1, 2, 3, 4, 5];

export default function ExitTicketHostPage() {
  const { code } = useParams<{ code: string }>();
  const [state, setState] = useState<State | null>(null);


  const live = useLiveSocket(
    code ? `/api/exit-ticket/${code}/ws?role=teacher` : null,
    (msg) => {
      if (msg.event === "state") {
        setState({
          status: msg.status,
          title: msg.title,
          question: msg.question,
          rating_enabled: msg.rating_enabled,
          solution: msg.solution ?? null,
          responses: msg.responses,
          participant_count: msg.participant_count,
        });
      } else if (msg.event === "new_response") {
        setState(prev => prev ? {
          ...prev,
          responses: [...prev.responses, msg.response],
        } : prev);
      } else if (msg.event === "participant_joined") {
        setState(prev => prev ? { ...prev, participant_count: msg.count } : prev);
      } else if (msg.event === "updated") {
        setState(prev => prev ? {
          ...prev, title: msg.title, question: msg.question,
          rating_enabled: msg.rating_enabled, solution: msg.solution ?? null,
        } : prev);
      } else if (msg.event === "closed") {
        setState(prev => prev ? { ...prev, status: "closed" } : prev);
      }
    },
  );

  const [editing, setEditing] = useState(false);
  const [eTitle, setETitle] = useState("");
  const [eQuestion, setEQuestion] = useState("");
  const [eRating, setERating] = useState(true);
  const [eSolution, setESolution] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  function startEdit() {
    if (!state) return;
    setETitle(state.title);
    setEQuestion(state.question);
    setERating(state.rating_enabled);
    setESolution(state.solution ?? "");
    setSaveError(null);
    setEditing(true);
  }

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      await api.exitTicket.update(code, {
        title: eTitle, question: eQuestion, rating_enabled: eRating, solution: eSolution,
      });
      setEditing(false);   // der Stand kommt per "updated"-Ereignis zurück
    } catch (e: any) {
      setSaveError(e.message ?? "Fehler beim Speichern");
    } finally {
      setSaving(false);
    }
  }

  function close() {
    live.send({ action: "close" });
  }

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted text-sm">
        Verbinde…
      </div>
    );
  }

  const avgRating = state.responses.filter(r => r.rating != null).length > 0
    ? state.responses.reduce((s, r) => s + (r.rating ?? 0), 0) / state.responses.filter(r => r.rating != null).length
    : null;

  const dist = STARS.map(s => ({
    star: s,
    count: state.responses.filter(r => r.rating === s).length,
  }));
  const maxCount = Math.max(...dist.map(d => d.count), 1);

  return (
    <div className="page">
      <SitzungKopf titel={`🎫 ${state.title}`} code={code} pfad={`/play/exit-ticket/${code}`} gast="exit-ticket" selbst={false}
        zurueck={{ href: "/tools/exit-ticket", label: "Exit-Ticket" }} untertitel={state.question}
        info={[`${state.participant_count} verbunden · ${state.responses.length} Antworten`, ...(state.status === "closed" ? ["Geschlossen"] : [])]}>
        <button onClick={startEdit} className={KOPF_KNOPF}>Bearbeiten</button>
        {state.status === "open" && <button onClick={close} className={KOPF_KNOPF}>Schließen</button>}
      </SitzungKopf>

      {editing && (
        <div className="card p-4 flex flex-col gap-3">
          <h2 className="font-semibold text-sm">Exit Ticket bearbeiten</h2>
          <input className="input" value={eTitle} onChange={e => setETitle(e.target.value)} />
          <textarea className="input resize-none text-sm" rows={3} value={eQuestion}
            onChange={e => setEQuestion(e.target.value)} />
          <textarea className="input resize-none text-sm" rows={3}
            placeholder="Rückmeldung / Musterlösung (die Klasse sieht sie nach dem Abschicken)"
            value={eSolution} onChange={e => setESolution(e.target.value)} />
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={eRating} onChange={e => setERating(e.target.checked)} />
            Bewertungsskala (1–5 Sterne)
          </label>
          {saveError && <div className="text-sm text-red-400">{saveError}</div>}
          <div className="flex gap-2">
            <button onClick={save} disabled={!eTitle.trim() || !eQuestion.trim() || saving}
              className="btn-primary">{saving ? "Speichere…" : "Speichern"}</button>
            <button onClick={() => setEditing(false)}
              className="rounded-lg border border-line text-fg font-semibold py-1 px-3 text-xs hover:bg-surface-hover transition-colors">Abbrechen</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Rating distribution */}
        {state.rating_enabled && (
          <div className="card p-4 flex flex-col gap-3 md:col-span-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Bewertungen</span>
              {avgRating != null && (
                <span className="text-sm text-accent font-bold">
                  Ø {avgRating.toFixed(1)} ★
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              {dist.map(({ star, count }) => (
                <div key={star} className="flex items-center gap-2 text-sm">
                  <span className="w-6 text-right text-muted">{star}★</span>
                  <div className="flex-1 h-5 bg-line rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-300"
                      style={{ width: `${(count / maxCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-6 text-muted text-xs">{count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Responses */}
      <div className="flex flex-col gap-2">
        <h2 className="font-semibold text-sm">Antworten ({state.responses.length})</h2>
        {state.responses.length === 0 ? (
          <div className="flex items-center justify-center h-20 border border-dashed border-line rounded-xl text-muted text-sm">
            Noch keine Antworten
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {[...state.responses].reverse().map(r => (
              <div key={r.id} className="rounded-xl border border-line bg-surface p-3 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted">{r.student_name}</span>
                  {r.rating != null && (
                    <span className="text-sm text-accent">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                  )}
                </div>
                {r.comment && (
                  <p className="text-sm leading-snug">{r.comment}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
