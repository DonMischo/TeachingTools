"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { api, FeedbackBogen, LessonPlanOut } from "@/lib/api";
import { IMPULSFRAGEN, QUELLE } from "@/lib/stundenfeedback";
import { FeedbackBogenEditor } from "@/components/stundenfeedback/FeedbackBogenEditor";

function datumDe(d: string | null): string {
  return d ? d.split("-").reverse().join(".") : "";
}

function bogenName(b: FeedbackBogen): string {
  if (b.is_mine) return b.art === "selbst" ? "Meine Selbsteinschätzung" : "Meine Fremdeinschätzung";
  return `${b.art === "selbst" ? "Selbsteinschätzung" : "Fremdeinschätzung"} · ${b.author_name}`;
}

/** Die Planung, aus der der Bogen vorausgefüllt wird, zum Nachsehen während der Stunde. */
function Entwurf({ plan }: { plan: LessonPlanOut }) {
  const ziele = plan.lernziele.filter(z => z.trim());
  return (
    <section className="card p-4 flex flex-col gap-3">
      <div className="font-semibold text-sm text-muted uppercase tracking-wide">Aus dem Unterrichtsentwurf</div>
      <div className="text-sm">
        <div className="font-semibold">{plan.title}</div>
        <div className="text-muted">
          {[plan.fach, plan.klasse && `Klasse ${plan.klasse}`, datumDe(plan.datum ?? null), `${plan.dauer_min} min`, plan.owner_name].filter(Boolean).join(" · ")}
        </div>
      </div>
      <div>
        <div className="label">Lernziele</div>
        {ziele.length === 0 ? <p className="text-xs text-muted">Keine Lernziele im Entwurf.</p> : (
          <ol className="list-decimal pl-5 text-sm flex flex-col gap-1">{ziele.map((z, i) => <li key={i}>{z}</li>)}</ol>
        )}
      </div>
      <div>
        <div className="label">Verlauf</div>
        {plan.phasen.length === 0 ? <p className="text-xs text-muted">Keine Phasen im Entwurf.</p> : (
          <ol className="flex flex-col gap-2">
            {plan.phasen.map((p, i) => (
              <li key={p.id ?? i} className="text-sm border-l-2 border-line pl-2">
                <div className="font-semibold">{p.name || "Phase"} <span className="text-xs text-muted font-normal">· {p.dauer_min} min · {p.sozialform}{p.methode ? ` · ${p.methode}` : ""}</span></div>
                {p.inhalt && <div className="text-xs text-muted whitespace-pre-line">{p.inhalt}</div>}
              </li>
            ))}
          </ol>
        )}
      </div>
      {(plan.notizen ?? "").trim() && (
        <div>
          <div className="label">Notizen / Differenzierung</div>
          <p className="text-sm whitespace-pre-line">{plan.notizen}</p>
        </div>
      )}
    </section>
  );
}

export default function StundenfeedbackSeite() {
  const params = useParams();
  const router = useRouter();
  const { auth } = useAuth();
  const { toast } = useToast();
  const isTeacher = auth?.user_type === "teacher";
  const id = Number(params.id);

  const [plan, setPlan] = useState<LessonPlanOut | null>(null);
  const [boegen, setBoegen] = useState<FeedbackBogen[]>([]);
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [anlegen, setAnlegen] = useState(false);

  useEffect(() => {
    if (!auth || !isTeacher) return;
    Promise.all([api.stundenplaner.get(id), api.stundenplaner.feedback.list(id)])
      .then(([p, bs]) => {
        setPlan(p);
        setBoegen(bs);
        setGewaehlt((bs.find(b => b.is_mine) ?? bs[0])?.id ?? null);
      })
      .catch(() => { toast("Planung nicht gefunden", "error"); router.push("/stundenplaner"); })
      .finally(() => setLoading(false));
  }, [auth, id]);

  async function neuerBogen() {
    setAnlegen(true);
    try {
      const b = await api.stundenplaner.feedback.create(id);
      setBoegen(prev => [...prev, b]);
      setGewaehlt(b.id);
    } catch (e: any) {
      toast(e.message ?? "Anlegen fehlgeschlagen", "error");
    } finally {
      setAnlegen(false);
    }
  }

  if (!auth || !isTeacher) return <div className="p-8 text-muted">Nur für Lehrkräfte.</div>;
  if (loading) return <div className="p-8 text-muted">Laden…</div>;
  if (!plan) return null;

  const meiner = boegen.find(b => b.is_mine);
  const aktiv = boegen.find(b => b.id === gewaehlt) ?? null;

  return (
    <div className="max-w-seite mx-auto px-4 py-6 w-full flex flex-col gap-5">
      <div className="flex items-center gap-3 flex-wrap">
        <button onClick={() => router.push(`/stundenplaner/${id}`)} className="text-sm text-muted hover:text-fg transition-colors">
          ← zur Planung
        </button>
        <h1 className="text-xl font-bold flex-1 min-w-0">📝 Stundenfeedback <span className="text-muted font-normal text-base">· {plan.title}</span></h1>
      </div>
      <p className="text-xs text-muted -mt-3">Bogen zur Unterrichtsbeobachtung nach der Handreichung der Studienseminare Thüringen. {QUELLE}</p>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-6 items-start">
        <div className="flex flex-col gap-5">
          <Entwurf plan={plan} />
          <details className="card p-4">
            <summary className="font-semibold text-sm cursor-pointer">Impulsfragen für das Auswertungsgespräch</summary>
            <ul className="list-disc pl-5 mt-2 text-sm flex flex-col gap-1">{IMPULSFRAGEN.map(q => <li key={q}>{q}</li>)}</ul>
          </details>
        </div>

        <div className="flex flex-col gap-4">
          {(boegen.length > 1 || (boegen.length > 0 && !meiner)) && (
            <div className="flex gap-2 flex-wrap">
              {boegen.map(b => (
                <button key={b.id} onClick={() => setGewaehlt(b.id)} className={`chip ${b.id === gewaehlt ? "chip-on" : ""}`}>
                  {bogenName(b)}
                </button>
              ))}
            </div>
          )}

          {!meiner && (
            <div className="card p-4 flex flex-col gap-2">
              <p className="text-sm">
                {plan.is_owner
                  ? "Lege vorab KMK-Kompetenz und 2–3 Beobachtungsschwerpunkte fest. Nach der Stunde notierst du hier deine Selbsteinschätzung."
                  : `Du beobachtest die Stunde von ${plan.owner_name}. Dein Bogen wird aus der Planung vorausgefüllt und übernimmt die vereinbarten Schwerpunkte.`}
              </p>
              <div>
                <button onClick={neuerBogen} disabled={anlegen} className="btn-primary text-sm py-1.5 px-4">
                  {anlegen ? "Lege an…" : plan.is_owner ? "Selbsteinschätzung anlegen" : "Fremdeinschätzung anlegen"}
                </button>
              </div>
            </div>
          )}

          {aktiv && (
            <FeedbackBogenEditor
              key={aktiv.id}
              bogen={aktiv}
              plan={plan}
              onSaved={b => setBoegen(prev => prev.map(x => x.id === b.id ? b : x))}
              onDeleted={() => {
                const rest = boegen.filter(x => x.id !== aktiv.id);
                setBoegen(rest);
                setGewaehlt(rest[0]?.id ?? null);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
