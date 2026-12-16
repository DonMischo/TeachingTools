"use client";
/**
 * »Mein Konto«: das eigene Passwort ändern und — für Lehrkräfte und Admins —
 * Zwei-Faktor einrichten. Erreichbar über den eigenen Namen in der Seitenleiste.
 */
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { SimKopf } from "@/components/SimKopf";
import { RequireAccount } from "@/components/RequireAccount";
import TwoFactorPanel from "@/components/TwoFactorPanel";

const MIN = 6;

function meldung(e: unknown): string {
  const text = e instanceof Error ? e.message : "";
  try {
    const detail = JSON.parse(text)?.detail;
    if (typeof detail === "string") return detail;
  } catch { /* kein JSON */ }
  return "Das hat nicht geklappt.";
}

function PasswortAendern({ benutzername }: { benutzername: string | null }) {
  const { toast } = useToast();
  const [alt, setAlt] = useState("");
  const [neu, setNeu] = useState("");
  const [nochmal, setNochmal] = useState("");
  const [fehler, setFehler] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: () => api.auth.changePassword(alt, neu),
    onSuccess: () => {
      setAlt(""); setNeu(""); setNochmal(""); setFehler(null);
      toast("Passwort geändert", "success");
    },
    onError: (e) => setFehler(meldung(e)),
  });

  const ungleich = nochmal !== "" && neu !== nochmal;
  const bereit = alt !== "" && neu.length >= MIN && neu === nochmal && !mut.isPending;

  return (
    <form className="card p-5 flex flex-col gap-3" aria-label="Passwort ändern"
      onSubmit={e => { e.preventDefault(); if (bereit) mut.mutate(); }}>
      <h2 className="font-semibold text-sm">🔑 Passwort ändern</h2>
      {/* Für den Passwortmanager: zu welchem Konto das neue Passwort gehört */}
      <input type="text" autoComplete="username" value={benutzername ?? ""} readOnly hidden />
      <label className="flex flex-col"><span className="label">Bisheriges Passwort</span>
        <input className="input" type="password" autoComplete="current-password" value={alt}
          onChange={e => { setAlt(e.target.value); setFehler(null); }} />
      </label>
      <label className="flex flex-col"><span className="label">Neues Passwort (mindestens {MIN} Zeichen)</span>
        <input className="input" type="password" autoComplete="new-password" value={neu}
          onChange={e => { setNeu(e.target.value); setFehler(null); }} />
      </label>
      <label className="flex flex-col"><span className="label">Neues Passwort wiederholen</span>
        <input className="input" type="password" autoComplete="new-password" value={nochmal}
          onChange={e => setNochmal(e.target.value)} />
      </label>
      {ungleich && <p className="text-bad text-sm">Die beiden Eingaben sind verschieden.</p>}
      {fehler && <p role="alert" className="text-bad text-sm">{fehler}</p>}
      <button type="submit" className="btn-primary self-start" disabled={!bereit}>
        {mut.isPending ? "Speichere …" : "Passwort speichern"}
      </button>
      <p className="text-xs text-muted">
        Ein selbst gewähltes Passwort kennt nur du: Es steht auf keinem Kärtchen und in keiner Liste.
        Vergessen? Dann gibt es in der Benutzerverwaltung ein neues.
      </p>
    </form>
  );
}

function Konto() {
  const { auth } = useAuth();
  if (!auth) return null;
  const person = auth.teacher
    ? `${auth.teacher.first_name} ${auth.teacher.last_name}`
    : `${auth.student?.vorname ?? ""} ${auth.student?.nachname ?? ""}`.trim();
  const benutzername = auth.teacher?.username ?? auth.student?.username ?? null;

  return (
    <div className="page">
      <SimKopf titel="⚙️ Mein Konto">
        {person}{benutzername && <> · Benutzername <span className="font-mono">{benutzername}</span></>}
      </SimKopf>
      <div className="flex flex-col gap-4 max-w-xl">
        <PasswortAendern benutzername={benutzername} />
        {auth.user_type === "teacher" && (
          <section className="card p-5 flex flex-col gap-3">
            <h2 className="font-semibold text-sm">🔐 Zwei-Faktor</h2>
            <TwoFactorPanel />
          </section>
        )}
      </div>
    </div>
  );
}

export default function KontoPage() {
  return (
    <RequireAccount icon="⚙️" title="Mein Konto" nurKonto>
      <Konto />
    </RequireAccount>
  );
}
