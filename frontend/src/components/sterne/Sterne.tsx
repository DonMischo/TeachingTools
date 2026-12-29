"use client";
/**
 * Sim »Sternenleben« (docs/plan-sterne.md): Aus der Masse folgen Farbe, Größe, Lebensdauer und Ende eines Sterns.
 * Sieben Blätter: Leben, Größenvergleich, Farbe und HR-Diagramm, Sternhaufen, Sonne, echte Bilder, neue Forschung.
 */
import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { FORTSCHRITT, type BlattProps } from "@/lib/sterne/sitzung";
import { ereignisName } from "@/lib/lexi/rundgang";

const Leben = lazy(() => import("./Leben")), Groessen = lazy(() => import("./Groessen")), Farbe = lazy(() => import("./Farbe")), Haufen = lazy(() => import("./Haufen")), Sonne = lazy(() => import("./Sonne")), Bilder = lazy(() => import("./Bilder")), Neu = lazy(() => import("./Neu"));
export const BLAETTER = [
  { id: "leben", name: "🌟 Ein Sternenleben", Blatt: Leben },
  { id: "groessen", name: "📏 Größenvergleich", Blatt: Groessen },
  { id: "farbe", name: "🌈 Farbe und Temperatur", Blatt: Farbe },
  { id: "haufen", name: "⏳ Sternhaufen", Blatt: Haufen },
  { id: "sonne", name: "☀️ Unsere Sonne", Blatt: Sonne },
  { id: "bilder", name: "🔭 Echte Bilder", Blatt: Bilder },
  { id: "neu", name: "📰 Neu erforscht", Blatt: Neu },
] as const satisfies readonly { id: string; name: string; Blatt: React.ComponentType<BlattProps> }[];

export default function Sterne({ action, vorgabe }: { action?: ReactNode; /** TaskCrawler-Station: legt das Blatt fest */ vorgabe?: { reiter?: string } }) {
  const fest = BLAETTER.find(b => b.id === vorgabe?.reiter), [gewaehlt, setGewaehlt] = useState<string>("leben"), blatt = fest ?? BLAETTER.find(b => b.id === gewaehlt)!;
  const [fortschritt, setFortschritt] = useModulSpeicher("sterne", FORTSCHRITT); useLexiOrt(blatt.id);
  const lexi = useLexiEreignis(), { melden: fuerSitzung } = useStandMelden("sterne", blatt.name);
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); }, gespielt: fuerSitzung.gespielt,
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);
  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="🌟 Sternenleben" action={action}>Wähle eine einzige Zahl, die Masse. Sie entscheidet, welche Farbe ein Stern hat, wie groß er wird, wie lange er lebt und wie er endet.</SimKopf>
        {!fest && <div className="inline-flex flex-wrap self-start rounded-xl border border-line bg-surface p-1">{BLAETTER.map(b => <button key={b.id} type="button" onClick={() => setGewaehlt(b.id)} aria-pressed={blatt.id === b.id} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${blatt.id === b.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{b.name}</button>)}</div>}
        <Suspense fallback={<p role="status" className="card p-4 text-sm text-muted">Die Sterne gehen auf …</p>}><blatt.Blatt fortschritt={fortschritt} aendere={setFortschritt} /></Suspense>
      </div>
    </SimMelden.Provider>
  );
}
