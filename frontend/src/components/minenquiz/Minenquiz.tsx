"use client";
/**
 * Minen-Quiz: Minesweeper, bei dem jede Mine mit einer richtig beantworteten
 * Frage entschärft wird. So viele Minen wie Fragen; wer auf eine Mine tritt,
 * fängt von vorn an. Die Fragenauswahl passt sich an (DDA, lib/minenquiz/dda.ts).
 * Wer lieber ohne Feld spielt, nimmt das schlichte Textquiz mit denselben Fragen.
 *
 * Fragen, Feldgröße und Startform legt die Lehrkraft je Sitzung fest
 * (Reiter »Erstellen«, für sie der erste); Lernende lesen sie über den Code.
 * Die Sitzung wählt die Lehrkraft wie überall in der ToolSessionBar.
 */
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, type ToolSessionOut } from "@/lib/api";
import { SimKopf } from "@/components/SimKopf";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { useSimStand } from "@/hooks/useSimStand";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { einstellungenAus, minenZahl, type Frage, type Modus } from "@/lib/minenquiz/fragen";
import { anpassen } from "@/lib/minenquiz/dda";
import { beantwortet, explodiert, gewonnen, leererMinenStand, quizFertig } from "@/lib/minenquiz/sitzung";
import { Minenfeld } from "./Minenfeld";
import { Textquiz } from "./Textquiz";
import { Erstellen } from "./Erstellen";

type Reiter = Modus | "erstellen";

export default function Minenquiz({ action, code: codeProp, sitzung, onSitzung, lehrkraft = false }: {
  action?: ReactNode;
  /** Sitzungscode, aus dem die Fragen kommen (Play-Ansicht); sonst die Sitzung aus dem Kontext */
  code?: string | null;
  /** Lehrkraft (Seite): die Sitzung, die ihre ToolSessionBar gerade führt — sie bekommt die Fragen */
  sitzung?: ToolSessionOut | null;
  /** Nach dem Speichern: die Sitzung mit den neuen Einstellungen. Ohne diesen Rückweg kein »Erstellen«. */
  onSitzung?: (s: ToolSessionOut) => void;
  lehrkraft?: boolean;
}) {
  const zugang = useSimZugang();
  const code = sitzung?.code ?? codeProp ?? zugang?.code ?? null;
  const { data: geholt } = useQuery({
    queryKey: ["minenquiz", code],
    queryFn: () => api.toolSessions.get(code!),
    enabled: !!code && !sitzung,
    staleTime: 30_000,
  });
  const settings = sitzung ? sitzung.settings : geholt?.settings;
  const e = einstellungenAus(settings);
  // Neue Fragen oder neue Maße → neues Spiel
  const spielKey = JSON.stringify([e.breite, e.hoehe, e.fragen.map(f => f.id)]);

  // Die Lehrkraft beginnt beim Bearbeiten, Lernende mit der Startform der Lehrkraft
  const bearbeiten = lehrkraft && !!onSitzung;
  const [reiter, setReiter] = useState<Reiter | null>(null);
  const aktiv: Reiter = reiter ?? (bearbeiten ? "erstellen" : e.modus);

  const { stand, aendern } = useSimStand("minenquiz", leererMinenStand,
    aktiv === "minen" ? "💣 Minenfeld" : aktiv === "quiz" ? "📝 Textquiz" : null);

  const antwort = (f: Frage, ok: boolean, text: string, sekunden: number) => {
    aendern(s => {
      const dda = [...s.dda, { ok, sekunden }];
      return beantwortet(s, { id: f.id, text: f.text, ok, sekunden, antwort: text, stufe: anpassen(dda).stufe });
    });
  };

  // Lexi bietet nach zwei Explosionen in Folge das Textquiz an
  const [explosionenHier, setExplosionenHier] = useState(0);
  useHilfeAngebot({
    wann: aktiv === "minen" && explosionenHier >= 2,
    schluessel: `minenquiz-textquiz-${spielKey}`,
    text: "Schon zweimal in die Luft geflogen. Willst du die Fragen lieber als einfaches Textquiz beantworten?",
    ja: "📝 Ja, Textquiz",
    onJa: () => setReiter("quiz"),
  });

  const REITER: { id: Reiter; text: string }[] = [
    ...(bearbeiten ? [{ id: "erstellen" as const, text: "✏️ Erstellen" }] : []),
    { id: "minen", text: "💣 Minenfeld" },
    { id: "quiz", text: "📝 Textquiz" },
  ];

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="💣 Minen-Quiz" action={action}>
        Minen findest du wie beim Minesweeper, entschärfen kannst du sie nur mit einer richtigen Antwort. Trittst du auf eine Mine, geht es von vorn los.
      </SimKopf>

      <div className="inline-flex self-start rounded-xl border border-line p-1 bg-surface" role="tablist">
        {REITER.map(r => (
          <button key={r.id} type="button" role="tab" aria-selected={aktiv === r.id} onClick={() => setReiter(r.id)}
            className={`px-3 py-1.5 rounded-lg text-sm font-bold ${aktiv === r.id ? "bg-accent text-accent-fg" : "text-muted hover:bg-surface-hover"}`}>
            {r.text}
          </button>
        ))}
      </div>

      {/* bleibt beim Reiterwechsel stehen: ein ungespeicherter Entwurf geht so nicht verloren */}
      {bearbeiten && (
        <div hidden={aktiv !== "erstellen"}>
          <Erstellen sitzung={sitzung ?? null} onGespeichert={onSitzung!} onSpielen={m => setReiter(m)} />
        </div>
      )}
      {aktiv !== "erstellen" && (
        <>
          {!e.eigene && (
            <p className="text-xs text-muted">
              {lehrkraft ? "Beispielfragen — eigene legst du unter »✏️ Erstellen« fest." : "Beispielfragen — deine Lehrkraft hat noch keine eigenen festgelegt."}
            </p>
          )}
          {aktiv === "minen" ? (
            <Minenfeld key={spielKey} einstellungen={e} verlauf={stand.dda} explosionen={stand.explosionen}
              onAntwort={antwort}
              onExplosion={() => { aendern(explodiert); setExplosionenHier(n => n + 1); }}
              onSieg={(sek, minen) => { aendern(s => gewonnen(s, sek, minen)); setExplosionenHier(0); }}
              onZumQuiz={() => setReiter("quiz")} />
          ) : (
            <Textquiz key={spielKey} fragen={e.fragen} verlauf={stand.dda}
              onAntwort={antwort} onFertig={n => aendern(s => quizFertig(s, n))} />
          )}
          <p className="text-xs text-muted">
            {e.fragen.length} Fragen · {aktiv === "minen" ? `${minenZahl(e)} Minen auf ${e.breite} × ${e.hoehe} Feldern` : "einfaches Textquiz"}
          </p>
        </>
      )}
    </div>
  );
}
