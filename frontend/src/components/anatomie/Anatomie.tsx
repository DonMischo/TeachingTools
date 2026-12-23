"use client";
/**
 * Sim »Anatomie« (docs/plan-anatomie.md): Reiter »Auge«, »Linse und Bild« und »Ohr« mit je mehreren
 * Blättern, dazu »Knochen« (alle 206 als Liste). Im Kopf wählt man Namen und Klasse der Beschriftung.
 */
import { useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden } from "@/hooks/useSimStand";
import { KNOCHEN } from "@/lib/anatomie/knochen";
import type { TeilImBild } from "@/lib/anatomie/typen";
import { AUGE } from "./auge/blaetter";
import { Blaetter, type BlattEintrag } from "./Blaetter";
import { Einstellungen, STANDARD, useAngesehen } from "./Einstellungen";
import { LINSE } from "./linse/blaetter";
import { OHR } from "./ohr/blaetter";
import { TeileListe } from "./TeileListe";
import { TeilKarte } from "./TeilKarte";

const REITER: { id: string; name: string; blaetter?: BlattEintrag[] }[] = [
  { id: "auge", name: "👁️ Auge", blaetter: AUGE },
  { id: "linse", name: "🔍 Linse und Bild", blaetter: LINSE },
  { id: "ohr", name: "👂 Ohr", blaetter: OHR },
  { id: "knochen", name: "🦴 Knochen" },
];
const NAMEN = [["alltag", "Alltag"], ["fach", "Fachsprache"]] as const;
const KLASSEN = [6, 8, 10] as const;

function Knochen() {
  const angesehen = useAngesehen();
  const [gewaehlt, setGewaehlt] = useState<TeilImBild | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">206 Knochen im Körper eines Erwachsenen. Das Skelett zum Antippen kommt als Nächstes.</p>
      <div className="grid gap-4 md:grid-cols-2 items-start">
        <div className="card p-3">
          <TeileListe teile={KNOCHEN} gewaehlt={gewaehlt?.teil ?? null}
            onWahl={id => { setGewaehlt({ teil: id }); angesehen(id); }} />
        </div>
        <div className="md:sticky md:top-4"><TeilKarte gewaehlt={gewaehlt} /></div>
      </div>
    </div>
  );
}

export default function Anatomie({ action, vorgabe }: { action?: ReactNode; vorgabe?: { reiter?: string; blatt?: string } }) {
  // Ein Blatt ohne Reiter gehört zum Auge.
  const fest = REITER.find(r => r.id === (vorgabe?.reiter ?? (vorgabe?.blatt ? "auge" : "")));
  const [gewaehlt, setGewaehlt] = useState(REITER[0]);
  const reiter = fest ?? gewaehlt;
  const [blatt, setBlatt] = useState("");
  const [einstellung, setEinstellung] = useModulSpeicher("anatomie", STANDARD);
  const { melden } = useStandMelden("anatomie", reiter.blaetter ? `${reiter.name}: ${blatt}` : reiter.name);

  const schalter = <T extends string | number>(titel: string, werte: readonly (readonly [T, string])[], wert: T, setze: (w: T) => void) => (
    <div role="group" aria-label={titel} className="flex items-center gap-1">
      <span className="text-xs text-muted">{titel}</span>
      {werte.map(([w, text]) => (
        <button key={w} type="button" onClick={() => setze(w)} aria-pressed={wert === w} className={`chip ${wert === w ? "chip-on" : ""}`}>
          {text}
        </button>
      ))}
    </div>
  );

  return (
    <SimMelden.Provider value={melden}>
      <Einstellungen.Provider value={einstellung}>
        <div className="page">
          <SimKopf titel="🦴 Anatomie" action={(
            <>
              {schalter("Namen", NAMEN, einstellung.namen, namen => setEinstellung(e => ({ ...e, namen })))}
              {schalter("Beschriftung für Klasse", KLASSEN.map(k => [k, String(k)] as const), einstellung.klasse,
                klasse => setEinstellung(e => ({ ...e, klasse })))}
              {action}
            </>
          )}>
            Schau in deinen Körper: Tippe Teile an und finde heraus, wie sie heißen und was sie tun.
          </SimKopf>

          {!fest && (
            <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
              {REITER.map(r => (
                <button key={r.id} type="button" onClick={() => setGewaehlt(r)} aria-pressed={reiter === r}
                  className={`px-3 py-1.5 rounded-lg text-sm font-bold ${reiter === r ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
                  {r.name}
                </button>
              ))}
            </div>
          )}

          {reiter.blaetter
            ? <Blaetter key={reiter.id} blaetter={reiter.blaetter} blatt={vorgabe?.blatt} onBlatt={setBlatt} />
            : <Knochen />}
        </div>
      </Einstellungen.Provider>
    </SimMelden.Provider>
  );
}
