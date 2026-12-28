"use client";
/**
 * Tippfehler, erster Schritt: nur das Abschreiben. Misst, wie viele Tippfehler Menschen machen und welche.
 * Entwurf: docs/plan-tippfehler.md. Wesen, Orte und Live-Raum fehlen noch mit Absicht.
 */
import { useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { useSimStand } from "@/hooks/useSimStand";
import { GENE, TAKT_START, naechsterTakt, zaehle, type Abschrift } from "@/lib/tippfehler/abschrift";
import { mitAbschrift } from "@/lib/tippfehler/sitzung";
import { leererSimStand, type SimStand } from "@/lib/simStand";
import { Auszaehlung, Ergebnis } from "./Ergebnis";
import { Strang } from "./Strang";
import { TfStil, steinStil, useSteine } from "./stil";

export const STRAENGE = 7;
type Phase = "start" | "stricken" | "ergebnis" | "ende";

export default function Tippfehler({ action }: { action?: ReactNode }) {
  const [phase, setPhase] = useState<Phase>("start");
  const [alle, setAlle] = useState<Abschrift[]>([]), [takt, setTakt] = useState(TAKT_START), [leer, setLeer] = useState(false);
  const { aendern } = useSimStand<SimStand>("tippfehler", leererSimStand, "Abschreiben");
  const { steine, tasten } = useSteine();
  const gen = GENE[alle.length % GENE.length];

  const beginne = () => { setAlle([]); setTakt(TAKT_START); setLeer(false); setPhase("stricken"); };
  const beende = () => setPhase(zaehle(alle).abschriften + zaehle(alle).verrutscht > 0 ? "ende" : "start");
  const fertig = (a: Abschrift, getippt: boolean) => {
    if (!getippt) { setLeer(true); setPhase(alle.length ? "ende" : "start"); return; }
    setAlle(x => [...x, a]); setTakt(naechsterTakt(a)); setLeer(false);
    aendern(s => mitAbschrift(s, a));
    setPhase("ergebnis");
  };

  return (
    <div className="page">
      <TfStil />
      <SimKopf titel="🧶 Tippfehler" action={action}>
        DNA wird Buchstabe für Buchstabe abgeschrieben. Wie oft verschreibst du dich?
      </SimKopf>
      <section className="tf-flaeche rounded-2xl p-5 flex flex-col items-center gap-5 max-w-xl">
        <div className="tf-etikett w-full flex flex-col gap-3">
          <h2 className="tf-wort text-3xl">Strick den Partner</h2>
          <p>Ein Strang läuft durch die Nadel. Tippe für jeden Buchstaben im Nadelöhr seinen Partner:</p>
          <div className="flex gap-6" aria-label="A gehört zu T, C gehört zu G" role="img">
            {(["AT", "CG"] as const).map(p => (
              <span key={p} className="flex gap-1">{[...p].map(b => <span key={b} className="tf-stein w-11 grid place-items-center" style={steinStil(b as "A", steine[b as "A"])}>{!steine[b as "A"] && b}</span>)}</span>
            ))}
          </div>
          <p>Es gibt kein Zurück. Ob etwas falsch war, siehst du erst am Ende des Strangs.</p>
          <p className="tf-leise text-sm">{STRAENGE} Stränge, etwa vier Minuten. Ohne Fehler läuft der nächste schneller, mit Fehlern langsamer. Am Computer gehen auch die Tasten A, T, C und G.</p>
          {leer && <p className="font-bold tf-rot" role="status">Es kam kein Tipp an, deshalb ist hier Pause.</p>}
        </div>
        <button type="button" className="tf-knopf" onClick={beginne}>Los</button>
      </section>
      {phase !== "start" && (
        <div className="tf-flaeche tf-voll">
          {phase === "stricken" && <Strang key={alle.length} gen={gen.id} soll={gen.kopie} takt={takt} nr={alle.length + 1} von={STRAENGE} tasten={tasten} fertig={fertig} aufhoeren={beende} />}
          {phase === "ergebnis" && <Ergebnis a={alle[alle.length - 1]} nr={alle.length} von={STRAENGE} steine={steine} aufhoeren={beende}
            weiter={() => setPhase(alle.length < STRAENGE ? "stricken" : "ende")} />}
          {phase === "ende" && <Auszaehlung alle={alle} nochmal={beginne} zurueck={() => setPhase("start")} />}
        </div>
      )}
    </div>
  );
}
