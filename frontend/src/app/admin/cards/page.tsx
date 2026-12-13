"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { useRouter } from "next/navigation";
import { api, StudentCardData } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import { feldSchluessel, kartenDrucken, type Kartenfeld } from "@/lib/benutzer/karten";
import { FeldWahl, Schuelerkarte } from "@/components/admin/schuelerkarten/Schuelerkarte";

// Karte, Feldwahl und Druckseite teilt diese Seite mit »Kärtchen drucken«
// in der Benutzerverwaltung (components/admin/schuelerkarten, lib/benutzer/karten).

// ── List row ──────────────────────────────────────────────────────────────────

function StudentListRow({
  student,
  selected,
  onToggle,
  cardFields,
}: {
  student: StudentCardData;
  selected: boolean;
  onToggle: () => void;
  cardFields: Kartenfeld[];
}) {
  return (
    <tr
      onClick={onToggle}
      className={`border-b border-line/40 cursor-pointer transition-colors hover:bg-surface-hover ${selected ? "bg-accent/5" : ""}`}
    >
      <td className="py-2 px-3">
        <input type="checkbox" checked={selected} onChange={onToggle} onClick={e => e.stopPropagation()} className="accent-accent" />
      </td>
      <td className="py-2 px-3 font-medium">{student.nachname}</td>
      <td className="py-2 px-3">{student.vorname}</td>
      <td className="py-2 px-3 font-mono text-xs">{student.klasse}</td>
      {cardFields.map(f => (
        <td key={f.id} className="py-2 px-3 font-mono text-xs text-muted">
          {student.fields[f.dbKey] ?? "–"}
        </td>
      ))}
    </tr>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function StudentCardsPage() {
  const { auth } = useAuth();
  const router = useRouter();

  const [klasseFilter, setKlasseFilter] = useState("");
  const [view, setView] = useState<"cards" | "list">("cards");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [cardFields, setCardFields] = useState<Kartenfeld[]>([]);
  const { toast } = useToast();
  const [showFieldPanel, setShowFieldPanel] = useState(true);

  const { ready: aReady, isAdmin: aAdmin, has: aHas } = useAdminAccess();
  const allowed = aAdmin || aHas("students");
  useEffect(() => {
    if (aReady && !allowed) router.replace("/");
  }, [aReady, allowed, router]);

  const { data: students = [], isLoading } = useQuery<StudentCardData[]>({
    queryKey: ["student-card-data", klasseFilter],
    queryFn: () => api.students.cardData(klasseFilter || undefined),
    staleTime: 60_000,
  });

  // All distinct field keys across loaded students
  const availableKeys = useMemo(() => feldSchluessel(students), [students]);

  const classes = useMemo(() => [...new Set(students.map(s => s.klasse))].sort(), [students]);

  const displayStudents = useMemo(
    () => selected.size > 0 ? students.filter(s => selected.has(s.id)) : students,
    [students, selected]
  );

  const toggleStudent = useCallback((id: number) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  function selectAll() { setSelected(new Set(students.map(s => s.id))); }
  function selectNone() { setSelected(new Set()); }

  function handlePrint() {
    if (!kartenDrucken(displayStudents, cardFields, "Schülerkarten")) {
      toast("Pop-up blockiert: bitte Pop-ups für diese Seite erlauben.", "error");
    }
  }

  if (!auth || !aReady || !allowed) return null;

  return (
    <div className="flex flex-col gap-5 p-6 max-w-seite mx-auto w-full">
      {/* Header */}
      <div>
        <button onClick={() => router.push("/admin")} className="mb-2 text-sm text-muted hover:text-fg transition-colors">← Zurück</button>
        <h1 className="text-2xl font-black tracking-tight">🪪 Schülerkarten</h1>
        <p className="text-muted text-sm mt-1">Felder wählen · Karten auswählen · PDF drucken</p>
      </div>

      {/* Field builder panel */}
      <section className="card overflow-hidden">
        <button
          onClick={() => setShowFieldPanel(p => !p)}
          className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-surface-hover transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <span className="font-semibold text-sm">Kartenfelder</span>
            {cardFields.length > 0 ? (
              <span className="text-xs text-accent">
                {cardFields.map(f => f.alias || f.dbKey).join(" · ")}
              </span>
            ) : (
              <span className="text-xs text-muted">Keine Felder — nur Name &amp; Klasse</span>
            )}
          </div>
          <span className="text-muted text-xs">{showFieldPanel ? "▲" : "▼"}</span>
        </button>

        {showFieldPanel && (
          <div className="px-5 pb-5 pt-1 border-t border-line">
            <p className="text-xs text-muted mb-3">
              Wähle, welche Datenbankfelder auf der Karte erscheinen und wie sie beschriftet werden. Reihenfolge per ▲▼ anpassen.
            </p>
            <FeldWahl felder={cardFields} onChange={setCardFields} verfuegbar={availableKeys} />
          </div>
        )}
      </section>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-3 items-center">
        <select
          value={klasseFilter}
          onChange={e => { setKlasseFilter(e.target.value); setSelected(new Set()); }}
          className="input text-sm py-1.5 w-36"
        >
          <option value="">Alle Klassen</option>
          {classes.map(k => <option key={k} value={k}>{k}</option>)}
        </select>

        <div className="flex gap-2 text-xs items-center">
          <button onClick={selectAll} className="underline opacity-70 hover:opacity-100">Alle</button>
          <button onClick={selectNone} className="underline opacity-70 hover:opacity-100">Keine</button>
          {selected.size > 0 && (
            <span className="text-accent font-medium">{selected.size} ausgewählt</span>
          )}
        </div>

        <div className="flex-1" />

        {/* View toggle */}
        <div className="flex rounded-lg border border-line overflow-hidden">
          {(["cards", "list"] as const).map(v => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-1.5 text-sm transition-colors ${view === v ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}
            >
              {v === "cards" ? "⊞ Karten" : "≡ Liste"}
            </button>
          ))}
        </div>

        <button
          onClick={handlePrint}
          disabled={displayStudents.length === 0}
          className="btn-primary text-sm py-1.5 px-4"
        >
          🖨 PDF drucken {displayStudents.length > 0 && `(${displayStudents.length})`}
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="text-muted text-sm">Lade Schülerdaten…</div>
      ) : students.length === 0 ? (
        <div className="flex items-center justify-center h-40 border border-dashed border-line rounded-2xl text-muted text-sm">
          Keine Schüler gefunden. Erst CSV importieren.
        </div>
      ) : view === "cards" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {students.map(s => (
            <div
              key={s.id}
              onClick={() => toggleStudent(s.id)}
              className={`cursor-pointer transition-opacity rounded-xl ${selected.size === 0 || selected.has(s.id) ? "opacity-100" : "opacity-30"}`}
            >
              <Schuelerkarte karte={s} felder={cardFields} />
            </div>
          ))}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-muted text-xs">
                <th className="w-8 py-2 px-3" />
                <th className="text-left py-2 px-3">Nachname</th>
                <th className="text-left py-2 px-3">Vorname</th>
                <th className="text-left py-2 px-3">Klasse</th>
                {cardFields.map(f => (
                  <th key={f.id} className="text-left py-2 px-3">{f.alias || f.dbKey}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.map(s => (
                <StudentListRow
                  key={s.id}
                  student={s}
                  selected={selected.has(s.id)}
                  onToggle={() => toggleStudent(s.id)}
                  cardFields={cardFields}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {students.length > 0 && selected.size === 0 && (
        <p className="text-xs text-muted text-center">
          Karte anklicken zum Auswählen · ohne Auswahl werden alle {students.length} Karten gedruckt
        </p>
      )}
    </div>
  );
}
