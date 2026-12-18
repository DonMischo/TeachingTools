"use client";
/**
 * Angelegt mit `npm run neu-sim nachbarzahlen` (Aufbau: docs/sim-integration.md). Inhalt ersetzen, die
 * Anschlüsse behalten: SimKopf mit `action`, `vorgabe` (TaskCrawler-Station), Stand im Konto
 * (useModulSpeicher) und Meldung an die Sitzung (useStandMelden → lib/nachbarzahlen/sitzung.ts).
 */
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { useStandMelden, type Melden } from "@/hooks/useSimStand";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { ereignisName } from "@/lib/lexi/rundgang";

export const REITER = [["ausprobieren", "🔍 Ausprobieren"], ["ueben", "✏️ Üben"]] as const;
type Reiter = (typeof REITER)[number][0];

/** Die Aufgaben folgen fest aufeinander: gleiche Zahl auf jedem Gerät, nichts Zufälliges beim Laden. */
export const aufgabe = (geloest: number) => (geloest * 37 + 8) % 99 + 1;

export default function Nachbarzahlen({ action, vorgabe }: { action?: ReactNode; vorgabe?: { reiter?: string } }) {
  const fest = REITER.find(([id]) => id === vorgabe?.reiter)?.[0];
  const [gewaehlt, setGewaehlt] = useState<Reiter>("ausprobieren");
  const reiter = fest ?? gewaehlt;

  const [zahl, setZahl] = useState(10);
  const [antwort, setAntwort] = useState("");
  const [falsch, setFalsch] = useState(false);
  const [stand, setStand, bereit] = useModulSpeicher("nachbarzahlen", { geloest: 0 });
  const { melden: fuerSitzung } = useStandMelden("nachbarzahlen", reiter === "ueben" ? "Üben" : "Ausprobieren");
  // Lexis Rundgänge (src/module/nachbarzahlen/lexi.json): welches Blatt, und was gelöst wurde
  useLexiOrt(reiter);
  const lexi = useLexiEreignis();
  const melden = useMemo<Melden>(() => ({
    ...fuerSitzung,
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
  }), [fuerSitzung, lexi]);

  const frage = aufgabe(stand.geloest);
  const pruefen = (e: FormEvent) => {
    e.preventDefault();
    if (!bereit || antwort.trim() === "") return;
    const richtig = Number(antwort) === frage + 1;
    melden.geloest("nachfolger", richtig, `Nachfolger von ${frage}: ${antwort.trim()}`);
    setFalsch(!richtig);
    if (richtig) {
      setStand(s => ({ ...s, geloest: s.geloest + 1 }));
      setAntwort("");
    }
  };

  return (
    <div className="page">
      <SimKopf titel={"🔢 Nachbarzahlen"} action={action}>
        Jede Zahl hat einen Vorgänger und einen Nachfolger.
      </SimKopf>

      {!fest && (
        <div className="inline-flex self-start rounded-xl border border-line p-1 bg-surface">
          {REITER.map(([id, name]) => (
            <button key={id} type="button" onClick={() => setGewaehlt(id)} aria-pressed={reiter === id}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold ${reiter === id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
              {name}
            </button>
          ))}
        </div>
      )}

      {reiter === "ausprobieren" ? (
        <section className="card p-4 flex flex-col gap-3 max-w-xl">
          <label className="label" htmlFor="nachbarzahlen-regler">Zahl wählen</label>
          <input id="nachbarzahlen-regler" type="range" min={1} max={99} value={zahl} onChange={e => setZahl(Number(e.target.value))} />
          <p className="text-2xl font-black text-center">
            <span className="text-muted">{zahl - 1}</span> · {zahl} · <span className="text-muted">{zahl + 1}</span>
          </p>
        </section>
      ) : (
        <form onSubmit={pruefen} className="card p-4 flex flex-col gap-3 max-w-xl">
          <label className="label" htmlFor="nachbarzahlen-antwort">Welche Zahl kommt nach {frage}?</label>
          <div className="flex gap-2">
            <input id="nachbarzahlen-antwort" className="input" inputMode="numeric" value={antwort}
              onChange={e => { setAntwort(e.target.value); setFalsch(false); }} />
            <button type="submit" className="btn-primary" disabled={!bereit}>Prüfen</button>
          </div>
          {falsch && <p className="text-sm font-bold text-bad">Noch nicht. Zähle von {frage} einen Schritt weiter.</p>}
          <p className="text-sm text-muted">Schon gelöst: {stand.geloest}</p>
        </form>
      )}
    </div>
  );
}
