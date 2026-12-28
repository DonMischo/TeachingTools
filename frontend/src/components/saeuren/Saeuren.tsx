"use client";
/**
 * Sim »Säuren und Basen« (docs/plan-saeuren.md): sieben Blätter über derselben Rechnung (lib/saeuren).
 *
 *   🍋 Was ist sauer?       Alltagsstoffe und sechs Indikatoren
 *   🔟 Zehnmal mehr         ein Würfel mit genau einem Ion, Verdünnungsreihe
 *   🔬 Teilchen             was beim Lösen entsteht, was leitet, Protonen verschieben
 *   ⚗️ Versuche             vorhersagen, zusehen, erklären
 *   💧 Tropfen für Tropfen  Titration mit Schlieren, Lupe und Kurve
 *   🧩 Formeln              H⁺ und OH⁻ paaren, bis die Gleichung aufgeht
 *   🌫️ Das blinde Becken    Spiel, allein oder mit der Klasse
 */
import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { ereignisName } from "@/lib/lexi/rundgang";
import { FORTSCHRITT, type BlattProps } from "@/lib/saeuren/sitzung";

const Stoffe = lazy(() => import("./Stoffe"));
const Zehnmal = lazy(() => import("./Zehnmal"));
const Teilchen = lazy(() => import("./Teilchen"));
const Versuche = lazy(() => import("./Versuche"));
const Tropfen = lazy(() => import("./Tropfen"));
const Formeln = lazy(() => import("./Formeln"));
const Becken = lazy(() => import("./Becken"));

export const BLAETTER = [
  { id: "stoffe", name: "🍋 Was ist sauer?", Blatt: Stoffe },
  { id: "zehnmal", name: "🔟 Zehnmal mehr", Blatt: Zehnmal },
  { id: "teilchen", name: "🔬 Teilchen", Blatt: Teilchen },
  { id: "versuche", name: "⚗️ Versuche", Blatt: Versuche },
  { id: "tropfen", name: "💧 Tropfen für Tropfen", Blatt: Tropfen },
  { id: "formeln", name: "🧩 Formeln", Blatt: Formeln },
  { id: "becken", name: "🌫️ Das blinde Becken", Blatt: Becken },
] as const satisfies readonly { id: string; name: string; Blatt: React.ComponentType<BlattProps> }[];

export default function Saeuren({ action, vorgabe }: {
  action?: ReactNode;
  /** TaskCrawler-Station: legt das Blatt fest und blendet die Reiter aus */
  vorgabe?: { reiter?: string };
}) {
  const fest = BLAETTER.find(b => b.id === vorgabe?.reiter);
  const [gewaehlt, setGewaehlt] = useState<string>("stoffe");
  const blatt = fest ?? BLAETTER.find(b => b.id === gewaehlt)!;
  const [fortschritt, setFortschritt] = useModulSpeicher("saeuren", FORTSCHRITT);
  useLexiOrt(blatt.id);
  const lexi = useLexiEreignis();
  const { melden: fuerSitzung } = useStandMelden("saeuren", blatt.name);
  // Jede Meldung geht an die Sitzung, Gelöstes und Erkundetes auch an Lexi.
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
    gespielt: fuerSitzung.gespielt,
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);

  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="🍋 Säuren und Basen" action={action}>
          Was macht eine Lösung sauer, und wie wird sie wieder neutral? Probiere es am Labortisch aus und schau den Teilchen dabei zu.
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
        <Suspense fallback={<p role="status" className="card p-4 text-sm text-muted">Der Labortisch wird aufgebaut …</p>}>
          <blatt.Blatt fortschritt={fortschritt} aendere={setFortschritt} />
        </Suspense>
      </div>
    </SimMelden.Provider>
  );
}
