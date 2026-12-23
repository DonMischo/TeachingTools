"use client";
/**
 * Lebende Tabelle: eine Tabellenkalkulation, die zeigt, woraus eine Zelle liest.
 *   📋 Tabellenblatt   Vorlagen zum Ausprobieren
 *   🕵️ Fälle           drei Aufgaben, die nur mit echten Formeln bestehen
 */
import { useMemo, useState, type ReactNode } from "react";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { ereignisName } from "@/lib/lexi/rundgang";
import { FAELLE } from "@/lib/tabelle/faelle";
import type { Blatt } from "@/lib/tabelle/rechnen";
import { VORLAGEN } from "@/lib/tabelle/vorlagen";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import Faelle from "./Faelle";
import Tabellenblatt from "./Tabellenblatt";

export const BLAETTER = [
  { id: "blatt", icon: "📋", label: "Tabellenblatt" },
  { id: "faelle", icon: "🕵️", label: "Fälle" },
] as const;
type Reiter = (typeof BLAETTER)[number]["id"];

type Stand = { vorlage: string; blaetter: Record<string, Blatt>; faelle: Record<string, Blatt>; geschafft: string[] };
const START: Stand = { vorlage: "handyzeit", blaetter: {}, faelle: {}, geschafft: [] };

const istObjekt = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const istBlatt = (x: unknown): x is Blatt => istObjekt(x) && Object.values(x).every(v => typeof v === "string");
const nurBlaetter = (x: unknown): Record<string, Blatt> =>
  istObjekt(x) ? Object.fromEntries(Object.entries(x).filter((e): e is [string, Blatt] => istBlatt(e[1]))) : {};

/** Der gemerkte Stand kommt aus Browser oder Server, also ohne Gewähr. */
function lies(x: Partial<Stand>): Stand {
  return {
    vorlage: VORLAGEN.some(v => v.id === x.vorlage) ? x.vorlage! : VORLAGEN[0].id,
    blaetter: nurBlaetter(x.blaetter),
    faelle: nurBlaetter(x.faelle),
    geschafft: Array.isArray(x.geschafft) ? x.geschafft.filter(g => typeof g === "string") : [],
  };
}

export default function Tabelle({ action, vorgabe }: { action?: ReactNode; vorgabe?: Vorgabe }) {
  const festerFall = wahl(vorgabe, "fall", FAELLE.map(f => f.id));
  const festerReiter = festerFall ? "faelle" : wahl(vorgabe, "reiter", BLAETTER.map(b => b.id));
  const [gewaehlt, setGewaehlt] = useState<Reiter>("blatt");
  const reiter = festerReiter ?? gewaehlt;
  const b = BLAETTER.find(x => x.id === reiter)!;

  const [roh, setRoh] = useModulSpeicher("tabelle", START);
  const stand = useMemo(() => lies(roh), [roh]);
  const aendern = (f: (s: Stand) => Partial<Stand>) => setRoh(alt => { const s = lies(alt); return { ...s, ...f(s) }; });

  const { melden: fuerSitzung } = useStandMelden("tabelle", `${b.icon} ${b.label}`);
  // Lexis Rundgänge (src/module/tabelle/lexi.json)
  useLexiOrt(reiter);
  const lexi = useLexiEreignis();
  const melden = useMemo<Melden>(() => ({
    ...fuerSitzung,
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);

  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="📋 Lebende Tabelle" action={action}>
          Eine Zelle zeigt ein Ergebnis, und Ergebnisse hängen voneinander ab. Bau Formeln, zieh sie über das Blatt
          und sieh zu, wie eine Änderung durch die Tabelle läuft.
        </SimKopf>
        {!festerReiter && (
          <div className="inline-flex self-start rounded-xl border border-line p-1 bg-surface">
            {BLAETTER.map(x => (
              <button key={x.id} type="button" aria-pressed={reiter === x.id} onClick={() => setGewaehlt(x.id)}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold ${reiter === x.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
                {x.icon} {x.label}
              </button>
            ))}
          </div>
        )}
        {reiter === "blatt" ? (
          <Tabellenblatt vorlage={stand.vorlage} blaetter={stand.blaetter}
            waehle={vorlage => aendern(() => ({ vorlage }))}
            setze={(id, blatt) => aendern(s => ({ blaetter: { ...s.blaetter, [id]: blatt } }))} />
        ) : (
          <Faelle fest={festerFall} blaetter={stand.faelle} erledigt={stand.geschafft}
            setze={(id, blatt) => aendern(s => ({ faelle: { ...s.faelle, [id]: blatt } }))}
            erledige={id => aendern(s => ({ geschafft: s.geschafft.includes(id) ? s.geschafft : [...s.geschafft, id] }))} />
        )}
      </div>
    </SimMelden.Provider>
  );
}
