"use client";
/**
 * Benutzerverwaltung: eine Liste aller Konten mit Suche, Filtern und
 * Zeilenaktionen; alles Weitere (Klasse anlegen, Person anlegen, CSV-Importe,
 * Zugangsdaten) öffnet sich als Schublade von rechts, die Liste bleibt sichtbar.
 * Frisch ausgegebene Passwörter sammelt die Seite oben, bis man sie ausblendet.
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api, type ClassOut, type StudentOut, type TeacherOut } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { SimKopf } from "@/components/SimKopf";
import { Schublade } from "@/components/sitzung/Schublade";
import type { Zugang } from "@/lib/benutzer/zugaenge";
import { ZugangsListe } from "@/components/admin/benutzer/gemeinsam";
import { BenutzerTabelle } from "@/components/admin/benutzer/BenutzerTabelle";
import { KlasseAnlegen } from "@/components/admin/benutzer/KlasseAnlegen";
import { PersonAnlegen } from "@/components/admin/benutzer/PersonAnlegen";
import { StudentImportSection, TeacherImportSection } from "@/components/admin/benutzer/Importe";
import { ZugangsdatenPanel } from "@/components/admin/benutzer/ZugangsdatenPanel";
import { AlleSchuelerLoeschen } from "@/components/admin/benutzer/AlleSchuelerLoeschen";

type Schub = "klasse" | "person" | "import" | "zugaenge" | null;

export default function AdminUsersPage() {
  const { auth } = useAuth();
  const router = useRouter();

  const { ready: aReady, isAdmin, has } = useAdminAccess();
  const darfSchueler = isAdmin || has("students");
  const darfLehrkraefte = isAdmin || has("teachers");
  const allowed = darfSchueler || darfLehrkraefte;
  useEffect(() => {
    if (aReady && !allowed) router.replace("/");
  }, [aReady, allowed, router]);

  const { data: classes = [] } = useQuery<ClassOut[]>({
    queryKey: ["classes"], queryFn: api.classes.list, enabled: allowed, staleTime: 60_000,
  });
  const { data: students = [], isLoading: laedtS } = useQuery<StudentOut[]>({
    queryKey: ["students", "manage-all"], queryFn: () => api.students.list(), enabled: allowed,
  });
  const { data: teachers = [], isLoading: laedtT } = useQuery<TeacherOut[]>({
    queryKey: ["teachers"], queryFn: api.teachers.list, enabled: allowed,
  });

  const [schub, setSchub] = useState<Schub>(null);
  const [importArt, setImportArt] = useState<"teacher" | "student">("student");
  // Frisch ausgegebene Passwörter (nur in diesem Browser-Tab, bis »Ausblenden«)
  const [frisch, setFrisch] = useState<Zugang[]>([]);
  const neueZugaenge = (z: Zugang[]) => setFrisch(prev => [...z, ...prev]);

  const schuelerJeKlasse = useMemo(() => {
    const m: Record<string, number> = {};
    for (const s of students) m[s.klasse] = (m[s.klasse] ?? 0) + 1;
    return m;
  }, [students]);
  const ohneZugang = students.filter(s => !s.has_credentials).length;

  if (!auth || !aReady || !allowed) return null;

  return (
    <div className="page">
      <div>
        <button onClick={() => router.push("/admin")} className="mb-2 text-sm text-muted hover:text-fg transition-colors">← Admin</button>
        <SimKopf titel="👤 Benutzerverwaltung" action={<>
          {darfSchueler && <button type="button" className="btn-primary" onClick={() => setSchub("klasse")}>＋ Klasse anlegen</button>}
          <button type="button" className="btn-secondary" onClick={() => setSchub("person")}>＋ Person</button>
          <button type="button" className="btn-secondary" onClick={() => { setImportArt(darfSchueler ? "student" : "teacher"); setSchub("import"); }}>⇪ CSV-Import</button>
          <button type="button" className="btn-secondary" onClick={() => setSchub("zugaenge")}>🔑 Zugangsdaten</button>
        </>}>
          Konten von Schüler:innen, Lehrkräften und Admins. Mit eigenem Zugang treten Kinder über den QR einer Sitzung bei,
          und ihr Fortschritt bleibt am Konto.
        </SimKopf>
      </div>

      <div className="flex gap-3 flex-wrap text-sm" aria-label="Überblick">
        <Kennzahl wert={students.length} text="Schüler:innen" />
        <Kennzahl wert={classes.length} text="Klassen" />
        <Kennzahl wert={teachers.filter(t => t.role !== "admin").length} text="Lehrkräfte" />
        <Kennzahl wert={ohneZugang} text="ohne Zugang" warnung={ohneZugang > 0} />
      </div>

      {frisch.length > 0 && (
        <section className="card p-4 flex flex-col gap-3 border-accent/50" aria-label="Neue Zugangsdaten">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-sm">🔑 Neue Zugangsdaten ({frisch.length})</h2>
            <span className="text-xs text-muted">Passwörter nur jetzt sichtbar — herunterladen oder drucken.</span>
            <button type="button" className="ml-auto text-xs text-muted hover:text-fg" onClick={() => setFrisch([])}>Ausblenden</button>
          </div>
          <ZugangsListe zeilen={frisch} titel="Neue Zugänge" datei="neue_zugaenge" maxHoehe="max-h-[30vh]" />
        </section>
      )}

      <BenutzerTabelle students={students} teachers={teachers} classes={classes} isAdmin={isAdmin}
        laedt={laedtS || laedtT} onZugaenge={neueZugaenge}
        onKlasseAnlegen={darfSchueler ? () => setSchub("klasse") : undefined} />

      {isAdmin && <AlleSchuelerLoeschen anzahl={students.length} />}

      {schub === "klasse" && (
        <Schublade titel="＋ Klasse anlegen" onClose={() => setSchub(null)}>
          <KlasseAnlegen classes={classes} schuelerJeKlasse={schuelerJeKlasse} onFertig={z => neueZugaenge(z)} />
        </Schublade>
      )}
      {schub === "person" && (
        <Schublade titel="＋ Person anlegen" onClose={() => setSchub(null)}>
          <PersonAnlegen classes={classes} onFertig={z => neueZugaenge([z])} />
        </Schublade>
      )}
      {schub === "import" && (
        <Schublade titel="⇪ CSV-Import" onClose={() => setSchub(null)}>
          <div className="inline-flex rounded-xl border border-line p-1 bg-surface self-start" role="tablist" aria-label="Import">
            {([["student", "Schüler:innen"], ["teacher", "Lehrkräfte"]] as const)
              .filter(([a]) => (a === "student" ? darfSchueler : darfLehrkraefte))
              .map(([a, label]) => (
                <button key={a} type="button" role="tab" aria-selected={importArt === a} onClick={() => setImportArt(a)}
                  className={`text-sm px-3 py-1.5 rounded-lg transition-colors ${importArt === a ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
                  {label}
                </button>
              ))}
          </div>
          {importArt === "student" ? <StudentImportSection /> : <TeacherImportSection />}
        </Schublade>
      )}
      {schub === "zugaenge" && (
        <Schublade titel="🔑 Zugangsdaten" onClose={() => setSchub(null)}>
          <ZugangsdatenPanel darfSchueler={darfSchueler} darfLehrkraefte={darfLehrkraefte} />
        </Schublade>
      )}
    </div>
  );
}

function Kennzahl({ wert, text, warnung }: { wert: number; text: string; warnung?: boolean }) {
  return (
    <div className="card px-4 py-2.5 flex items-baseline gap-2">
      <span className={`text-xl font-black tabular-nums ${warnung ? "text-accent" : ""}`}>{wert}</span>
      <span className="text-muted">{text}</span>
    </div>
  );
}
