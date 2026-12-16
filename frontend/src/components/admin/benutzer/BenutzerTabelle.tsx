"use client";
/**
 * Die Liste aller Konten: Reiter je Rolle, Suche, Klassenfilter, »ohne
 * Zugang«, Mehrfachauswahl für Passwort-Reset und Löschen. Benutzernamen
 * lassen sich in der Zeile ändern; Lehrer-Passwörter sieht ein Admin nur mit
 * frischem Zwei-Faktor-Code. Bei Lehrkräften wird hier die Klassenleitung
 * gesetzt, und ein Admin kann ein verlorenes Zwei-Faktor zurücksetzen.
 */
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type ClassOut, type StudentOut, type TeacherOut } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import { SitzungAktion } from "@/components/sitzung/SitzungListe";
import type { Zugang } from "@/lib/benutzer/zugaenge";
import { apiErr, TYPE_LABEL, type UserType } from "./gemeinsam";

type Art = "student" | "teacher";

export type Zeile = {
  id: number;
  art: Art;
  rolle: UserType;
  /** Schüler:innen »Anna M.«, Lehrkräfte »Müller, Anna«, bei anonymen Klassenkonten das Kürzel bzw. der Rufname */
  name: string;
  /** Klassenkonto ohne Klarnamen (»5bgt«) */
  anonym: boolean;
  /** Klasse bzw. bei Lehrkräften die Klassenleitung */
  klasse: string | null;
  username: string | null;
  zugang: boolean;
  /** Nur Lehrkräfte */
  klasseId?: number | null;
  zweiFaktor?: boolean;
};

export function zeilenAus(students: StudentOut[], teachers: TeacherOut[]): Record<UserType, Zeile[]> {
  const schueler = [...students]
    .sort((a, b) => a.klasse.localeCompare(b.klasse, "de", { numeric: true })
      || a.vorname.localeCompare(b.vorname, "de") || a.nachname.localeCompare(b.nachname, "de"))
    .map<Zeile>(s => {
      const anonym = !s.nachname.trim();
      return {
        id: s.id, art: "student", rolle: "student",
        name: anonym ? (s.alias || s.vorname || s.username || "—") : `${s.vorname} ${s.nachname}`,
        anonym, klasse: s.klasse, username: s.username, zugang: s.has_credentials,
      };
    });
  const lehr = (rolle: UserType) => teachers
    .filter(t => (rolle === "admin" ? t.role === "admin" : t.role !== "admin"))
    .sort((a, b) => a.last_name.localeCompare(b.last_name, "de") || a.first_name.localeCompare(b.first_name, "de"))
    .map<Zeile>(t => ({
      id: t.id, art: "teacher", rolle,
      name: `${t.last_name}, ${t.first_name}`, anonym: false,
      klasse: t.klasse, username: t.username, zugang: Boolean(t.username),
      klasseId: t.klasse_id, zweiFaktor: t.zwei_faktor,
    }));
  return { student: schueler, teacher: lehr("teacher"), admin: lehr("admin") };
}

export function filtere(zeilen: Zeile[], { suche, klasse, ohneZugang }: { suche: string; klasse: string; ohneZugang: boolean }): Zeile[] {
  const q = suche.trim().toLowerCase();
  return zeilen.filter(z =>
    (!klasse || z.klasse === klasse)
    && (!ohneZugang || !z.zugang)
    && (!q || z.name.toLowerCase().includes(q) || (z.username ?? "").toLowerCase().includes(q)
        || (z.klasse ?? "").toLowerCase() === q));
}

