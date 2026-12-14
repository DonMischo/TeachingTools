"use client";
import { useRef, useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, QuizOut } from "@/lib/api";
import { CaputhSitzungen } from "@/components/caputh/CaputhSitzungen";
import { useAuth } from "@/contexts/AuthContext";
import { useAvailability } from "@/hooks/useAvailability";
import { UploadErrorDialog } from "@/components/UploadErrorDialog";
import { parseUploadError, UploadError } from "@/lib/uploadError";
import { VorlageDialog, vorlageSpeichern } from "@/components/vorlagen/VorlageDialog";
import { VorlagenEditor } from "@/components/vorlagen/VorlagenEditor";
import { CaputhForm, type CaputhJson } from "@/components/vorlagen/CaputhForm";
import { useToast } from "@/contexts/ToastContext";

const QUIZ_TYPE_LABELS: Record<string, string> = {
  classic: "Klassisch",
  tue: "TÜ",
  test: "Test",
  assignment: "Aufgabe",
  competition: "Wettbewerb",
  custom: "Benutzerdefiniert",
};

const QUIZ_TYPE_COLORS: Record<string, string> = {
  classic:     "bg-blue-500/15 text-blue-400 border-blue-500/30",
  tue:         "bg-green-500/15 text-green-400 border-green-500/30",
  test:        "bg-orange-500/15 text-orange-400 border-orange-500/30",
  assignment:  "bg-purple-500/15 text-purple-400 border-purple-500/30",
  competition: "bg-yellow-500/15 text-yellow-500 border-yellow-500/30",
  custom:      "bg-surface-hover text-muted border-line",
};

const ALL_TYPE_KEYS = ["classic", "tue", "test", "assignment", "competition", "custom"];
const GRADES = [5, 6, 7, 8, 9, 10];

