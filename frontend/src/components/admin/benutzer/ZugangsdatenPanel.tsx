"use client";
/**
 * Zugangsdaten in einem Rutsch: für alle Schüler:innen bzw. Lehrkräfte ohne
 * Zugang erzeugen und die Schülerliste als CSV laden.
 */
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type StudentCredentialRow, type TeacherCredentialRow } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import type { Zugang } from "@/lib/benutzer/zugaenge";
import { Abschnitt, apiErr, ZugangsListe } from "./gemeinsam";

export function ZugangsdatenPanel({ darfSchueler, darfLehrkraefte }: { darfSchueler: boolean; darfLehrkraefte: boolean }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [studentCreds, setStudentCreds] = useState<StudentCredentialRow[] | null>(null);
  const [studentCredErrors, setStudentCredErrors] = useState<string[]>([]);
  const [teacherCreds, setTeacherCreds] = useState<TeacherCredentialRow[] | null>(null);
  const studentGenMut = useMutation({
    mutationFn: api.students.generateCredentials,
    onSuccess: (res) => {
      // Wie bei den Lehrkräften: nur neu erzeugte Zugänge.
      setStudentCreds(res.rows.length ? res.rows : null); setStudentCredErrors(res.errors);
      qc.invalidateQueries({ queryKey: ["students"] });
      if (res.errors.length) toast(`${res.errors.length} Benutzername(n) übersprungen (Konflikt)`, "error");
      else if (!res.rows.length) toast("Alle Schüler:innen haben schon einen Zugang.", "info");
      else toast(`Zugangsdaten für ${res.rows.length} Schüler:innen`, "success");
    },
    onError: (e) => toast(apiErr(e), "error"),
  });
  const teacherGenMut = useMutation({
    mutationFn: api.teachers.generateCredentials,
    onSuccess: (rows) => {
      // Nur neu erzeugte Zugänge kommen zurück, bestehende Passwörter nie.
      setTeacherCreds(rows.length ? rows : null);
      if (!rows.length) toast("Alle Lehrkräfte haben schon einen Zugang.", "info");
      qc.invalidateQueries({ queryKey: ["teachers"] });
    },
    onError: (e) => toast(apiErr(e), "error"),
  });

  async function downloadStudentCsv() {
    const r = await api.students.downloadCredentials();
    if (!r.ok) {
      toast(r.status === 403
        ? "Dafür braucht dein Konto Zwei-Faktor (»Mein Konto«)."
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
    name: `${r.vorname} ${r.nachname}`.trim(), klasse: r.klasse, username: r.username, password: r.password,
  }));
  const lehrerZugaenge: Zugang[] = (teacherCreds ?? []).map(r => ({
    typ: r.role === "admin" ? "Admin" : "Lehrkraft", name: `${r.last_name}, ${r.first_name}`, username: r.username, password: r.password,
  }));

  return (
    <div className="flex flex-col gap-4">
      {darfSchueler && (
        <Abschnitt titel="Schüler:innen"
          hinweis={"Erzeugt Benutzernamen und Passwörter für alle Schüler:innen ohne Zugang. Der Benutzername ist die Abschlussklasse plus zwei Buchstaben (z. B. AK2032bgt), das Passwort Eigenschaft + Tier + Zahl (z. B. KlugeOtter042). Selbst gewählte Passwörter erscheinen nicht in der CSV-Liste."}>
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => studentGenMut.mutate()} disabled={studentGenMut.isPending} className="btn-primary text-sm">
              {studentGenMut.isPending ? "Erzeuge …" : "🔑 Fehlende Zugänge erzeugen"}
            </button>
            <button onClick={downloadStudentCsv} className="btn-secondary text-sm">⬇ Alle Zugänge (CSV)</button>
          </div>
          {studentCredErrors.length > 0 && (
            <div className="text-xs rounded-lg p-3 bg-warn/15 text-warn">
              <strong>{studentCredErrors.length} übersprungen:</strong>
              {studentCredErrors.map((e, i) => <div key={i} className="mt-1 opacity-80">{e}</div>)}
            </div>
          )}
          {studentCreds && <ZugangsListe zeilen={schuelerZugaenge} titel="Zugänge Schüler:innen" datei="zugaenge_schueler" />}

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