function initialen(name: string): string {
  const teile = name.replace(",", " ").split(/\s+/).filter(Boolean);
  if (teile.length >= 2) {
    const [a, b] = name.includes(",") ? [teile[1], teile[0]] : [teile[0], teile[1]];
    return (a[0] + b[0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

// ── Benutzernamen in der Zeile ändern — bleibt offen, wenn der Server ablehnt (409) ──
function UsernameCell({ value, onSave }: { value: string | null; onSave: (name: string) => Promise<unknown> }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value ?? "");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!editing) setText(value ?? ""); }, [value, editing]);

  async function commit() {
    const name = text.trim();
    if (!name || name === (value ?? "")) { setEditing(false); return; }
    setBusy(true);
    try { await onSave(name); setEditing(false); }
    catch { /* offen lassen; die Seite zeigt den Fehler */ }
    finally { setBusy(false); }
  }

  if (!editing) {
    return (
      <span className="group/name inline-flex items-center gap-1.5">
        <span className="font-mono">{value ?? <span className="text-muted">—</span>}</span>
        <button type="button" onClick={() => setEditing(true)} aria-label="Benutzernamen ändern" title="Benutzernamen ändern"
          className="text-muted opacity-0 group-hover/name:opacity-100 focus:opacity-100 hover:text-fg transition-opacity">✎</button>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <input autoFocus value={text} onChange={e => setText(e.target.value)} disabled={busy} aria-label="Neuer Benutzername"
        onKeyDown={e => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false); }}
        className="input py-1 px-2 w-36 font-mono text-xs" />
      <button type="button" disabled={busy} onClick={commit} className="text-ok disabled:opacity-40" title="Speichern" aria-label="Speichern">✓</button>
      <button type="button" onClick={() => setEditing(false)} className="text-muted hover:text-fg" title="Abbrechen" aria-label="Abbrechen">×</button>
    </span>
  );
}

/** Passwort einer Lehrkraft ansehen: je Abruf ein frischer Code aus der Authenticator-App des Admins. */
function RevealPassword({ teacherId, name }: { teacherId: number; name: string }) {
  const { toast } = useToast();
  const [offen, setOffen] = useState(false);
  const [code, setCode] = useState("");
  const [passwort, setPasswort] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: () => api.teachers.revealPassword(teacherId, code.trim()),
    onSuccess: (res) => {
      setCode("");
      setPasswort(res.password ?? "—");
      if (!res.password) toast("Dieses Passwort wurde von Hand gesetzt und ist nicht gespeichert.", "error");
    },
    onError: (e) => toast(apiErr(e), "error"),
  });

  if (!offen) return <SitzungAktion onClick={() => setOffen(true)} title="Mit Zwei-Faktor-Code">🔐 ansehen</SitzungAktion>;
  return (
    <span className="inline-flex items-center gap-1.5">
      {passwort ? (
        <code className="text-xs bg-page border border-line rounded px-1.5 py-0.5">{passwort}</code>
      ) : (
        <>
          <input value={code} onChange={e => setCode(e.target.value)} inputMode="numeric" maxLength={6} placeholder="2FA-Code"
            aria-label={`Zwei-Faktor-Code für ${name}`} className="input py-1 px-2 w-24 font-mono text-xs"
            onKeyDown={e => { if (e.key === "Enter" && code.trim().length === 6) mut.mutate(); }} />
          <SitzungAktion art="haupt" onClick={() => mut.mutate()} disabled={code.trim().length !== 6 || mut.isPending}>
            {mut.isPending ? "…" : "zeigen"}
          </SitzungAktion>
        </>
      )}
      <button type="button" onClick={() => { setOffen(false); setPasswort(null); setCode(""); }}
        className="text-muted hover:text-fg text-sm" aria-label="Schließen">×</button>
    </span>
  );
}

function ZugangPille({ an }: { an: boolean }) {
  return an
    ? <span className="text-xs px-2 py-0.5 rounded-full border border-green-500/40 text-green-500">aktiv</span>
    : <span className="text-xs px-2 py-0.5 rounded-full border border-line text-muted">kein Zugang</span>;
}

