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
import { ImportDiffTable, FIELD_LABELS, type Filter } from "@/components/admin/ImportDiffTable";
import { apiErr, Hint } from "./gemeinsam";

const STATUS_LABEL: Record<string, string> = { matched: "TREFFER", ambiguous: "MEHRDEUTIG", unmatched: "KEIN TREFFER" };
const STATUS_COLOR: Record<string, string> = {
  matched: "bg-green-900/40 text-green-300",
  ambiguous: "bg-yellow-900/40 text-yellow-300",
  unmatched: "bg-red-900/30 text-red-300",
};

type EnrichChoice = { include: boolean; chosenId: number | null; take: Set<string> };

// Student CSV import. Two modes: "roster" (year list — new/changed diff plus
// students absent from the file, with per-student delete checkboxes) and
// "enrichment" (fuzzy-match existing students by name and add only extra fields,
// with a picker for ambiguous names and keep-DB/CSV toggles for known-field
// conflicts). Writes via /api/students/apply.
export function StudentImportSection() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const now = new Date();
  const currentSchoolYear = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1; // Stichtag 1. August
  const [mode, setMode] = useState<"roster" | "enrichment">("roster");
  const [listYear, setListYear] = useState(currentSchoolYear);
  const [preview, setPreview] = useState<StudentPreviewResponse | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());   // roster diff keys
  const [deleteIds, setDeleteIds] = useState<Set<number>>(new Set()); // roster absent
  const [enrich, setEnrich] = useState<Record<string, EnrichChoice>>({}); // enrichment, by key
  const [filter, setFilter] = useState<Filter>("all");
  const [applyResult, setApplyResult] = useState<{ applied: number; deleted: number; errors: string[] } | null>(null);

  function reset() { setPreview(null); setSelected(new Set()); setDeleteIds(new Set()); setEnrich({}); }

  const previewMut = useMutation({
    mutationFn: (file: File) => api.students.preview(file, mode, listYear),
    onSuccess: (res) => {
      setPreview(res); setApplyResult(null); setFilter("all"); setDeleteIds(new Set());
      if (res.mode === "roster") {
        setSelected(new Set(res.diff.filter(r => r.action !== "unchanged").map(r => r.key)));
        setEnrich({});
      } else {
        setSelected(new Set());
        const init: Record<string, EnrichChoice> = {};
        for (const r of res.enrich) {
          init[r.key] = { include: r.status === "matched", chosenId: r.match?.id ?? null, take: new Set() };
        }
        setEnrich(init);
      }
    },
    onError: (e: any) => toast(apiErr(e), "error"),
  });

  const applyMut = useMutation({
    mutationFn: () => {
      if (!preview) throw new Error("Keine Vorschau");
      if (preview.mode === "roster") {
        const csv_data: Record<string, Record<string, string>> = {};
        for (const row of preview.diff) if (selected.has(row.key)) csv_data[row.key] = row.csv_data;
        return api.students.apply({ mode: "roster", selected_keys: [...selected], csv_data, delete_ids: [...deleteIds] });
      }
      const csv_data: Record<string, Record<string, string>> = {};
      const resolutions = [];
      for (const row of preview.enrich) {
        const c = enrich[row.key];
        if (!c?.include || c.chosenId == null) continue;
        csv_data[row.key] = row.csv_data;
        resolutions.push({ key: row.key, student_id: c.chosenId, take_fields: [...c.take] });
      }
      return api.students.apply({ mode: "enrichment", resolutions, csv_data });
    },
    onSuccess: (res) => {
      setApplyResult(res); reset();
      qc.invalidateQueries({ queryKey: ["students"] });
      const msg = res.deleted > 0 ? `${res.applied} übernommen · ${res.deleted} gelöscht` : `${res.applied} Schüler aktualisiert`;
      toast(msg, res.errors.length ? "error" : "success");
    },
    onError: (e: any) => toast(apiErr(e), "error"),
  });

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) previewMut.mutate(file);
  }
  const toggleRow = useCallback((key: string) => {
    setSelected(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  }, []);
  const toggleDelete = useCallback((id: number) => {
    setDeleteIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }, []);
  const patchEnrich = useCallback((key: string, patch: Partial<EnrichChoice>) => {
    setEnrich(prev => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  }, []);

  const visibleRows = preview?.diff.filter(r => filter === "all" ? true : r.action === filter) ?? [];
  const applyCount = preview?.mode === "roster"
    ? selected.size + deleteIds.size
    : Object.values(enrich).filter(c => c.include && c.chosenId != null).length;

  return (
    <section className="card p-5 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold text-sm">Schüler-CSV-Import</h2>
        <Hint text={"Zwei Modi. — JAHRESLISTE: Spalten Nachname, Vorname, Klasse, Geschlecht, Geburtsdatum (Pflicht: Nachname, Klasse). Fügt neue Schüler hinzu, aktualisiert bestehende (Abgleich über Name + Klasse bzw. AK-Code über den Jahrgangswechsel hinweg) und zeigt Schüler der enthaltenen Klassen, die NICHT in der Liste stehen, zum optionalen Löschen. — ZUSATZFELDER: beliebige Liste mit Extra-Spalten (z. B. Benutzername, Passwort). Findet bestehende Schüler über den Namen — ein Vorname genügt, Reihenfolge Vorname/Nachname wird automatisch erkannt, fehlende oder veraltete Klasse ist ok. Wähle das Schuljahr der Liste, damit eine veraltete Klasse dem heutigen Jahrgang zugeordnet werden kann. Es werden NUR die Zusatzspalten übernommen; Name und Klasse bleiben unverändert. Bei mehrdeutigen Namen bzw. abweichenden Feldern kannst du je Zeile entscheiden. — Trennzeichen: Komma, Semikolon oder Tab."} />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted">Modus</span>
        <div className="flex gap-2 flex-wrap">
          {([["roster", "📋 Jahresliste"], ["enrichment", "➕ Zusatzfelder"]] as const).map(([m, label]) => (
            <button key={m} onClick={() => { setMode(m); reset(); }}
              className={`text-sm px-4 py-2 rounded-full border transition-colors ${
                mode === m ? "bg-accent text-accent-fg border-transparent" : "border-line hover:border-accent"
              }`}>
              {label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted mt-1">
          {mode === "roster"
            ? "Standard-Klassenliste: hinzufügen, aktualisieren, fehlende zum Löschen markieren."
            : "Zusatzspalten zu bestehenden Schülern ergänzen — Name & Klasse werden nicht verändert."}
        </p>
        {mode === "enrichment" && (
          <label className="flex items-center gap-2 text-xs text-muted mt-1">
            Schuljahr der Liste
            <select className="input text-xs py-1" value={listYear} onChange={e => setListYear(Number(e.target.value))}>
              {[0, 1, 2].map(off => {
                const y = currentSchoolYear - off;
                return <option key={y} value={y}>{y}/{y + 1}{off === 0 ? " (aktuell)" : ""}</option>;
              })}
            </select>
            <Hint text={"Auf welches Schuljahr sich die Klasse-Spalte bezieht. Eine veraltete Klasse (z. B. aus einem Vorjahr) wird darüber automatisch dem heutigen Jahrgang zugeordnet und bei mehrdeutigen Namen zur Unterscheidung genutzt."} />
          </label>
        )}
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

      {preview?.mode === "roster" && (
        <div className="flex flex-col gap-3">
          <ImportDiffTable rows={visibleRows} filter={filter} setFilter={setFilter}
            selected={selected} setSelected={setSelected} toggleRow={toggleRow} newLabel="Neuer Schüler"
            summary={<>
              {preview.summary.new} neu · {preview.summary.update} geändert · {preview.summary.unchanged} unverändert · {preview.summary.absent} nicht in der Liste
              {preview.extra_columns.length > 0 && <> · Zusatzfelder: {preview.extra_columns.join(", ")}</>}
            </>} />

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
                      <th className="text-left py-2 px-2">Nachname</th>
                      <th className="text-left py-2 px-2">Vorname</th>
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
                        <td className="py-1.5 px-2 font-medium">{a.nachname}</td>
                        <td className="py-1.5 px-2">{a.vorname}</td>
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

      {preview?.mode === "enrichment" && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted">
            {preview.summary.matched} Treffer · {preview.summary.ambiguous} mehrdeutig · {preview.summary.unmatched} kein Treffer
            {preview.extra_columns.length > 0 && <> · Zusatzfelder: {preview.extra_columns.join(", ")}</>}
          </p>
          {preview.names_swapped && (
            <p className="text-xs text-orange-300 bg-orange-900/20 rounded-sm px-2 py-1">
              ↔ Spaltenreihenfolge erkannt: Nachname &amp; Vorname waren vertauscht und wurden automatisch korrekt zugeordnet.
            </p>
          )}
          <div className="overflow-x-auto max-h-[55vh] overflow-y-auto rounded-lg border border-line">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 bg-surface z-10">
                <tr className="border-b border-line text-muted">
                  <th className="w-8 py-2 px-2"></th>
                  <th className="text-left py-2 px-2 w-28">Status</th>
                  <th className="text-left py-2 px-2">CSV-Zeile</th>
                  <th className="text-left py-2 px-2">Schüler</th>
                  <th className="text-left py-2 px-2">Zusatzfelder / Konflikte</th>
                </tr>
              </thead>
              <tbody>
                {preview.enrich.map((row) => {
                  const c = enrich[row.key];
                  const selectable = row.status !== "unmatched";
                  return (
                    <tr key={row.key} className={`border-b border-line/40 align-top ${c?.include ? "bg-accent/5" : ""} ${row.status === "unmatched" ? "opacity-50" : ""}`}>
                      <td className="py-1.5 px-2 text-center">
                        <input type="checkbox" disabled={!selectable} checked={!!c?.include}
                          onChange={() => patchEnrich(row.key, { include: !c?.include })} className="accent-accent" />
                      </td>
                      <td className="py-1.5 px-2">
                        <span className={`inline-block rounded-sm px-1.5 py-0.5 font-mono font-bold text-[10px] ${STATUS_COLOR[row.status]}`}>{STATUS_LABEL[row.status]}</span>
                      </td>
                      <td className="py-1.5 px-2">
                        <span className="font-medium">{row.csv_data.nachname}</span>{row.csv_data.vorname ? `, ${row.csv_data.vorname}` : ""}
                        {row.csv_data.klasse ? <span className="font-mono opacity-60"> · {row.csv_data.klasse}</span> : null}
                      </td>
                      <td className="py-1.5 px-2">
                        {row.status === "matched" && row.match && (
                          <span>
                            {row.match.nachname}, {row.match.vorname} <span className="font-mono opacity-60">({row.match.klasse})</span>
                            {row.outdated && <span className="ml-1 inline-block rounded-sm px-1.5 py-0.5 font-mono font-bold text-[10px] bg-orange-900/40 text-orange-300" title={`Liste nennt Klasse ${row.csv_data.klasse}`}>KLASSE VERALTET</span>}
                          </span>
                        )}
                        {row.status === "ambiguous" && (
                          <select className="input text-xs py-1" value={c?.chosenId ?? ""}
                            onChange={e => { const id = e.target.value ? Number(e.target.value) : null; patchEnrich(row.key, { chosenId: id, include: id != null }); }}>
                            <option value="">— Schüler wählen —</option>
                            {row.candidates.map(cd => (
                              <option key={cd.id} value={cd.id}>{cd.nachname}, {cd.vorname} ({cd.klasse})</option>
                            ))}
                          </select>
                        )}
                        {row.status === "unmatched" && <span className="italic opacity-60">nicht gefunden — übersprungen</span>}
                      </td>
                      <td className="py-1.5 px-2">
                        <div className="flex flex-wrap gap-1 items-center">
                          {Object.entries(row.extra_writes).map(([k, v]) => (
                            <span key={k} className="inline-flex items-center gap-1 text-xs bg-page rounded-sm px-1.5 py-0.5">
                              <span className="text-muted">{k}:</span><span className="text-accent">{v}</span>
                            </span>
                          ))}
                          {row.conflicts.map(cf => {
                            const takeCsv = c?.take.has(cf.field);
                            return (
                              <span key={cf.field} className="inline-flex items-center gap-1 text-xs bg-yellow-900/20 rounded-sm px-1.5 py-0.5">
                                <span className="text-yellow-300">{FIELD_LABELS[cf.field] ?? cf.field}:</span>
                                <button onClick={() => patchEnrich(row.key, { take: setWithout(c!.take, cf.field) })}
                                  className={`px-1 rounded-sm ${!takeCsv ? "bg-accent text-accent-fg" : "opacity-60"}`} title="DB behalten">{cf.db_val || "(leer)"}</button>
                                <span>→</span>
                                <button onClick={() => patchEnrich(row.key, { take: setWith(c!.take, cf.field) })}
                                  className={`px-1 rounded-sm ${takeCsv ? "bg-accent text-accent-fg" : "opacity-60"}`} title="CSV übernehmen">{cf.csv_val || "(leer)"}</button>
                              </span>
                            );
                          })}
                          {Object.keys(row.extra_writes).length === 0 && row.conflicts.length === 0 && row.status === "matched" && (
                            <span className="opacity-30">keine neuen Felder</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => applyMut.mutate()} disabled={applyMut.isPending || applyCount === 0} className="btn-primary text-sm py-2 px-5">
              {applyMut.isPending ? "Übernehme…" : `✓ ${applyCount} Schüler ergänzen`}
            </button>
            <button onClick={reset} className="text-xs opacity-50 hover:opacity-80">Abbrechen</button>
          </div>
        </div>
      )}
    </section>
  );
}

// Immutable Set helpers for conflict field selection.
function setWith(s: Set<string>, v: string): Set<string> { const n = new Set(s); n.add(v); return n; }
function setWithout(s: Set<string>, v: string): Set<string> { const n = new Set(s); n.delete(v); return n; }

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
