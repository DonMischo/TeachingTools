"use client";
/** Eine Person von Hand anlegen: Schüler:in, Lehrkraft oder Admin, mit Zugang. */
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type ClassOut } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import type { Zugang } from "@/lib/benutzer/zugaenge";
import { apiErr, TYPE_LABEL, ZugangsListe, type UserType } from "./gemeinsam";

export function PersonAnlegen({ classes, onFertig }: {
  classes: ClassOut[];
  onFertig?: (z: Zugang) => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [type, setType] = useState<UserType>("student");
  const [vorname, setVorname] = useState("");
  const [nachname, setNachname] = useState("");
  const [klasse, setKlasse] = useState("");
  const [geschlecht, setGeschlecht] = useState("");
  const [email, setEmail] = useState("");
  const [profession, setProfession] = useState("");
  const [angelegt, setAngelegt] = useState<Zugang[]>([]);

  const mut = useMutation({
    mutationFn: async (): Promise<Zugang> => {
      const first = vorname.trim(), last = nachname.trim();
      if (type === "student") {
        const r = await api.students.create({ vorname: first, nachname: last, klasse: klasse.trim(), geschlecht });
        return { typ: TYPE_LABEL.student, name: `${r.nachname}, ${r.vorname}`, klasse: r.klasse, username: r.username, password: r.password };
      }
      const r = await api.teachers.create({
        first_name: first, last_name: last, role: type === "admin" ? "admin" : "teacher",
        email: email.trim() || null, teacher_role: profession || null,
      });
      return { typ: TYPE_LABEL[type], name: `${r.last_name}, ${r.first_name}`, username: r.username, password: r.password };
    },
    onSuccess: (z) => {
      setAngelegt(prev => [z, ...prev]);
      setVorname(""); setNachname(""); setEmail(""); setProfession("");
      qc.invalidateQueries({ queryKey: ["teachers"] });
      qc.invalidateQueries({ queryKey: ["students"] });
      onFertig?.(z);
      toast(`${z.typ} angelegt: ${z.username}`, "success");
    },
    onError: (e) => toast(apiErr(e), "error"),
  });

  const namesOk = Boolean(vorname.trim() && nachname.trim());
  const canCreate = type === "student" ? namesOk && Boolean(klasse.trim() && geschlecht) : namesOk;

  return (
    <div className="flex flex-col gap-4">
      <div className="inline-flex rounded-xl border border-line p-1 bg-surface self-start" role="tablist" aria-label="Rolle">
        {(["student", "teacher", "admin"] as UserType[]).map(t => (
          <button key={t} type="button" role="tab" aria-selected={type === t} onClick={() => setType(t)}
            className={`text-sm px-3 py-1.5 rounded-lg transition-colors ${type === t ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
            {TYPE_LABEL[t]}
          </button>
        ))}
      </div>

      <form className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        onSubmit={e => { e.preventDefault(); if (canCreate && !mut.isPending) mut.mutate(); }}>
        <label className="flex flex-col"><span className="label">Vorname</span>
          <input className="input" value={vorname} onChange={e => setVorname(e.target.value)} />
        </label>
        <label className="flex flex-col"><span className="label">Nachname</span>
          <input className="input" value={nachname} onChange={e => setNachname(e.target.value)} />
        </label>
        {type === "student" ? (
          <>
            <label className="flex flex-col"><span className="label">Klasse</span>
              <select className="input" value={klasse} onChange={e => setKlasse(e.target.value)}>
                <option value="">— wählen —</option>
                {classes.map(c => <option key={c.id} value={c.code}>{c.code}</option>)}
              </select>
            </label>
            <label className="flex flex-col"><span className="label">Geschlecht</span>
              <select className="input" value={geschlecht} onChange={e => setGeschlecht(e.target.value)}>
                <option value="">— wählen —</option>
                <option value="m">männlich</option>
                <option value="w">weiblich</option>
              </select>
            </label>
          </>
        ) : (
          <>
            <label className="flex flex-col"><span className="label">E-Mail <span className="opacity-60">(optional)</span></span>
              <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} />
            </label>
            <label className="flex flex-col"><span className="label">Profession <span className="opacity-60">(optional)</span></span>
              <select className="input" value={profession} onChange={e => setProfession(e.target.value)}>
                <option value="">— keine —</option>
                <option value="Lehrer">Lehrer</option>
                <option value="SPF">SPF</option>
              </select>
            </label>
          </>
        )}
        <div className="sm:col-span-2">
          <button type="submit" disabled={!canCreate || mut.isPending} className="btn-primary">
            {mut.isPending ? "Lege an …" : `${TYPE_LABEL[type]} anlegen`}
          </button>
        </div>
      </form>

      {angelegt.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <p className="text-xs text-muted">Passwörter werden nur hier angezeigt — bitte notieren oder herunterladen.</p>
          <ZugangsListe zeilen={angelegt} titel="Neue Zugänge" datei="neue_zugaenge" />
        </div>
      )}
    </div>
  );
}
