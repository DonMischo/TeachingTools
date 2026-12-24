"use client";
/**
 * Sim »Anatomie« (docs/plan-anatomie.md): Reiter »Auge«, »Linse und Bild« und »Ohr« mit je mehreren
 * Blättern, dazu »Skelett« mit allen 206 Knochen und »Muskeln«, »Organe« und »Adern und Nerven« zum
 * schichtweisen Abnehmen. Im Kopf wählt man Namen und Klasse der Beschriftung. In einer Sitzung oder
 * an einer Station kann die Lehrkraft Blätter, Klasse, Namen und einen Auftrag vorgeben (lib/anatomie/vorgabe.ts).
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { SimKopf } from "@/components/SimKopf";
import { useAuth } from "@/contexts/AuthContext";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { KLASSEN, liesVorgabe, NAMEN } from "@/lib/anatomie/vorgabe";
import { api } from "@/lib/api";
import { ereignisName } from "@/lib/lexi/rundgang";
import { ADERN_BLAETTER } from "./adern/blaetter";
import { AUGE } from "./auge/blaetter";
import { Blaetter, type BlattEintrag } from "./Blaetter";
import { Einstellungen, STANDARD } from "./Einstellungen";
import { LINSE } from "./linse/blaetter";
import { MUSKELN_BLAETTER } from "./muskeln/blaetter";
import { OHR } from "./ohr/blaetter";
import { ORGANE_BLAETTER } from "./organe/blaetter";
import { SKELETT } from "./skelett/blaetter";

export const REITER: { id: string; name: string; blaetter: BlattEintrag[] }[] = [
  { id: "auge", name: "👁️ Auge", blaetter: AUGE },
  { id: "linse", name: "🔍 Linse und Bild", blaetter: LINSE },
  { id: "ohr", name: "👂 Ohr", blaetter: OHR },
  { id: "knochen", name: "🦴 Skelett", blaetter: SKELETT },
  { id: "muskeln", name: "💪 Muskeln", blaetter: MUSKELN_BLAETTER },
  { id: "organe", name: "🫀 Organe", blaetter: ORGANE_BLAETTER },
  { id: "adern", name: "🩸 Adern und Nerven", blaetter: ADERN_BLAETTER },
];
/** Alle Blätter als »<reiter>/<blatt>«, ohne das gesperrte */
export const BLAETTER_IDS = REITER.flatMap(r => r.blaetter.filter(b => !b.gesperrt).map(b => `${r.id}/${b.id}`));

