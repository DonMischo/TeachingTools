"use client";
/** »In Wasser lösen« (Arrhenius): reiner Stoff, Vorhersage, lösen, Spannung anlegen. */
import { useMemo, useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { BASEN, SAEUREN, zerfallBase, zerfallSaeure } from "@/lib/saeuren/formeln";
import { glut, helligkeit, leitwert, type Helligkeit, type LoesId } from "@/lib/saeuren/protonen";
import { Legende, Lupe } from "../Lupe";
import type { TeilchenFarbe } from "../stil";
import { Bank } from "./Bank";
import { Rein } from "./Rein";
import { loesen, ZUSTAND } from "./stoffwelt";

const saeure = (id: string) => zerfallSaeure(SAEUREN.find(s => s.id === id)!);
const base = (id: string) => zerfallBase(BASEN.find(b => b.id === id)!);

const STOFF: { id: LoesId; name: string; formel: string; gleichung: string; warum: string; arten: TeilchenFarbe[] }[] = [
  { id: "hcl", name: "Chlorwasserstoff", formel: "HCl", gleichung: saeure("hcl"), arten: ["h3o", "minus"],
    warum: "Jedes HCl-Molekül gibt sein Proton an ein Wasser-Molekül ab. Die vielen Ionen können wandern und leiten den Strom." },
  { id: "h2so4", name: "Schwefelsäure", formel: "H₂SO₄", gleichung: saeure("h2so4"), arten: ["h3o", "minus"],
    warum: "Jedes Molekül gibt hier zwei Protonen ab. So entstehen sehr viele Ionen, und die Lösung leitet gut." },
  { id: "essig", name: "Ethansäure", formel: "CH₃COOH", gleichung: "CH₃COOH ⇌ CH₃COO⁻ + H⁺", arten: ["molekuel", "h3o", "minus", "wasser"],
    warum: "Nur etwa 1 von 75 Molekülen gibt sein Proton ab. (Im Bild ist es eins von zwölf, sonst wäre meist keins zu sehen.) Wenige Ionen bedeuten wenig Strom: Ethansäure ist eine schwache Säure." },
  { id: "naoh", name: "Natriumhydroxid", formel: "NaOH", gleichung: base("naoh"), arten: ["plus", "oh"],
    warum: "Die Ionen waren schon im Feststoff da, saßen aber fest. Im Wasser kommen sie frei und leiten den Strom." },
  { id: "caoh2", name: "Calciumhydroxid", formel: "Ca(OH)₂", gleichung: base("caoh2"), arten: ["plus", "oh"],
    warum: "Das Gitter gibt Calcium-Ionen und Hydroxid-Ionen frei. Es löst sich nur wenig davon, trotzdem leitet Kalkwasser gut." },
  { id: "nh3", name: "Ammoniak", formel: "NH₃", gleichung: "NH₃ + H₂O ⇌ NH₄⁺ + OH⁻", arten: ["molekuel", "plus", "oh", "wasser"],
    warum: "Nur wenige Ammoniak-Moleküle nehmen dem Wasser ein Proton weg. Deshalb gibt es wenige Ionen und wenig Strom." },
  { id: "nacl", name: "Kochsalz", formel: "NaCl", gleichung: "NaCl → Na⁺ + Cl⁻", arten: ["plus", "minus"],
    warum: "Das Ionengitter zerfällt in Natrium-Ionen und Chlorid-Ionen. Sie wandern und leiten den Strom." },
  { id: "zucker", name: "Zucker", formel: "Zucker", gleichung: "Die Zucker-Moleküle bleiben ganz.", arten: ["molekuel"],
    warum: "Zucker verteilt sich als ganze Moleküle im Wasser. Ohne Ionen fließt kein Strom." },
];

const VORHER: { id: Helligkeit; name: string }[] = [{ id: "hell", name: "leuchtet hell" }, { id: "schwach", name: "leuchtet schwach" }, { id: "aus", name: "gar nicht" }];

const REIN = {
  gas: "Ein Gas aus einzelnen Molekülen. Keine Ionen, also leitet es nicht.",
  fluessig: "Eine Flüssigkeit aus Molekülen. Keine Ionen, also leitet sie nicht.",
  gitter: "Ein Feststoff aus Ionen im Gitter. Die Ionen sitzen fest, deshalb leitet er nicht.",
  kristall: "Ein Kristall aus Molekülen. Keine Ionen, also leitet er nicht.",
};

export function Loesen() {
  const melden = useSimMelden();
  const [id, setId] = useState<LoesId>("hcl");
  const [drin, setDrin] = useState(false);
  const [an, setAn] = useState(false);
  const [tipp, setTipp] = useState<Helligkeit | null>(null);
  const s = STOFF.find(x => x.id === id)!;
  const welt = useMemo(() => (drin ? loesen(id) : null), [id, drin]);
  const g = glut(leitwert(id)), richtig = helligkeit(g);

  const waehle = (neu: LoesId) => { setId(neu); setDrin(false); setAn(false); setTipp(null); };
  const schalte = () => {
    setAn(true);
    const name = VORHER.find(v => v.id === tipp)!.name;
    melden.geloest("leitet", tipp === richtig, `${s.name} in Wasser: ${name}`);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Stoff wählen">
        {STOFF.map(x => (
          <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => waehle(x.id)} className={x.id === id ? "chip chip-on" : "chip"}>
            {x.name}
          </button>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-2 items-start">
        <div className="flex flex-col gap-3">
          <Bank glut={g} an={an} formel={s.formel} drin={drin} />
          <div className="card p-3 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Deine Vorhersage für die Lampe">
              <span className="text-sm font-bold">Was tut die Lampe mit der Lösung?</span>
              {VORHER.map(v => (
                <button key={v.id} type="button" aria-pressed={tipp === v.id} disabled={an} onClick={() => setTipp(v.id)} className={tipp === v.id ? "chip chip-on" : "chip"}>
                  {v.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn-secondary" disabled={drin} onClick={() => setDrin(true)}>In Wasser geben</button>
              <button type="button" className="btn-primary" disabled={!drin || !tipp || an} onClick={schalte}>Spannung anlegen</button>
              {(an || drin) && <button type="button" className="btn-secondary" onClick={() => waehle(id)}>Noch einmal</button>}
              {drin && !tipp && <span className="text-sm text-muted">Triff zuerst deine Vorhersage.</span>}
            </div>
            {an && (
              <div role="status" className="flex flex-col gap-1">
                <p className={`font-bold ${tipp === richtig ? "text-ok" : "text-bad"}`}>
                  {tipp === richtig ? "Richtig vorhergesagt." : `Anders als gedacht: Die Lampe ${richtig === "aus" ? "bleibt dunkel" : `leuchtet ${richtig}`}.`}
                </p>
                <p className="text-sm">{s.warum}</p>
                <p className="font-mono font-bold">{s.gleichung}</p>
                {id !== "nacl" && id !== "zucker" && id !== "nh3" && (
                  <p className="text-sm">Merke: Säuren sind Molekülsubstanzen, Metallhydroxide sind Ionensubstanzen.</p>
                )}
                {ZUSTAND[id] !== "gitter" && id !== "zucker" && id !== "nh3" && (
                  <p className="text-sm text-muted">Im Bild trägt ein Wasser-Molekül das Proton: H₃O⁺. In Gleichungen schreibt man oft kurz H⁺.</p>
                )}
              </div>
            )}
            <Tipp titel="Schau auf die Ionen" text={an && tipp !== richtig ? "Zähle in der Lupe die geladenen Teilchen. Je mehr Ionen wandern können, desto heller die Lampe." : null} />
          </div>
        </div>
        <div className="card p-3 flex flex-col gap-2">
          <h3 className="font-bold">{drin ? `${s.name} in Wasser, stark vergrößert` : `Reiner Stoff: ${s.name}, stark vergrößert`}</h3>
          {welt
            ? <Lupe key={id} welt={welt.welt} vorBild={welt.vor} feld={an ? 0.3 : 0} name={`Teilchen: ${s.name} in Wasser`} className="rounded-3xl" />
            : <Rein id={id} name={`Teilchen im reinen Stoff ${s.name}`} />}
          {drin ? <Legende arten={s.arten} /> : (
            <p className="text-sm">{REIN[ZUSTAND[id]]}</p>
          )}
          {an && <p className="text-xs text-muted">Positive Ionen wandern nach rechts zum Minuspol, negative nach links zum Pluspol. In echt geht das viel langsamer.</p>}
        </div>
      </div>
    </div>
  );
}
