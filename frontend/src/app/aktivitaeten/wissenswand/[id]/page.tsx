"use client";
/** Startseite einer Wissenswand: die Wand als Vorschau, Sitzungen und »Neue Sitzung«. */
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { type Scope, scopeBody } from "@/components/ScopeSelect";
import { CaputhSitzungen } from "@/components/caputh/CaputhSitzungen";
import { useAuth } from "@/contexts/AuthContext";
import { SimKopf } from "@/components/SimKopf";
import { WandBrett } from "@/components/wissenswand/WandBrett";
import type { WandSpalte } from "@/lib/wissenswand/raster";

export default function WissenswandStartPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { auth } = useAuth();
  const quizId = Number(id);
  const { data: wand, isLoading } = useQuery({ queryKey: ["caputh", quizId], queryFn: () => api.capuths.get(quizId) });
  const [teamMode, setTeamMode] = useState(false);
  const [startet, setStartet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function starten(scope: Scope) {
    if (!scope || !wand) return;
    setStartet(true);
    setFehler(null);
    try {
      const s = await api.capuths.createSession(quizId, scopeBody(scope), wand.max_points, teamMode);
      router.push(`/aktivitaeten/wissenswand/host/${s.join_code}`);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Starten");
      setStartet(false);
    }
  }

  if (auth?.role !== "teacher" && auth?.role !== "admin") return <div className="p-8 text-muted">Nur für Lehrkräfte.</div>;
  if (isLoading) return <p className="p-6 text-muted">Wird geladen…</p>;
  if (!wand) return <p className="p-6 text-bad">Wissenswand nicht gefunden.</p>;

  // Vorschau aus den Fragen bauen (wie die Wand im Spiel, alles ungespielt)
  const kategorien: WandSpalte[] = [];
  for (const q of wand.questions) {
    if (!q.wand) continue;
    let k = kategorien.find(x => x.name === q.wand!.kategorie);
    if (!k) kategorien.push(k = { name: q.wand.kategorie, felder: [] });
    k.felder.push({ question_id: q.id, wert: q.wand.wert, gespielt: false });
  }
  for (const k of kategorien) k.felder.sort((a, b) => a.wert - b.wert);
  const joker = wand.questions.filter(q => q.wand?.joker).length;

  return (
    <div className="p-6 max-w-seite mx-auto w-full flex flex-col gap-5">
      <Link href="/aktivitaeten/wissenswand" className="text-sm text-muted hover:text-fg">← Wissenswand-Bibliothek</Link>
      <SimKopf titel={`🧱 ${wand.title}`}>
        {wand.description ?? `${wand.question_count} Felder`}{joker > 0 && ` · ${joker} Joker versteckt`} · Standard-Zeit {wand.time_limit_default} s
      </SimKopf>
      <WandBrett kategorien={kategorien} className="max-w-4xl" />
      <CaputhSitzungen quizId={quizId} basis="/aktivitaeten/wissenswand" neu={{
        onStart: starten, laeuft: startet, label: "Sitzung erstellen & Wand öffnen",
        hinweis: sc => <>
          {sc?.kind === "group" && "Klassenübergreifend: jede beteiligte Klasse bekommt Punkte nach ihrer eigenen Trefferquote. "}
          {fehler && <span className="text-bad">{fehler}</span>}
        </>,
        extra: (
          <label className="flex items-center gap-2 cursor-pointer text-sm w-fit">
            <input type="checkbox" checked={teamMode} onChange={e => setTeamMode(e.target.checked)} />
            Team-Modus (Lernende wählen beim Beitreten ein Team, die Wand zählt je Team)
          </label>
        ),
      }} />
    </div>
  );
}
