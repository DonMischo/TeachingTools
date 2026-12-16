"use client";
/**
 * CSV-Importe der Benutzerverwaltung: Lehrkräfte und Schüler:innen, je mit
 * Vorschau (Diff) vor dem Übernehmen. Unverändert aus app/admin/users
 * herausgelöst; die Seite zeigt sie in einer Schublade.
 */
import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type StudentPreviewResponse, type TeacherPreviewResponse } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import { ImportDiffTable, type Filter } from "@/components/admin/ImportDiffTable";
import { apiErr, Hint } from "./gemeinsam";

// Schüler-CSV: neue und geänderte Zeilen als Diff, dazu wer in den Klassen der
// Datei fehlt (zum Löschen ankreuzen). Gelesen werden nur Vorname, Nachname und
// Klasse; gespeichert wird vom Nachnamen nur die Abkürzung.
export function StudentImportSection() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [preview, setPreview] = useState<StudentPreviewResponse | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());   // Diff-Zeilen
  const [deleteIds, setDeleteIds] = useState<Set<number>>(new Set()); // fehlen in der Datei
  const [filter, setFilter] = useState<Filter>("all");
  const [applyResult, setApplyResult] = useState<{ applied: number; deleted: number; errors: string[] } | null>(null);

  function reset() { setPreview(null); setSelected(new Set()); setDeleteIds(new Set()); }

  const previewMut = useMutation({
    mutationFn: (file: File) => api.students.preview(file),
    onSuccess: (res) => {
      setPreview(res); setApplyResult(null); setFilter("all"); setDeleteIds(new Set());
      setSelected(new Set(res.diff.filter(r => r.action !== "unchanged").map(r => r.key)));
    },
    onError: (e) => toast(apiErr(e), "error"),
  });

  const applyMut = useMutation({
    mutationFn: () => {
      if (!preview) throw new Error("Keine Vorschau");
      const csv_data: Record<string, Record<string, string>> = {};
      for (const row of preview.diff) if (selected.has(row.key)) csv_data[row.key] = row.csv_data;
      return api.students.apply({ selected_keys: [...selected], csv_data, delete_ids: [...deleteIds] });
    },
    onSuccess: (res) => {
      setApplyResult(res); reset();
      qc.invalidateQueries({ queryKey: ["students"] });
      const msg = res.deleted > 0 ? `${res.applied} übernommen · ${res.deleted} gelöscht` : `${res.applied} Schüler aktualisiert`;
      toast(msg, res.errors.length ? "error" : "success");
    },
    onError: (e) => toast(apiErr(e), "error"),
  });

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) previewMut.mutate(file);
  }
  const toggleRow = useCallback((key: string) => {
    setSelected(prev => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  }, []);
  const toggleDelete = useCallback((id: number) => {
    setDeleteIds(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }, []);

  const visibleRows = preview?.diff.filter(r => filter === "all" ? true : r.action === filter) ?? [];
  const applyCount = selected.size + deleteIds.size;

  return (
    <section className="card p-5 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold text-sm">Schüler-CSV-Import</h2>
        <Hint text={"Jahresliste mit den Spalten Vorname, Nachname und Klasse. Gespeichert werden Vorname, der Anfangsbuchstabe des Nachnamens und die Klasse; alle anderen Spalten werden ignoriert. Neue Schüler kommen dazu, bestehende werden über den Jahrgangswechsel hinweg wiedererkannt, und wer in einer Klasse der Datei fehlt, kann zum Löschen angekreuzt werden. Trennzeichen: Komma, Semikolon oder Tab."} />
      </div>

      <div className="flex gap-3 items-center flex-wrap">
        <label className="btn-primary text-sm py-2 px-4 cursor-pointer">
          {previewMut.isPending ? "Analysiere…" : "📂 CSV auswählen & Vorschau laden"}
          <input type="file" accept=".csv,.tsv,text/csv" className="hidden" onChange={handleFileChange} disabled={previewMut.isPending} />
        </label>
      </div>
      {applyResult && (
        <div className={`text-sm rounded-lg p-3 ${applyResult.errors.length ? "bg-yellow-900/30 text-yellow-300" : "bg-green-900/30 text-green-300"}`}>
          <strong>{applyResult.applied} übernommen{applyResult.deleted > 0 ? `, ${applyResult.deleted} gelöscht` : ""}.</strong>
          {applyResult.errors.map((e, i) => <div key={i} className="text-xs mt-1 opacity-80">{e}</div>)}
        </div>
      )}

      {preview && (
        <div className="flex flex-col gap-3">
          <ImportDiffTable rows={visibleRows} filter={filter} setFilter={setFilter}
            selected={selected} setSelected={setSelected} toggleRow={toggleRow} newLabel="Neuer Schüler"
            summary={<>{preview.summary.new} neu · {preview.summary.update} geändert · {preview.summary.unchanged} unverändert · {preview.summary.absent} nicht in der Liste</>} />

          {preview.absent.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-red-300">Nicht in der Liste ({preview.absent.length})</h3>
                <span className="text-xs text-muted">— nur in Klassen der Datei; Häkchen zum Löschen setzen (standardmäßig aus).</span>
                <button onClick={() => setDeleteIds(new Set(preview.absent.map(a => a.id)))} className="text-xs underline opacity-70 hover:opacity-100">Alle</button>
                <button onClick={() => setDeleteIds(new Set())} className="text-xs underline opacity-70 hover:opacity-100">Keine</button>
              </div>
              <div className="overflow-x-auto max-h-[30vh] overflow-y-auto rounded-lg border border-red-900/40">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 bg-surface z-10">
                    <tr className="border-b border-line text-muted">
                      <th className="w-16 py-2 px-2 text-left">
                        <label className="inline-flex items-center gap-1 cursor-pointer" title="Alle zum Löschen auswählen">
                          <input type="checkbox" className="accent-red-500"
                            checked={deleteIds.size === preview.absent.length && preview.absent.length > 0}
                            ref={el => { if (el) el.indeterminate = deleteIds.size > 0 && deleteIds.size < preview.absent.length; }}
                            onChange={e => setDeleteIds(e.target.checked ? new Set(preview.absent.map(a => a.id)) : new Set())} />
                          Löschen
                        </label>
                      </th>
                      <th className="text-left py-2 px-2">Vorname</th>
                      <th className="text-left py-2 px-2">Nachname</th>
                      <th className="text-left py-2 px-2">Klasse</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.absent.map(a => (
                      <tr key={a.id} onClick={() => toggleDelete(a.id)}
                        className={`border-b border-line/40 cursor-pointer hover:bg-surface-hover ${deleteIds.has(a.id) ? "bg-red-900/20" : ""}`}>
                        <td className="py-1.5 px-2 text-center">
                          <input type="checkbox" checked={deleteIds.has(a.id)} onChange={() => toggleDelete(a.id)} onClick={e => e.stopPropagation()} className="accent-red-500" />
                        </td>
                        <td className="py-1.5 px-2 font-medium">{a.vorname}</td>
                        <td className="py-1.5 px-2">{a.nachname}</td>
                        <td className="py-1.5 px-2 font-mono">{a.klasse}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {deleteIds.size > 0 && <p className="text-xs text-red-300">{deleteIds.size} Schüler werden endgültig gelöscht.</p>}
            </div>
          )}

          <div className="flex items-center gap-4">
            <button onClick={() => applyMut.mutate()} disabled={applyMut.isPending || applyCount === 0} className="btn-primary text-sm py-2 px-5">
              {applyMut.isPending ? "Übernehme…" : `✓ ${selected.size} übernehmen${deleteIds.size ? ` · ${deleteIds.size} löschen` : ""}`}
            </button>
            <button onClick={reset} className="text-xs opacity-50 hover:opacity-80">Abbrechen</button>
          </div>
        </div>
      )}
    </section>
  );
}

// Lehrer-CSV: Diff gegen die Datenbank, ausgewählte Zeilen übernehmen. Löscht nie.
export function TeacherImportSection() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [preview, setPreview] = useState<TeacherPreviewResponse | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [applyResult, setApplyResult] = useState<{ applied: number; errors: string[] } | null>(null);

  const previewMut = useMutation({
    mutationFn: (file: File) => api.teachers.preview(file),
    onSuccess: (res) => {
      setPreview(res); setApplyResult(null);
      setSelected(new Set(res.diff.filter(r => r.action !== "unchanged").map(r => r.key)));
      setFilter("all");
    },
    onError: (e) => toast(apiErr(e), "error"),
  });
  const applyMut = useMutation({
    mutationFn: () => {
      if (!preview) throw new Error("Keine Vorschau");
      const csvDataMap: Record<string, Record<string, string>> = {};
      for (const row of preview.diff) if (selected.has(row.key)) csvDataMap[row.key] = row.csv_data;
      return api.teachers.apply([...selected], csvDataMap);
    },
    onSuccess: (res) => {
      setApplyResult(res); setPreview(null); setSelected(new Set());
      qc.invalidateQueries({ queryKey: ["teachers"] });
      toast(`${res.applied} Lehrkräfte importiert`, res.errors.length ? "error" : "success");
    },
    onError: (e) => toast(apiErr(e), "error"),
  });
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) previewMut.mutate(file);
  }
  const toggleRow = useCallback((key: string) => {
    setSelected(prev => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  }, []);
  const visibleRows = preview?.diff.filter(r => filter === "all" ? true : r.action === filter) ?? [];

  return (
    <section className="card p-5 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold text-sm">Lehrer-CSV-Import</h2>
        <Hint text={"Spalten: # (Nummer), Nachname, Vorname, E-Mail, Klasse, Rolle. Pflichtfelder: Nachname, Vorname. Nummer wird als stabiler Abgleichschlüssel genutzt, sonst der Name. Klasse leer oder eine bestehende Klasse (dann Klassenleitung). Rolle 'Lehrer' oder 'SPF'. Trennzeichen: Komma, Semikolon oder Tab. Bestehende Lehrkräfte werden nicht gelöscht."} />
      </div>
      <div className="flex gap-3 items-center flex-wrap">
        <label className="btn-primary text-sm py-2 px-4 cursor-pointer">
          {previewMut.isPending ? "Analysiere…" : "📂 CSV auswählen & Vorschau laden"}
          <input type="file" accept=".csv,.tsv,text/csv" className="hidden" onChange={handleFileChange} disabled={previewMut.isPending} />
        </label>
      </div>
      {applyResult && (
        <div className={`text-sm rounded-lg p-3 ${applyResult.errors.length ? "bg-yellow-900/30 text-yellow-300" : "bg-green-900/30 text-green-300"}`}>
          <strong>{applyResult.applied} Lehrkräfte importiert.</strong>
          {applyResult.errors.map((e, i) => <div key={i} className="text-xs mt-1 opacity-80">{e}</div>)}
        </div>
      )}
      {preview && (
        <div className="flex flex-col gap-3">
          <ImportDiffTable rows={visibleRows} filter={filter} setFilter={setFilter}
            selected={selected} setSelected={setSelected} toggleRow={toggleRow} newLabel="Neue Lehrkraft"
            extra={{ header: "Rolle", cell: r => r.csv_data.role || "Lehrer" }}
            summary={<>{preview.summary.new} neu · {preview.summary.update} geändert · {preview.summary.unchanged} unverändert</>} />
          <div className="flex items-center gap-4">
            <button onClick={() => applyMut.mutate()} disabled={applyMut.isPending || selected.size === 0} className="btn-primary text-sm py-2 px-5">
              {applyMut.isPending ? "Übernehme…" : `✓ ${selected.size} Änderung${selected.size !== 1 ? "en" : ""} übernehmen`}
            </button>
            <button onClick={() => { setPreview(null); setSelected(new Set()); }} className="text-xs opacity-50 hover:opacity-80">Abbrechen</button>
          </div>
        </div>
      )}
    </section>
  );
}
