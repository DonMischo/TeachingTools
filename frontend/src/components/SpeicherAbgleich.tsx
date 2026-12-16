"use client";
/**
 * Hält eine Sim zurück, bis ihr Stand mit dem Konto abgeglichen ist (lib/modulSpeicher.ts).
 * Danach liegt im localStorage, was gilt, und die Sim liest wie gewohnt. Widersprechen sich Gerät
 * und Konto, wird gefragt — die Sim ist solange abgebaut und überschreibt nichts.
 * Ohne Konto (Gast, nicht angemeldet) geht es direkt durch.
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { usePerson } from "@/hooks/useGemerkt";
import { Abgleich, kontoPerson, speicherSchluessel, syncLesen, type ServerStand } from "@/lib/modulSpeicher";

const zeit = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "unbekannt";

export default function SpeicherAbgleich({ slug, basis, children }: {
  slug: string;
  /** Browser-Schlüssel ohne Person, falls die Sim einen eigenen führt. */
  basis?: string;
  children: ReactNode;
}) {
  const { ready } = useAuth();
  const person = usePerson(useSimZugang()?.token);
  const schluessel = speicherSchluessel(basis ?? `hp_modul_${slug}`, person);
  const konto = kontoPerson(person);
  const abgleich = useRef<Abgleich | null>(null);
  // Zählt hoch, wenn der Browser-Stand ersetzt wurde: Die Sim wird neu eingehängt und liest ihn,
  // sonst schriebe sie beim nächsten Klick ihren alten darüber.
  const [runde, setRunde] = useState(0);
  const [z, setZ] = useState<{ schluessel: string; bereit: boolean; frage: ServerStand | null }>(
    { schluessel: "", bereit: false, frage: null });

  useEffect(() => {
    if (!konto) return;
    let aus = false;
    const a = new Abgleich(slug, schluessel, person,
      frage => { if (!aus) setZ(alt => ({ ...alt, frage })); },
      () => { if (!aus) setRunde(n => n + 1); });
    abgleich.current = a;
    setZ({ schluessel, bereit: false, frage: null });
    void a.hole().finally(() => { if (!aus) setZ(alt => ({ ...alt, bereit: true })); });
    const verlassen = () => { if (document.visibilityState === "hidden") void a.sende(true); };
    document.addEventListener("visibilitychange", verlassen);
    return () => {
      aus = true;
      document.removeEventListener("visibilitychange", verlassen);
      a.schliesse();
      abgleich.current = null;
    };
  }, [slug, schluessel, person, konto]);

  const laden = <p className="text-sm text-muted p-4">Dein Stand wird geladen …</p>;
  if (!ready) return laden;
  if (!konto) return <Fragment key={schluessel}>{children}</Fragment>;
  if (z.schluessel !== schluessel || !z.bereit) return laden;
  if (z.frage) {
    return (
      <div className="card max-w-lg mx-auto my-6 p-5 space-y-3" role="alertdialog" aria-label="Zwei verschiedene Stände">
        <h2 className="text-lg font-semibold">Zwei verschiedene Stände</h2>
        <p className="text-sm">
          Auf diesem Gerät und in deinem Konto liegt Unterschiedliches. Welchen Stand willst du behalten?
          Der andere geht verloren.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => abgleich.current?.waehle("server")}>
            Stand aus dem Konto ({zeit(z.frage.aktualisiert_am)})
          </button>
          <button type="button" className="btn-secondary" onClick={() => abgleich.current?.waehle("hier")}>
            Stand von diesem Gerät ({zeit(syncLesen(schluessel)?.geaendert)})
          </button>
        </div>
      </div>
    );
  }
  return <Fragment key={`${schluessel}#${runde}`}>{children}</Fragment>;
}
