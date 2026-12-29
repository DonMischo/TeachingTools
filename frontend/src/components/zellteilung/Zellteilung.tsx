"use client";
/**
 * Sim »Zellteilung von Hand« (docs/plan-zellteilung.md): fünf Blätter über derselben Teilung (lib/zellteilung).
 *
 *   🫧 Mitose        Kopien trennen, Tochterzellen weiterteilen
 *   ✂️ Keimzellen    Paare finden, Enden tauschen, zweimal trennen, befruchten
 *   👯 Geschwister   Verteilung und Tausch, warum keiner dem anderen gleicht
 *   🦋 Zucht         Falter über Generationen kreuzen
 *   🔍 Spuren        Spiel: an fertigen Zellen ablesen, was geschah
 */
import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { ereignisName } from "@/lib/lexi/rundgang";
import { FORTSCHRITT, type BlattProps } from "@/lib/zellteilung/sitzung";

const Mitose = lazy(() => import("./Mitose"));
const Meiose = lazy(() => import("./Meiose"));
const Geschwister = lazy(() => import("./Geschwister"));
const Zucht = lazy(() => import("./Zucht"));
const Spuren = lazy(() => import("./Spuren"));

export const BLAETTER = [
  { id: "mitose", name: "🫧 Mitose", Blatt: Mitose },
  { id: "meiose", name: "✂️ Keimzellen", Blatt: Meiose },
  { id: "geschwister", name: "👯 Geschwister", Blatt: Geschwister },
  { id: "zucht", name: "🦋 Zucht", Blatt: Zucht },
  { id: "spuren", name: "🔍 Spuren", Blatt: Spuren },
] as const satisfies readonly { id: string; name: string; Blatt: React.ComponentType<BlattProps> }[];

export default function Zellteilung({ action, vorgabe }: {
  action?: ReactNode;
  /** TaskCrawler-Station: legt das Blatt fest und blendet die Reiter aus */
  vorgabe?: { reiter?: string };
}) {
  const fest = BLAETTER.find(b => b.id === vorgabe?.reiter), [gewaehlt, setGewaehlt] = useState<string>("mitose"), blatt = fest ?? BLAETTER.find(b => b.id === gewaehlt)!;
  const [fortschritt, setFortschritt] = useModulSpeicher("zellteilung", FORTSCHRITT);
  useLexiOrt(blatt.id);
  const lexi = useLexiEreignis(), { melden: fuerSitzung } = useStandMelden("zellteilung", blatt.name);
  // Jede Meldung geht an die Sitzung, Gelöstes und Erkundetes auch an Lexi
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
    gespielt: fuerSitzung.gespielt,
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);
  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="🫧 Zellteilung von Hand" action={action}>
          Zieh die Chromosomen selbst auseinander. Was dabei schiefgeht, steckt danach in den neuen Zellen.
        </SimKopf>
        {!fest && (
          <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
            {BLAETTER.map(b => (
              <button key={b.id} type="button" onClick={() => setGewaehlt(b.id)} aria-pressed={blatt.id === b.id}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold ${blatt.id === b.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
                {b.name}
              </button>
            ))}
          </div>
        )}
        <Suspense fallback={<p role="status" className="card p-4 text-sm text-muted">Das Glas wird warm …</p>}>
          <blatt.Blatt key={blatt.id} fortschritt={fortschritt} aendere={setFortschritt} />
        </Suspense>
      </div>
    </SimMelden.Provider>
  );
}
