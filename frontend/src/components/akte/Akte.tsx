"use client";
/**
 * Sim »Akte Schulfest« (docs/plan-akte.md): Datenbanken an einem Kriminalfall. Jede Abfrage bewegt die Menge auf dem Hof.
 *
 *   🕵️ Der Fall      sieben Hinweise, sieben Abfragen, eine Anklage
 *   🗂️ Drei Kästen   warum mehrere Tabellen, Schlüssel, eigenes Modell, einfügen, ändern, löschen
 *   ⌨️ SQL           dieselben Fragen von Hand geschrieben
 *   👤 Anonym?       sich selbst in einer Liste ohne Namen finden und die Liste schützen
 */
import { lazy, Suspense, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { FORTSCHRITT, type BlattProps } from "@/lib/akte/sitzung";
import { ereignisName } from "@/lib/lexi/rundgang";

export const BLAETTER = [
  { id: "fall", name: "🕵️ Der Fall", Blatt: lazy(() => import("./Fall")) },
  { id: "kaesten", name: "🗂️ Drei Kästen", Blatt: lazy(() => import("./Kaesten")) },
  { id: "sql", name: "⌨️ SQL", Blatt: lazy(() => import("./SqlBlatt")) },
  { id: "anonym", name: "👤 Anonym?", Blatt: lazy(() => import("./Anonym")) },
] as const satisfies readonly { id: string; name: string; Blatt: ComponentType<BlattProps> }[];

export default function Akte({ action, vorgabe }: { action?: ReactNode; /** TaskCrawler-Station: legt das Blatt fest */ vorgabe?: { reiter?: string } }) {
  const fest = BLAETTER.find(b => b.id === vorgabe?.reiter), [gewaehlt, setGewaehlt] = useState<string>("fall"), blatt = fest ?? BLAETTER.find(b => b.id === gewaehlt)!;
  const [fortschritt, setFortschritt] = useModulSpeicher("akte", FORTSCHRITT);
  useLexiOrt(blatt.id); const lexi = useLexiEreignis(), { melden: fuerSitzung } = useStandMelden("akte", blatt.name);
  // Jede Meldung geht an die Sitzung, Gelöstes und Erkundetes auch an Lexi
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); }, gespielt: fuerSitzung.gespielt,
    erkundet: (text, z) => { fuerSitzung.erkundet(text, z); if (z) lexi(ereignisName("erkundet", z)); },
  }), [fuerSitzung, lexi]);
  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="🕵️ Akte Schulfest" action={action}>Der Goldene Gummistiefel ist weg, und 60 Gäste waren da. Frag die Datenbank: Bei jeder Abfrage läuft die Menge auf dem Hof auseinander.</SimKopf>
        {!fest && <div className="inline-flex flex-wrap self-start rounded-xl border border-line bg-surface p-1">{BLAETTER.map(b => <button key={b.id} type="button" onClick={() => setGewaehlt(b.id)} aria-pressed={blatt.id === b.id} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${blatt.id === b.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>{b.name}</button>)}</div>}
        <Suspense fallback={<p role="status" className="card p-4 text-sm text-muted">Die Akte wird geholt …</p>}><blatt.Blatt fortschritt={fortschritt} aendere={setFortschritt} zuBlatt={fest ? undefined : setGewaehlt} /></Suspense>
      </div>
    </SimMelden.Provider>
  );
}