export default function CaputhsPage() {
  const qc = useQueryClient();
  const { auth } = useAuth();
  const { can } = useAvailability();
  const [showVorlage, setShowVorlage] = useState(false);
  const { data: alle = [], isLoading } = useQuery({
    queryKey: ["capuths"],
    queryFn: api.capuths.list,
  });
  // Wissenswände haben ihre eigene Bibliothek (/aktivitaeten/wissenswand)
  const capuths = useMemo(() => alle.filter(q => q.quiz_type !== "wissenswand"), [alle]);

  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<UploadError | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [gradeFilter, setGradeFilter] = useState<number | null>(null);
  const [activeTags, setActiveTags] = useState<Set<string>>(new Set());

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.capuths.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["capuths"] }),
  });

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const created = await api.capuths.upload(file);
      qc.invalidateQueries({ queryKey: ["capuths"] });
      if (created.warning) setError(`⚠️ ${created.warning}`);
      router.push(`/aktivitaeten/caputh/${created.id}`);
    } catch (err: unknown) {
      setUploadError(parseUploadError(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function toggleTag(tag: string) {
    setActiveTags(prev => {
      const next = new Set(prev);
      next.has(tag) ? next.delete(tag) : next.add(tag);
      return next;
    });
  }

  // Collect all unique tags across all quizzes
  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const q of capuths) for (const t of q.tags) set.add(t);
    return Array.from(set).sort();
  }, [capuths]);

  // Type counts (for badges)
  const typeCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const q of capuths) m[q.quiz_type] = (m[q.quiz_type] ?? 0) + 1;
    return m;
  }, [capuths]);

  // Grade counts
  const gradeCounts = useMemo(() => {
    const m: Record<number, number> = {};
    for (const q of capuths) for (const g of q.grades) m[g] = (m[g] ?? 0) + 1;
    return m;
  }, [capuths]);

  const filtered = useMemo(() => capuths.filter(q => {
    if (typeFilter && q.quiz_type !== typeFilter) return false;
    if (gradeFilter != null && !q.grades.includes(gradeFilter)) return false;
    if (activeTags.size > 0 && !q.tags.some(t => activeTags.has(t))) return false;
    return true;
  }), [capuths, typeFilter, gradeFilter, activeTags]);

  const hasFilters = typeFilter || gradeFilter != null || activeTags.size > 0;

  if (!auth) {
    return <div className="p-8 text-muted">Bitte einloggen.</div>;
  }
  const isTeacher = auth.role === "teacher" || auth.role === "admin";

  return (
    <div className="p-6 max-w-seite mx-auto w-full">
      <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <div>
          <Link href="/aktivitaeten" className="text-sm text-muted hover:text-fg">← Aktivitäten</Link>
          <h1 className="text-2xl font-bold mt-1">Caputh-Bibliothek</h1>
        </div>
        <div className="flex gap-2 flex-wrap justify-end">
          {isTeacher && (
            <Link href="/aktivitaeten/caputh/gruppenauswertung"
              className="px-3 py-1.5 text-sm border border-accent text-accent rounded-lg hover:bg-accent/10 transition-colors">
              📊 Gruppenauswertung
            </Link>
          )}
          {isTeacher && (
            <button onClick={() => setShowVorlage(true)} title="JSON-Vorlage mit KI-Anleitung: Fragetypen und Werkzeuge wählen"
              className="px-3 py-1.5 text-sm border border-line rounded-lg text-muted hover:border-muted transition-colors">
              📄 Vorlage
            </button>
          )}
          {auth && can("caputh", "upload") && (
            <label className="btn-primary px-3 py-1.5 text-sm cursor-pointer">
              {uploading ? "Hochladen…" : "+ Hochladen"}
              <input ref={fileRef} type="file" accept=".json,.zip" className="hidden"
                onChange={handleUpload} disabled={uploading} />
            </label>
          )}
        </div>
      </div>

      {showVorlage && (
        <VorlageDialog titel="Caputh-Vorlage für die KI"
          immer="Auswahl-, Wahr/Falsch-, Umfrage- und Sortierfragen, Bilder, Formeln, Punkte und Zeiten."
          optionen={api.capuths.templateOptionen} onClose={() => setShowVorlage(false)}
          onDownload={async a => { setShowVorlage(false); vorlageSpeichern(await api.capuths.template(a), "caputh_vorlage.json"); }} />
      )}

      {error && (
        <p className="mb-4 p-3 bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg text-sm">{error}</p>
      )}

      {/* Filters */}
      <div className="space-y-3 mb-5">
        {/* Type filter */}
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTypeFilter(null)}
            className={`chip ${
              !typeFilter ? "chip-on" : ""
            }`}>
            Alle Typen <span className="opacity-60">{capuths.length}</span>
          </button>
          {ALL_TYPE_KEYS.filter(t => typeCounts[t]).map(t => (
            <button key={t} onClick={() => setTypeFilter(typeFilter === t ? null : t)}
              className={`chip ${
                typeFilter === t ? "chip-on" : ""
              }`}>
              {QUIZ_TYPE_LABELS[t]} <span className="opacity-60">{typeCounts[t]}</span>
            </button>
          ))}
        </div>

        {/* Grade filter */}
        {Object.keys(gradeCounts).length > 0 && (
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs text-muted mr-1">Klasse:</span>
            <button onClick={() => setGradeFilter(null)}
              className={`chip ${
                gradeFilter == null ? "chip-on" : ""
              }`}>
              Alle
            </button>
            {GRADES.filter(g => gradeCounts[g]).map(g => (
              <button key={g} onClick={() => setGradeFilter(gradeFilter === g ? null : g)}
                className={`chip ${
                  gradeFilter === g ? "chip-on" : ""
                }`}>
                {g}. Klasse <span className="opacity-60">{gradeCounts[g]}</span>
              </button>
            ))}
          </div>
        )}

        {/* Tag filter */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs text-muted mr-1">Tags:</span>
            {allTags.map(tag => (
              <button key={tag} onClick={() => toggleTag(tag)}
                className={`chip px-2.5 ${
                  activeTags.has(tag) ? "chip-on" : ""
                }`}>
                {tag}
              </button>
            ))}
          </div>
        )}

        {hasFilters && (
          <button onClick={() => { setTypeFilter(null); setGradeFilter(null); setActiveTags(new Set()); }}
            className="text-xs text-muted hover:text-fg transition-colors">
            × Filter zurücksetzen
          </button>
        )}
      </div>

      {isLoading ? (
        <p className="text-muted">Wird geladen…</p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted">
          <p className="text-4xl mb-2">📋</p>
          <p>{hasFilters ? "Keine Capuths für diese Filter." : "Noch keine Capuths vorhanden."}</p>
          {!hasFilters && <p className="text-sm mt-1">Lade eine JSON- oder ZIP-Datei hoch.</p>}
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((q) => (
            <QuizCard key={q.id} quiz={q} canDelete={isTeacher}
              onDelete={() => deleteMutation.mutate(q.id)}
              activeTagFilter={activeTags} onTagClick={toggleTag} />
          ))}
        </ul>
      )}

      <UploadErrorDialog error={uploadError} onClose={() => setUploadError(null)} />
    </div>
  );
}

