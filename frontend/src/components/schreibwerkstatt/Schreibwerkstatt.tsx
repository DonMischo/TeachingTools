"use client";
/**
 * Schreibwerkstatt (MBI Kl. 5/6): ein Text allein schreiben, als Markdown-Datei speichern und öffnen, mit
 * Tabellen, Bildern und Formatvorlagen, dazu geführte Übungen. Aufbau: docs/sim-integration.md.
 *   Schreiben   das eigene Spielkonzept (Entwurf je Person im Browser)
 *   Übungen     Textelemente, Tabelle, Formatvorlage, Gliedern, Rechtschreibung
 *   Spick       Elemente, Eigenschaften, Markdown
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { useGemerkt, usePerson } from "@/hooks/useGemerkt";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { ereignisName } from "@/lib/lexi/rundgang";
import { bereinige } from "@/lib/schreibwerkstatt/vorlagen";
import { leeresDokument, type Dokument } from "@/lib/schreibwerkstatt/datei";
import { gliederung } from "@/lib/schreibwerkstatt/gliederung";
import Schreibblatt from "./Schreibblatt";
import Spick from "./Spick";
import Uebungen, { ALLE_UEBUNGEN } from "./Uebungen";

const REITER = [["schreiben", "✍️ Schreiben"], ["uebungen", "🎓 Übungen"], ["spick", "📘 Spick"]] as const;
type Reiter = (typeof REITER)[number][0];

export default function Schreibwerkstatt({ action, vorgabe }: { action?: ReactNode; vorgabe?: { reiter?: string } }) {
  usePerson(useSimZugang()?.token);
  const fest = REITER.find(([id]) => id === vorgabe?.reiter)?.[0];
  const [gewaehlt, setGewaehlt] = useState<Reiter>("schreiben");
  const reiter = fest ?? gewaehlt;
  const [uebung, setUebung] = useState<string>(ALLE_UEBUNGEN[0].id);

  const [roh, setRoh] = useGemerkt<Dokument>("hp_schreibwerkstatt_konzept", leeresDokument());
  const dok = useMemo<Dokument>(() => ({ ...leeresDokument(), ...roh, stile: bereinige(roh.stile), text: typeof roh.text === "string" ? roh.text : "" }), [roh]);
  const [stand, setStand] = useModulSpeicher("schreibwerkstatt", { geschafft: {} as Record<string, boolean> });

  const ort = reiter === "uebungen" ? `uebung-${uebung}` : reiter;
  useLexiOrt(ort);
  const lexi = useLexiEreignis();
  const aktuell = reiter === "schreiben" ? "Schreibt am Spielkonzept" : reiter === "uebungen" ? `Übung: ${ALLE_UEBUNGEN.find(u => u.id === uebung)?.titel}` : "Spick";
  const { melden: fuerSitzung } = useStandMelden("schreibwerkstatt", aktuell);
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
    gespielt: (id, punkte, text) => fuerSitzung.gespielt(id, punkte, text),
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);

  // Kennzahlen des Spielkonzepts (kein Text) für die Lehrkraft: Zeichen, Kapitel
  const kapitel = gliederung(dok.text).filter(p => p.ebene === 1).length;
  useEffect(() => { if (kapitel >= 3) lexi(ereignisName("erkundet", "kapitel")); }, [kapitel, lexi]);

  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SimKopf titel="✍️ Schreibwerkstatt" action={action}>
          Schreibe allein am Computer, ordne deinen Text in Kapitel und gestalte ihn mit Vorlagen. Deine Datei kannst du speichern und später wieder öffnen.
        </SimKopf>

        {!fest && (
          <div className="inline-flex self-start rounded-xl border border-line bg-surface p-1">
            {REITER.map(([id, name]) => (
              <button key={id} type="button" onClick={() => setGewaehlt(id)} aria-pressed={reiter === id}
                className={`rounded-lg px-3 py-1.5 text-sm font-bold ${reiter === id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
                {name}
              </button>
            ))}
          </div>
        )}

        {reiter === "schreiben" && <Schreibblatt dok={dok} setDok={f => setRoh(r => f({ ...leeresDokument(), ...r, stile: bereinige(r.stile), text: typeof r.text === "string" ? r.text : "" }))} />}
        {reiter === "uebungen" && (
          <Uebungen geschafft={stand.geschafft} gewaehlt={uebung} setGewaehlt={setUebung}
            setGeschafft={id => setStand(s => (s.geschafft[id] ? s : { ...s, geschafft: { ...s.geschafft, [id]: true } }))} />
        )}
        {reiter === "spick" && <Spick />}
      </div>
    </SimMelden.Provider>
  );
}
