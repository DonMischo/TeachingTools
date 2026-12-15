"use client";
/**
 * Üben im Vokabeltrainer (Lernende, und die Lehrkraft zum Ausprobieren).
 *
 * Holt Lehrwerk und Einstellungen der Sitzung (`/vokabeln/{code}/spiel`), hält den Lernstand
 * im Browser und beim Server (zusammengeführt, nie überschrieben) und meldet eine kleine
 * Zusammenfassung ans Dashboard. Reiter: Üben · Wörterbuch · Mein Stand · (Lehrkraft) Klasse.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useBegleiterFeature } from "@/contexts/BegleiterinContext";
import { kontoKennung } from "@/hooks/useSimStand";
import { useMeinStand } from "@/hooks/useMeinStand";
import { api } from "@/lib/api";
import { zusammenfassung } from "@/lib/vokabeln/sitzung";
import { aufbereiten } from "@/lib/vokabeln/spiel";
import { lesen, leererStand, zusammen, type Lernstand } from "@/lib/vokabeln/stand";
import Klasse from "./Klasse";
import MeinStand from "./MeinStand";
import Runde from "./Runde";
import Woerterbuch from "./Woerterbuch";

type Reiter = "ueben" | "buch" | "stand" | "klasse";

export default function Trainer({ code, token = null, lehrkraft = false, klasseStart = false }: { code: string; token?: string | null; lehrkraft?: boolean; klasseStart?: boolean }) {
  useBegleiterFeature("vokabeln");
  const { auth } = useAuth();
  const [reiter, setReiter] = useState<Reiter>(klasseStart && lehrkraft ? "klasse" : "ueben");
  const { data: spiel, error, isLoading } = useQuery({
    queryKey: ["vokabeln", "spiel", code, token], queryFn: () => api.vokabeln.spiel(code, token),
    refetchOnWindowFocus: true, refetchInterval: 60_000,
  });

  const [stand, setStand] = useState<Lernstand>(leererStand);
  const standRef = useRef(stand);
  standRef.current = stand;
  const geladenFuer = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const konto = kontoKennung(auth);
  const lehrwerkId = spiel?.lehrwerk.id;
  const speicher = lehrwerkId != null ? `hp_vokabeln_${lehrwerkId}_${konto ?? `gast-${code}`}` : null;

  // Laden im Effekt (Server + Browser zusammenführen), Schreiben nur beim Ändern.
  useEffect(() => {
    if (!spiel || !speicher || geladenFuer.current === speicher) return;
    geladenFuer.current = speicher;
    let lokal = leererStand();
    try { lokal = lesen(JSON.parse(localStorage.getItem(speicher) ?? "null")); } catch { /* kein Zwischenspeicher */ }
    setStand(s => zusammen(zusammen(lesen(spiel.stand), lokal), s));
  }, [spiel, speicher]);

  const speichern = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (!lehrwerkId) return;
    api.vokabeln.lernstand(code, standRef.current, token)
      .then(r => setStand(s => zusammen(s, lesen(r.stand))))
      .catch(() => { /* bleibt im Browser, beim nächsten Mal wieder */ });
  }, [code, token, lehrwerkId]);

  const aendern = useCallback((f: (s: Lernstand) => Lernstand) => {
    setStand(s => {
      const n = f(s);
      try { if (speicher) localStorage.setItem(speicher, JSON.stringify(n)); } catch { /* voll oder gesperrt */ }
      return n;
    });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(speichern, 4000);
  }, [speicher, speichern]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const daten = useMemo(() => (spiel ? aufbereiten(spiel) : null), [spiel]);
  const meldung = useMemo(() => (daten ? zusammenfassung(stand, daten.spuren(spiel?.einstellungen.richtungen), Date.now()) : null),
    [daten, stand, spiel?.einstellungen.richtungen]);
  // Lehrkräfte melden keinen Stand an ihre eigene Sitzung (die Klasse zählt nur Lernende)
  useMeinStand(lehrkraft ? undefined : { code, token }, meldung as unknown as Record<string, unknown> | null, "Vokabeln üben");

  if (isLoading) return <p className="text-muted">Lädt …</p>;
  if (error || !spiel || !daten) {
    return <p className="card p-4 text-bad" role="alert">Das Lehrwerk dieser Sitzung ließ sich nicht laden. Frag deine Lehrkraft, ob die Sitzung noch offen ist.</p>;
  }
  if (spiel.geschlossen) return <p className="card p-4 text-muted">Diese Sitzung ist geschlossen.</p>;

  const reiterListe: [Reiter, string][] = [["ueben", "🎯 Üben"], ["buch", "📖 Wörterbuch"], ["stand", "📊 Mein Stand"], ...(lehrkraft ? [["klasse", "🧑‍🏫 Klasse"] as [Reiter, string]] : [])];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-black text-lg">{daten.sprache.icon} {spiel.lehrwerk.titel}
          {spiel.einstellungen.kapitel_bis != null && <span className="font-normal text-muted text-sm"> · bis Kapitel {spiel.einstellungen.kapitel_bis}</span>}
        </h2>
        <nav className="inline-flex rounded-xl border border-line p-1 bg-surface" aria-label="Ansicht">
          {reiterListe.map(([id, text]) => (
            <button key={id} className={`px-3 py-1.5 rounded-lg text-sm font-bold ${reiter === id ? "bg-accent text-accent-fg" : ""}`}
              aria-pressed={reiter === id} onClick={() => setReiter(id)}>{text}</button>
          ))}
        </nav>
      </div>
      {reiter === "ueben" && <Runde daten={daten} einst={spiel.einstellungen} stand={stand} aendern={aendern} speichern={speichern} />}
      {reiter === "buch" && <Woerterbuch daten={daten} stand={stand} />}
      {reiter === "stand" && <MeinStand daten={daten} stand={stand} />}
      {reiter === "klasse" && lehrkraft && <Klasse code={code} daten={daten} />}
    </div>
  );
}