function QuizCard({
  quiz, canDelete, onDelete, activeTagFilter, onTagClick,
}: {
  quiz: QuizOut;
  canDelete: boolean;
  onDelete: () => void;
  activeTagFilter: Set<string>;
  onTagClick: (t: string) => void;
}) {
  // Standardmaessig offen: die Sitzungen sind der Grund, warum man hier ist.
  const [sessionsOpen, setSessionsOpen] = useState(true);
  const [bearbeiten, setBearbeiten] = useState(0);
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: katalog } = useQuery({ queryKey: ["exitgame-katalog"], queryFn: api.exitgame.katalog, staleTime: Infinity, enabled: canDelete });
  const typeColor = QUIZ_TYPE_COLORS[quiz.quiz_type] ?? QUIZ_TYPE_COLORS.custom;
  const typeLabel = QUIZ_TYPE_LABELS[quiz.quiz_type] ?? quiz.quiz_type;

  return (
    <li className="p-4 border border-line bg-surface rounded-xl hover:border-muted transition-colors">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <p className="font-semibold truncate">{quiz.title}</p>
            <span className={`text-xs px-2 py-0.5 rounded-full border shrink-0 ${typeColor}`}>{typeLabel}</span>
            {quiz.grades.length > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full border border-line text-muted shrink-0">
                Kl. {quiz.grades.length === 1 ? quiz.grades[0] : `${Math.min(...quiz.grades)}–${Math.max(...quiz.grades)}`}
              </span>
            )}
          </div>
          {quiz.description && (
            <p className="text-sm text-muted truncate">{quiz.description}</p>
          )}
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <p className="text-xs text-muted">
              {quiz.question_count} Fragen · max. {quiz.max_points} Punkte
            </p>
            {quiz.tags.map(tag => (
              <button key={tag} onClick={() => onTagClick(tag)}
                className={`chip px-2 py-0.5 ${
                  activeTagFilter.has(tag)
                    ? "chip-on"
                    : ""
                }`}>
                {tag}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          {canDelete && (
            <button onClick={() => setSessionsOpen(v => !v)}
              className={`px-3 py-1.5 text-sm border rounded-lg transition-colors ${
                sessionsOpen
                  ? "border-accent text-accent"
                  : "border-line text-muted hover:border-muted"
              }`}>
              Sessions {sessionsOpen ? "▴" : "▾"}
            </button>
          )}
          {canDelete && (
            <button onClick={() => setBearbeiten(n => n + 1)}
              className="px-3 py-1.5 text-sm border border-line text-muted rounded-lg hover:border-accent hover:text-accent transition-colors">
              ✎ Bearbeiten
            </button>
          )}
          {canDelete && (
            <Link href={`/aktivitaeten/caputh/${quiz.id}`}
              className="btn-primary px-3 py-1.5 text-sm">
              Starten
            </Link>
          )}
          {canDelete && (
            <button onClick={onDelete}
              className="px-3 py-1.5 text-sm border border-red-400/30 text-red-400 rounded-lg hover:bg-red-400/10 transition-colors">
              Löschen
            </button>
          )}
        </div>
      </div>
      {canDelete && (
        // Bearbeiten gehört zum Quiz, nicht zum Starten einer Sitzung (wie im TaskCrawler)
        <div className="mt-2 empty:hidden">
          <VorlagenEditor
            title="Caputh bearbeiten"
            oeffnen={bearbeiten}
            load={() => api.capuths.exportJson(quiz.id) as Promise<CaputhJson>}
            render={(v, set) => <CaputhForm value={v} onChange={set} katalog={katalog} upload={file => api.capuths.uploadAsset(quiz.id, file)} />}
            save={data => api.capuths.update(quiz.id, data)}
            fileName={`caputh_${quiz.id}.json`}
            onSaved={r => {
              qc.invalidateQueries({ queryKey: ["caputh", quiz.id] });
              qc.invalidateQueries({ queryKey: ["capuths"] });
              toast(r.warning ?? "Gespeichert", r.warning ? "error" : "success");
            }}
          />
        </div>
      )}
      {sessionsOpen && <div className="mt-3"><CaputhSitzungen quizId={quiz.id} /></div>}
    </li>
  );
}
