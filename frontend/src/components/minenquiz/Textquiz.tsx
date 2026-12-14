"use client";
/**
 * Die schlichte Form: dieselben Fragen als einfaches Textquiz, ohne Minenfeld.
 * Falsch beantwortete Fragen kommen später wieder; fertig ist, wer alle einmal
 * richtig hatte. Die Reihenfolge wählt dieselbe DDA wie im Minenfeld.
 */
import { useMemo, useState } from "react";
import { STUFEN, type Frage } from "@/lib/minenquiz/fragen";
import { anpassen, waehleFrage, type Antwort } from "@/lib/minenquiz/dda";
import { FrageKarte } from "./FrageKarte";
import { useBegleiterin } from "@/contexts/BegleiterinContext";

export function Textquiz({ fragen, verlauf, onAntwort, onFertig }: {
  fragen: Frage[];
  verlauf: Antwort[];
  onAntwort: (f: Frage, ok: boolean, antwort: string, sekunden: number) => void;
  onFertig: (anzahl: number) => void;
}) {
  const [topf, setTopf] = useState<Frage[]>(fragen);
  const [verpatzt, setVerpatzt] = useState<string | undefined>();
  const anpassung = useMemo(() => anpassen(verlauf), [verlauf]);
  // Die Frage bleibt stehen, bis »Weiter« gedrückt ist — sonst wechselt sie mit dem Verlauf.
  const [aktuell, setAktuell] = useState<{ frage: Frage; helfen: boolean } | null>(() => {
    const f = waehleFrage(fragen, anpassung.ziel);
    return f ? { frage: f, helfen: anpassung.helfen } : null;
  });
  const [geloest, setGeloest] = useState(false);
  const [nr, setNr] = useState(0);
  const { zeige } = useBegleiterin();
  const richtig = fragen.length - topf.length;

  const neu = () => {
    setNr(n => n + 1);
    setTopf(fragen);
    setVerpatzt(undefined);
    const f = waehleFrage(fragen, anpassung.ziel);
    setAktuell(f ? { frage: f, helfen: anpassung.helfen } : null);
  };

  const weiter = () => {
    setNr(n => n + 1);
    const f = waehleFrage(topf, anpassung.ziel, Math.random, verpatzt);
    setAktuell(f ? { frage: f, helfen: anpassung.helfen } : null);
    if (!f) { onFertig(fragen.length); zeige("freuen"); }
  };

  return (
    <div className="flex flex-col gap-3 max-w-xl">
      <div className="flex items-center gap-3 text-sm">
        <span>✔ {richtig} von {fragen.length} richtig</span>
        <span className="text-muted ml-auto" title="Schwierigkeit der nächsten Frage (passt sich an)">📶 {STUFEN[anpassung.stufe]}</span>
      </div>
      <div className="h-2 rounded-full bg-surface-hover overflow-hidden" aria-hidden>
        <div className="h-full bg-ok transition-all" style={{ width: `${(100 * richtig) / Math.max(1, fragen.length)}%` }} />
      </div>
      {aktuell ? (
        <FrageKarte key={nr} frage={aktuell.frage} helfen={aktuell.helfen}
          kopf={`📝 Frage ${Math.min(fragen.length, richtig + 1)} von ${fragen.length}`}
          onAntwort={(ok, antwort, sek) => {
            onAntwort(aktuell.frage, ok, antwort, sek);
            setGeloest(ok);
            if (ok) {
              setTopf(t => t.filter(f => f.id !== aktuell.frage.id));
              setVerpatzt(undefined);
              return { ok, titel: "✅ Richtig!" };
            }
            setVerpatzt(aktuell.frage.id);
            return { ok, titel: "❌ Leider falsch", text: "Die Frage kommt später noch einmal." };
          }}
          onWeiter={weiter}
          weiterText={geloest && topf.length === 0 ? "Fertig" : "Nächste Frage"} />
      ) : (
        <div className="card p-5 text-center flex flex-col gap-2">
          <div className="text-4xl">🎉</div>
          <p className="text-lg font-black">Alle {fragen.length} Fragen richtig!</p>
          <button type="button" className="btn-primary self-center" onClick={neu}>Nochmal</button>
        </div>
      )}
    </div>
  );
}
