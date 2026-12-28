"use client";
/**
 * Sim »Klima« (docs/plan-klima.md): neun Blätter über derselben Rechnung (lib/klima).
 *
 *   ☀️ Strahlen und Luft    was durchkommt, was gestreut und was aufgenommen wird
 *   🌡️ Thermostat Erde      rein und raus, Albedo und Treibhausgase
 *   🏭 Mensch und CO₂       natürlich oder menschengemacht, Ausstoß bis 2200
 *   🧪 Modellversuche       Analogieversuche mit ihren Grenzen
 *   ⛄ Kippen               Schneeball, Rückkopplungen, Kippelemente
 *   🛰️ Planetenwache        Spiel: eine Erde bewohnbar halten
 *   📊 Klimadiagramme       lesen, vergleichen, zeichnen
 *   🏝️ Klimafaktoren        Wetterstation auf einem erfundenen Kontinent
 *   🧭 Wo bin ich?          Spiel: Diagramm lesen, Globus eingrenzen, tippen
 */
import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { ereignisName } from "@/lib/lexi/rundgang";
import { FORTSCHRITT, type BlattProps } from "@/lib/klima/sitzung";

const Strahlen = lazy(() => import("./Strahlen"));
const Bilanz = lazy(() => import("./Bilanz"));
const Mensch = lazy(() => import("./Mensch"));
const Versuche = lazy(() => import("./Versuche"));
const Kippen = lazy(() => import("./Kippen"));
const Wache = lazy(() => import("./Wache"));
const Diagramme = lazy(() => import("./Diagramme"));
const Faktoren = lazy(() => import("./Faktoren"));
const Raten = lazy(() => import("./Raten"));

export const BLAETTER = [
  { id: "strahlen", name: "☀️ Strahlen und Luft", Blatt: Strahlen },
  { id: "bilanz", name: "🌡️ Thermostat Erde", Blatt: Bilanz },
  { id: "mensch", name: "🏭 Mensch und CO₂", Blatt: Mensch },
  { id: "versuche", name: "🧪 Modellversuche", Blatt: Versuche },
  { id: "kippen", name: "⛄ Kippen", Blatt: Kippen },
  { id: "wache", name: "🛰️ Planetenwache", Blatt: Wache },
  { id: "diagramme", name: "📊 Klimadiagramme", Blatt: Diagramme },
  { id: "faktoren", name: "🏝️ Klimafaktoren", Blatt: Faktoren },
  { id: "raten", name: "🧭 Wo bin ich?", Blatt: Raten },
] as const satisfies readonly { id: string; name: string; Blatt: React.ComponentType<BlattProps> }[];

export default function Klima({ action, vorgabe }: {
  action?: ReactNode;
  /** TaskCrawler-Station: legt das Blatt fest und blendet die Reiter aus */
  vorgabe?: { reiter?: string };
}) {
  const fest = BLAETTER.find(b => b.id === vorgabe?.reiter);
  const [gewaehlt, setGewaehlt] = useState<string>("strahlen");
  const blatt = fest ?? BLAETTER.find(b => b.id === gewaehlt)!;
  const [fortschritt, setFortschritt] = useModulSpeicher("klima", FORTSCHRITT);
  useLexiOrt(blatt.id);
  const lexi = useLexiEreignis();
  const { melden: fuerSitzung } = useStandMelden("klima", blatt.name);
  // Jede Meldung geht an die Sitzung, Gelöstes und Erkundetes auch an Lexi.
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
    gespielt: fuerSitzung.gespielt,
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);

  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="🌍 Klima" action={action}>
          Warum ist es auf der Erde so warm, wie es ist, und warum nicht überall gleich? Dreh selbst an Sonne, Luft und Eis.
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
        <Suspense fallback={<p role="status" className="card p-4 text-sm text-muted">Die Erde dreht sich ins Bild …</p>}>
          <blatt.Blatt fortschritt={fortschritt} aendere={setFortschritt} />
        </Suspense>
      </div>
    </SimMelden.Provider>
  );
}
