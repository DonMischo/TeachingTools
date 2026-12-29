"use client";
/**
 * Sim »Der Berg« (docs/plan-berg.md): Aktivierungsenergie, Katalysator und Reaktionstempo als Landschaft.
 *
 *   ⛰️ Der Berg          Papierrelief in 3D, von der Seite das Energiediagramm
 *   🔥 Zünden            die frei werdende Wärme bleibt bei den Kugeln
 *   🏁 Wettrennen        Temperatur, Menge, Oberfläche, Katalysator im Vergleich
 *   📐 Diagramm lesen    Eₐ und ΔH mit Vorzeichen
 *   🔢 Echte Zahlen      Wasserstoffperoxid
 */
import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { FORTSCHRITT, type BlattProps } from "@/lib/berg/sitzung";
import { ereignisName } from "@/lib/lexi/rundgang";

const Relief = lazy(() => import("./Relief")), Zuenden = lazy(() => import("./Zuenden")), Wettrennen = lazy(() => import("./Wettrennen")), Lesen = lazy(() => import("./Lesen")), Zahlen = lazy(() => import("./Zahlen"));
export const BLAETTER = [
  { id: "berg", name: "⛰️ Der Berg", Blatt: Relief },
  { id: "zuenden", name: "🔥 Zünden", Blatt: Zuenden },
  { id: "rennen", name: "🏁 Wettrennen", Blatt: Wettrennen },
  { id: "lesen", name: "📐 Diagramm lesen", Blatt: Lesen },
  { id: "zahlen", name: "🔢 Echte Zahlen", Blatt: Zahlen },
] as const satisfies readonly { id: string; name: string; Blatt: React.ComponentType<BlattProps> }[];

export default function Berg({ action, vorgabe }: { action?: ReactNode; /** TaskCrawler-Station: legt das Blatt fest */ vorgabe?: { reiter?: string } }) {
  const fest = BLAETTER.find(b => b.id === vorgabe?.reiter), [gewaehlt, setGewaehlt] = useState<string>("berg"), blatt = fest ?? BLAETTER.find(b => b.id === gewaehlt)!;
  const [fortschritt, setFortschritt] = useModulSpeicher("berg", FORTSCHRITT); useLexiOrt(blatt.id);
  const lexi = useLexiEreignis(), { melden: fuerSitzung } = useStandMelden("berg", blatt.name);
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); }, gespielt: fuerSitzung.gespielt,
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);
  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="⛰️ Der Berg" action={action}>Warum brennt Holz nicht von allein, obwohl dabei Energie frei wird? Jede Reaktion muss erst über einen Berg. Heize, zünde oder such einen niedrigeren Pass.</SimKopf>
        {!fest && <div className="inline-flex flex-wrap self-start rounded-xl border border-line bg-surface p-1">{BLAETTER.map(b => <button key={b.id} type="button" onClick={() => setGewaehlt(b.id)} aria-pressed={blatt.id === b.id} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${blatt.id === b.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{b.name}</button>)}</div>}
        <Suspense fallback={<p role="status" className="card p-4 text-sm text-muted">Das Gebirge wird aufgebaut …</p>}><blatt.Blatt fortschritt={fortschritt} aendere={setFortschritt} /></Suspense>
      </div>
    </SimMelden.Provider>
  );
}
