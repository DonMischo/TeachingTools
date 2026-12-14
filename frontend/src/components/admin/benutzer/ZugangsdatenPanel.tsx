"use client";
/**
 * Zugangsdaten in einem Rutsch: für alle Schüler:innen bzw. Lehrkräfte ohne
 * Zugang erzeugen, die Schülerliste als CSV laden und importierte
 * Zusatzfelder verwalten.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type StudentCredentialRow, type TeacherCredentialRow } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import type { Zugang } from "@/lib/benutzer/zugaenge";
import { Abschnitt, apiErr, Hint, ZugangsListe } from "./gemeinsam";

export function ZugangsdatenPanel({ darfSchueler, darfLehrkraefte }: { darfSchueler: boolean; darfLehrkraefte: boolean }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [studentCreds, setStudentCreds] = useState<StudentCredentialRow[] | null>(null);
  const [studentCredErrors, setStudentCredErrors] = useState<string[]>([]);
  const [teacherCreds, setTeacherCreds] = useState<TeacherCredentialRow[] | null>(null);
  const [usernameField, setUsernameField] = useState("");   // "" = nach unseren Regeln erzeugen
  const [passwordField, setPasswordField] = useState("");

  const { data: fieldKeys = [] } = useQuery<string[]>({
    queryKey: ["student-field-keys"], queryFn: api.students.fieldKeys, enabled: darfSchueler,
  });
  const deleteFieldMut = useMutation({
    mutationFn: (key: string) => api.students.deleteField(key),
    onSuccess: (res, key) => {
      if (usernameField === key) setUsernameField("");
      if (passwordField === key) setPasswordField("");
      qc.invalidateQueries({ queryKey: ["student-field-keys"] });
      qc.invalidateQueries({ queryKey: ["students"] });
      toast(`Feld „${key}" bei ${res.removed} Schüler:innen entfernt`, "success");
    },
    onError: (e) => toast(apiErr(e), "error"),
  });
  const studentGenMut = useMutation({
    mutationFn: () => api.students.generateCredentials({ username_field: usernameField || null, password_field: passwordField || null }),
    onSuccess: (res) => {
      setStudentCreds(res.rows); setStudentCredErrors(res.errors);
      qc.invalidateQueries({ queryKey: ["students"] });
      if (res.errors.length) toast(`${res.errors.length} Benutzername(n) übersprungen (Konflikt)`, "error");
      else toast(`Zugangsdaten für ${res.rows.length} Schüler:innen`, "success");
    },
    onError: (e) => toast(apiErr(e), "error"),
  });
  const teacherGenMut = useMutation({
    mutationFn: api.teachers.generateCredentials,
    onSuccess: (rows) => { setTeacherCreds(rows); qc.invalidateQueries({ queryKey: ["teachers"] }); },
    onError: (e) => toast(apiErr(e), "error"),
  });

  async function downloadStudentCsv() {
    const r = await api.students.downloadCredentials();
    if (!r.ok) {
      toast(r.status === 403
        ? "Dafür braucht dein Konto Zwei-Faktor (Konto → Zwei-Faktor)."
        : "Download fehlgeschlagen.", "error");
      return;
    }
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "zugangsdaten.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  const schuelerZugaenge: Zugang[] = (studentCreds ?? []).map(r => ({
    name: r.nachname ? `${r.nachname}, ${r.vorname}` : r.vorname, klasse: r.klasse, username: r.username, password: r.password,
  }));
  const lehrerZugaenge: Zugang[] = (teacherCreds ?? []).map(r => ({
    typ: r.role === "admin" ? "Admin" : "Lehrkraft", name: `${r.last_name}, ${r.first_name}`, username: r.username, password: r.password,
  }));

  return (
    <div className="flex flex-col gap-4">
      {darfSchueler && (
        <Abschnitt titel="Schüler:innen"
          hinweis={"Erzeugt Benutzernamen und Passwörter für alle Schüler:innen ohne Zugang. Standard-Passwörter bestehen aus Eigenschaft + Tier + Zahl (z. B. KlugeOtter042). Du kannst stattdessen ein Zusatzfeld als Quelle wählen (z. B. Office-Benutzername / Passwort); ist das Feld bei jemandem leer, gelten die Standardregeln. Übernommene Passwörter werden verschlüsselt gespeichert. Doppelte Benutzernamen werden übersprungen und gemeldet."}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col"><span className="label">Benutzername aus</span>
              <select className="input" value={usernameField} onChange={e => setUsernameField(e.target.value)}>
                <option value="">Automatisch erzeugen</option>
                {fieldKeys.map(k => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
            <label className="flex flex-col"><span className="label">Passwort aus</span>
              <select className="input" value={passwordField} onChange={e => setPasswordField(e.target.value)}>
                <option value="">Automatisch erzeugen</option>
                {fieldKeys.map(k => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => studentGenMut.mutate()} disabled={studentGenMut.isPending} className="btn-primary text-sm">
              {studentGenMut.isPending ? "Erzeuge …" : "🔑 Fehlende Zugänge erzeugen"}
            </button>
            <button onClick={downloadStudentCsv} className="btn-secondary text-sm">⬇ Alle Zugänge (CSV)</button>
          </div>
          {studentCredErrors.length > 0 && (
            <div className="text-xs rounded-lg p-3 bg-yellow-900/30 text-yellow-300">
              <strong>{studentCredErrors.length} übersprungen:</strong>
              {studentCredErrors.map((e, i) => <div key={i} className="mt-1 opacity-80">{e}</div>)}
            </div>
          )}
          {studentCreds && <ZugangsListe zeilen={schuelerZugaenge} titel="Zugänge Schüler:innen" datei="zugaenge_schueler" />}

          {fieldKeys.length > 0 && (
            <div className="flex flex-col gap-1.5 border-t border-line pt-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted">Zusatzfelder</span>
                <Hint text={"Importierte Zusatzspalten. Klicke auf ×, um ein Feld bei allen Schüler:innen zu löschen (z. B. veraltete oder sensible Spalten)."} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {fieldKeys.map(k => (
                  <span key={k} className="inline-flex items-center gap-1 text-xs bg-page border border-line rounded-full pl-2.5 pr-1 py-0.5">
                    {k}
                    <button
                      onClick={() => { if (window.confirm(`Feld „${k}" bei allen Schüler:innen löschen? Das kann nicht rückgängig gemacht werden.`)) deleteFieldMut.mutate(k); }}
                      disabled={deleteFieldMut.isPending}
                      className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-bad/20 hover:text-bad disabled:opacity-40"
                      title={`Feld „${k}" löschen`} aria-label={`Feld ${k} löschen`}>×</button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </Abschnitt>
      )}

      {darfLehrkraefte && (
        <Abschnitt titel="Lehrkräfte"
          hinweis={"Erzeugt Benutzernamen und Passwörter für alle Lehrkräfte ohne Zugang. Einen Sammelexport aller Lehrer-Passwörter gibt es bewusst nicht; einzelne Passwörter siehst du in der Liste (»Passwort ansehen«, mit Zwei-Faktor-Code)."}>
          <div>
            <button onClick={() => teacherGenMut.mutate()} disabled={teacherGenMut.isPending} className="btn-primary text-sm">
              {teacherGenMut.isPending ? "Erzeuge …" : "🔑 Fehlende Zugänge erzeugen"}
            </button>
          </div>
          {teacherCreds && <ZugangsListe zeilen={lehrerZugaenge} titel="Zugänge Lehrkräfte" datei="zugaenge_lehrkraefte" />}
        </Abschnitt>
      )}
    </div>
  );
}