export function BenutzerTabelle({ students, teachers, classes, isAdmin, darfKlassenleitung, laedt, onZugaenge, onKlasseAnlegen }: {
  students: StudentOut[];
  teachers: TeacherOut[];
  classes: ClassOut[];
  isAdmin: boolean;
  /** Darf die Klassenleitung setzen (Admin oder Recht »Lehrkräfte-Konten«) */
  darfKlassenleitung?: boolean;
  laedt?: boolean;
  /** Frisch ausgegebene Passwörter an die Seite melden (Liste oben) */
  onZugaenge: (z: Zugang[]) => void;
  onKlasseAnlegen?: () => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [rolle, setRolle] = useState<UserType>("student");
  const [suche, setSuche] = useState("");
  const [klasse, setKlasse] = useState("");
  const [ohneZugang, setOhneZugang] = useState(false);
  const [auswahl, setAuswahl] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);

  const alle = useMemo(() => zeilenAus(students, teachers), [students, teachers]);
  const sichtbar = useMemo(() => filtere(alle[rolle], { suche, klasse, ohneZugang }), [alle, rolle, suche, klasse, ohneZugang]);
  // Auswahl gilt nur für den Reiter, in dem sie getroffen wurde
  useEffect(() => { setAuswahl(new Set()); }, [rolle]);
  const gewaehlt = sichtbar.filter(z => auswahl.has(z.id));
  const art: Art = rolle === "student" ? "student" : "teacher";

  function invalidate() {
    qc.invalidateQueries({ queryKey: ["students"] });
    qc.invalidateQueries({ queryKey: ["teachers"] });
  }

  function alsZugang(z: Zeile, r: { username: string; password: string | null }): Zugang {
    return { typ: TYPE_LABEL[z.rolle], name: z.anonym ? undefined : z.name, klasse: z.art === "student" ? z.klasse : null,
      username: r.username, password: r.password };
  }

  const reset = (z: Zeile) => z.art === "student" ? api.students.resetPassword(z.id) : api.teachers.resetPassword(z.id);

  const setUsernameMut = useMutation({
    mutationFn: ({ z, username }: { z: Zeile; username: string }): Promise<unknown> =>
      z.art === "student" ? api.students.setUsername(z.id, username) : api.teachers.setUsername(z.id, username),
    onSuccess: () => { invalidate(); toast("Benutzername geändert", "success"); },
    onError: (e) => toast(apiErr(e), "error"),
  });

  const setKlasseMut = useMutation({
    mutationFn: ({ id, klasseId }: { id: number; klasseId: number | null }) => api.teachers.setKlasse(id, klasseId),
    onSuccess: () => { invalidate(); toast("Klassenleitung gespeichert", "success"); },
    onError: (e) => toast(apiErr(e), "error"),
  });
  const reset2faMut = useMutation({
    mutationFn: (id: number) => api.teachers.reset2fa(id),
    onSuccess: () => { invalidate(); toast("Zwei-Faktor zurückgesetzt", "success"); },
    onError: (e) => toast(apiErr(e), "error"),
  });

  async function passwoerterNeu(zeilen: Zeile[]) {
    if (zeilen.length > 1 && !window.confirm(`Für ${zeilen.length} Konten neue Passwörter erzeugen? Die alten gelten dann nicht mehr.`)) return;
    setBusy(true);
    const neu: Zugang[] = [];
    let fehler = 0;
    for (const z of zeilen) {
      try { neu.push(alsZugang(z, await reset(z))); }
      catch { fehler++; }
    }
    setBusy(false);
    invalidate();
    if (neu.length) onZugaenge(neu);
    toast(fehler ? `${neu.length} neue Passwörter, ${fehler} fehlgeschlagen` : `${neu.length === 1 ? "Neues Passwort" : `${neu.length} neue Passwörter`} — oben in der Liste`,
      fehler ? "error" : "success");
  }

  async function loeschen(zeilen: Zeile[]) {
    const frage = zeilen.length === 1
      ? `„${zeilen[0].name}" endgültig löschen? Das kann nicht rückgängig gemacht werden.`
      : `${zeilen.length} Konten endgültig löschen? Das kann nicht rückgängig gemacht werden.`;
    if (!window.confirm(frage)) return;
    setBusy(true);
    let ok = 0;
    const fehler: string[] = [];
    for (const z of zeilen) {
      try {
        await (z.art === "student" ? api.students.delete(z.id) : api.teachers.delete(z.id));
        ok++;
      } catch (e) { fehler.push(`${z.name}: ${apiErr(e)}`); }
    }
    setBusy(false);
    setAuswahl(new Set());
    invalidate();
    if (fehler.length) toast(`${ok} gelöscht · ${fehler.length} nicht: ${fehler[0]}`, "error");
    else toast(ok === 1 ? "Konto gelöscht" : `${ok} Konten gelöscht`, "success");
  }

  const alleGewaehlt = sichtbar.length > 0 && gewaehlt.length === sichtbar.length;

  return (
    <section className="card flex flex-col min-w-0">
      {/* Reiter + Werkzeugleiste */}
      <div className="flex items-center gap-3 flex-wrap p-4 border-b border-line">
        <div className="inline-flex rounded-xl border border-line p-1 bg-surface" role="tablist" aria-label="Rolle">
          {(["student", "teacher", "admin"] as UserType[]).map(r => (
            <button key={r} type="button" role="tab" aria-selected={rolle === r} onClick={() => setRolle(r)}
              className={`text-sm px-3 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 ${
                rolle === r ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
              {r === "student" ? "Schüler:innen" : r === "teacher" ? "Lehrkräfte" : "Admins"}
              <span className={`text-xs tabular-nums ${rolle === r ? "opacity-80" : "opacity-60"}`}>{alle[r].length}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap ml-auto">
          <input type="search" value={suche} onChange={e => setSuche(e.target.value)} placeholder="🔎 Name oder Benutzername"
            aria-label="Suchen" className="input py-1.5 w-56" />
          <select className="input py-1.5 w-auto" value={klasse} onChange={e => setKlasse(e.target.value)}
            aria-label={rolle === "student" ? "Nach Klasse filtern" : "Nach Klassenleitung filtern"}>
            <option value="">{rolle === "student" ? "Alle Klassen" : "Alle (Klassenleitung)"}</option>
            {classes.map(c => <option key={c.id} value={c.code}>{c.code}</option>)}
          </select>
          <button type="button" onClick={() => setOhneZugang(v => !v)} aria-pressed={ohneZugang}
            className={`chip ${ohneZugang ? "chip-on" : ""}`}>ohne Zugang</button>
        </div>
      </div>

      {/* Mehrfachauswahl */}
      {gewaehlt.length > 0 && (
        <div className="flex items-center gap-3 flex-wrap px-4 py-2 bg-accent/10 border-b border-line text-sm" role="region" aria-label="Auswahl">
          <strong>{gewaehlt.length} ausgewählt</strong>
          <button type="button" className="btn-secondary text-xs py-1 px-2.5" disabled={busy} onClick={() => passwoerterNeu(gewaehlt)}>🔁 Neue Passwörter</button>
          <button type="button" className="btn-danger text-xs py-1 px-2.5" disabled={busy} onClick={() => loeschen(gewaehlt)}>Löschen</button>
          <button type="button" className="text-xs text-muted hover:text-fg ml-auto" onClick={() => setAuswahl(new Set())}>Auswahl aufheben</button>
        </div>
      )}

      <div className="overflow-auto max-h-[65vh]">
        <table className="w-full text-sm border-collapse">
          <thead className="sticky top-0 bg-surface z-10">
            <tr className="border-b border-line text-xs text-muted text-left">
              <th className="w-10 py-2 pl-4">
                <input type="checkbox" aria-label="Alle sichtbaren auswählen" className="accent-accent"
                  checked={alleGewaehlt}
                  ref={el => { if (el) el.indeterminate = gewaehlt.length > 0 && !alleGewaehlt; }}
                  onChange={e => setAuswahl(e.target.checked ? new Set(sichtbar.map(z => z.id)) : new Set())} />
              </th>
              <th className="py-2 px-3 font-medium">Name</th>
              <th className="py-2 px-3 font-medium">{art === "student" ? "Klasse" : "Klassenleitung"}</th>
              <th className="py-2 px-3 font-medium">Benutzername</th>
              <th className="py-2 px-3 font-medium">Zugang</th>
              <th className="py-2 px-4 font-medium text-right">Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {sichtbar.map(z => (
              <tr key={`${z.art}-${z.id}`}
                className={`border-b border-line/50 last:border-b-0 hover:bg-surface-hover ${auswahl.has(z.id) ? "bg-accent/5" : ""}`}>
                <td className="py-2 pl-4">
                  <input type="checkbox" className="accent-accent" aria-label={`${z.name} auswählen`} checked={auswahl.has(z.id)}
                    onChange={() => setAuswahl(prev => { const n = new Set(prev); if (n.has(z.id)) n.delete(z.id); else n.add(z.id); return n; })} />
                </td>
                <td className="py-2 px-3">
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span aria-hidden className="w-7 h-7 shrink-0 rounded-full bg-accent/15 text-accent text-[11px] font-bold flex items-center justify-center">
                      {initialen(z.name)}
                    </span>
                    <span className="truncate">{z.name}</span>
                    {z.anonym && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-page border border-line text-muted shrink-0">Klassenkonto</span>}
                  </span>
                </td>
                <td className="py-2 px-3">
                  {z.art === "teacher" && darfKlassenleitung ? (
                    <select className="input py-1 px-2 w-auto font-mono text-xs" aria-label={`Klassenleitung von ${z.name}`}
                      value={z.klasseId ?? ""} disabled={setKlasseMut.isPending}
                      onChange={e => setKlasseMut.mutate({ id: z.id, klasseId: e.target.value ? Number(e.target.value) : null })}>
                      <option value="">—</option>
                      {classes.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}
                    </select>
                  ) : z.klasse ? <span className="text-xs px-2 py-0.5 rounded-full bg-page text-muted font-mono">{z.klasse}</span> : <span className="text-muted">—</span>}
                </td>
                <td className="py-2 px-3">
                  <UsernameCell value={z.username} onSave={username => setUsernameMut.mutateAsync({ z, username })} />
                </td>
                <td className="py-2 px-3"><ZugangPille an={z.zugang} /></td>
                <td className="py-2 px-4">
                  <span className="flex items-center justify-end gap-3 whitespace-nowrap">
                    <SitzungAktion onClick={() => passwoerterNeu([z])} disabled={busy}
                      title="Neues Zufallspasswort; das alte gilt dann nicht mehr">{z.zugang ? "🔁 Passwort neu" : "🔑 Zugang erzeugen"}</SitzungAktion>
                    {z.art === "teacher" && isAdmin && z.zugang && <RevealPassword teacherId={z.id} name={z.name} />}
                    {z.zweiFaktor && isAdmin && (
                      <SitzungAktion disabled={reset2faMut.isPending} title="Wenn das Telefon weg ist"
                        onClick={() => { if (window.confirm(`Zwei-Faktor von „${z.name}" abschalten?`)) reset2faMut.mutate(z.id); }}>
                        2FA zurücksetzen
                      </SitzungAktion>
                    )}
                    <SitzungAktion art="gefahr" onClick={() => loeschen([z])} disabled={busy}>Löschen</SitzungAktion>
                  </span>
                </td>
              </tr>
            ))}
            {sichtbar.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-muted">
                  {laedt ? "Lade …"
                    : alle[rolle].length > 0 ? "Keine Treffer für diese Filter."
                    : rolle === "student" ? (
                      <span className="flex flex-col items-center gap-3">
                        Noch keine Schüler:innen.
                        {onKlasseAnlegen && <button type="button" className="btn-primary text-sm" onClick={onKlasseAnlegen}>＋ Klasse anlegen</button>}
                      </span>
                    ) : "Keine Einträge."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="px-4 py-2 border-t border-line text-xs text-muted">
        {sichtbar.length === alle[rolle].length ? `${sichtbar.length} Einträge` : `${sichtbar.length} von ${alle[rolle].length} Einträgen`}
      </div>
    </section>
  );
}