export default function Anatomie({ action, vorgabe }: {
  action?: ReactNode;
  /** TaskCrawler-Station; dann zählen die Einstellungen der Sitzung nicht */
  vorgabe?: { reiter?: string; blatt?: string; klasse?: string | number; namen?: string };
}) {
  // Lernende in einer Sitzung: die Einstellungen der Lehrkraft einmal holen. Geht das nicht, ist alles offen.
  const zugang = useSimZugang();
  const code = vorgabe ? undefined : zugang?.code;
  const [geholt, setGeholt] = useState<{ code: string; settings?: unknown }>();
  useEffect(() => {
    if (!code) return;
    // Eine späte Antwort zum alten Code darf die neue nicht überschreiben.
    let aus = false;
    const fertig = (settings?: unknown) => { if (!aus) setGeholt({ code, settings }); };
    api.toolSessions.get(code).then(s => fertig(s.settings), () => fertig());
    return () => { aus = true; };
  }, [code]);
  const laedt = !!code && geholt?.code !== code;
  const regel = liesVorgabe(vorgabe ?? (code ? geholt?.settings : undefined), BLAETTER_IDS);
  const { auth } = useAuth();
  const lehrkraft = auth?.role === "teacher" || auth?.role === "admin";
  const offen = REITER.map(r => ({
    ...r,
    blaetter: r.blaetter.filter(b => (b.gesperrt
      ? regel.fortpflanzung || lehrkraft
      : !regel.blaetter || regel.blaetter.includes(`${r.id}/${b.id}`))),
  })).filter(r => r.blaetter.length);

  // Ein Blatt ohne Reiter gehört zum Auge.
  const fest = offen.find(r => r.id === (vorgabe?.reiter ?? (vorgabe?.blatt ? "auge" : "")));
  const [gewaehlt, setGewaehlt] = useState("");
  const reiter = fest ?? offen.find(r => r.id === gewaehlt) ?? offen[0];
  const [blatt, setBlatt] = useState<BlattEintrag>();
  const [eigen, setEinstellung] = useModulSpeicher("anatomie", STANDARD);
  // Vorgegebenes gilt nur hier: der eigene gespeicherte Stand bleibt, wie er ist.
  const namen = regel.namen ?? eigen.namen;
  const klasse = regel.klasse ?? eigen.klasse;
  const einstellung = useMemo(() => ({ namen, klasse }), [namen, klasse]);
  // Lexis Rundgänge (src/module/anatomie/lexi.json). Gleich nach einem Reiterwechsel ist `blatt` noch das alte,
  // und manche Kennungen gibt es in zwei Reitern: dann gilt noch kein Ort.
  useLexiOrt(blatt && reiter.blaetter.includes(blatt) ? `${reiter.id}-${blatt.id}` : null);
  const lexi = useLexiEreignis();
  const { melden: fuerSitzung } = useStandMelden("anatomie", `${reiter.name}: ${blatt?.titel ?? ""}`);
  // Jede Meldung geht an die Sitzung, Gelöstes und Erkundetes auch an Lexi.
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
    gespielt: fuerSitzung.gespielt,
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);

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

  const vorgegeben = (text: string) => <span className="text-xs text-muted">{text}, von deiner Lehrkraft eingestellt</span>;

  if (laedt) return <div className="page"><p role="status" className="card p-4 text-sm text-muted">Die Anatomie wird geladen …</p></div>;

  return (
    <SimMelden.Provider value={melden}>
      <Einstellungen.Provider value={einstellung}>
        <div className="page">
          <SimKopf titel="🦴 Anatomie" action={(
            <>
              {regel.namen
                ? vorgegeben(`Namen: ${NAMEN.find(([n]) => n === namen)![1]}`)
                : schalter("Namen", NAMEN, namen, namen => setEinstellung(e => ({ ...e, namen })))}
              {regel.klasse
                ? vorgegeben(`Klasse ${klasse}`)
                : schalter("Beschriftung für Klasse", KLASSEN.map(k => [k, String(k)] as const), klasse,
                  klasse => setEinstellung(e => ({ ...e, klasse })))}
              {action}
            </>
          )}>
            Schau in deinen Körper: Tippe Teile an und finde heraus, wie sie heißen und was sie tun.
          </SimKopf>

          {regel.auftrag && (
            <section aria-label="Auftrag" className="card p-4">
              <h2 className="font-black">Auftrag</h2>
              <p className="text-sm whitespace-pre-wrap wrap-break-word">{regel.auftrag}</p>
            </section>
          )}

          {!fest && offen.length > 1 && (
            <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface">
              {offen.map(r => (
                <button key={r.id} type="button" onClick={() => setGewaehlt(r.id)} aria-pressed={reiter.id === r.id}
                  className={`px-3 py-1.5 rounded-lg text-sm font-bold ${reiter.id === r.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
                  {r.name}
                </button>
              ))}
            </div>
          )}

          {blatt?.gesperrt && !regel.fortpflanzung && (
            <p className="card p-3 text-sm">
              Dieses Blatt sehen nur Lehrkräfte. Für deine Klasse schaltest du es bei »Zum Mitmachen« in der Sitzung frei.
            </p>
          )}

          <Blaetter key={reiter.id} blaetter={reiter.blaetter} blatt={vorgabe?.blatt} onBlatt={setBlatt} />
        </div>
      </Einstellungen.Provider>
    </SimMelden.Provider>
  );
}
