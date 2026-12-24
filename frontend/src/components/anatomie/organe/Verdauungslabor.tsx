"use client";
/** Das Verdauungslabor: ein Nährstoff in der Schale, fünf Säfte, und was davon zerschnitten wird. */
import { useRef, useState } from "react";
import { Blatt, Chips } from "@/components/anatomie/auge/bedienung";
import { useEinstellungen } from "@/components/anatomie/Einstellungen";
import { Leinwand } from "@/components/anatomie/Leinwand";
import { Buehne, gemerkt, useTakt, wenigBewegung } from "@/components/anatomie/ohr/buehne";
import { useSimMelden } from "@/hooks/useSimStand";
import { AMINOSAEUREN, bausteinVon, legendenbild, schale } from "@/lib/anatomie/verdauung/bildLabor";
import { ENZYME, SAEFTE, STOFFE, voll, wirke, zerlegt, type SaftId, type StoffId, type Zustand } from "@/lib/anatomie/verdauung/stoffe";

const WAHL = (Object.keys(STOFFE) as StoffId[]).map(id => [id, STOFFE[id].name] as const);
/** Sekunden, die ein Schnitt zu sehen ist. */
const DAUER = 1.4;

const anfang = (): Record<StoffId, Zustand> => ({ staerke: voll(), eiweiss: voll(), fett: voll() });

function Zeichen({ art, name }: { art: Parameters<typeof legendenbild>[0]; name: string }) {
  return (
    <li className="flex items-center gap-1">
      <span className={art === "fettsaeure" ? "w-9" : "w-5"}>
        <Leinwand bild={gemerkt(`vd-zeichen-${art}`, () => legendenbild(art))} name={`Zeichen für ${name}`} maxStufe={1} />
      </span>
      {name}
    </li>
  );
}

export function Verdauungslabor() {
  const { klasse } = useEinstellungen();
  const melden = useSimMelden();
  const [stoff, setStoff] = useState<StoffId>("staerke");
  const [stand, setStand] = useState(anfang);
  /** Der laufende Übergang: woher, und wie weit (0 … 1). */
  const [lauf, setLauf] = useState<{ vor: Zustand; p: number } | null>(null);
  const [meldung, setMeldung] = useState("");
  const gemeldet = useRef(false);

  const ref = useTakt(dt => setLauf(l => (l && l.p + dt / DAUER < 1 ? { ...l, p: l.p + dt / DAUER } : null)), !!lauf);

  const jetzt = stand[stoff];
  const bild = schale(stoff, lauf?.vor ?? jetzt, jetzt, lauf?.p ?? 1);

  const gib = (saft: SaftId) => {
    const w = wirke(stoff, jetzt, saft);
    const enzym = klasse >= 8 && w.schnitt ? ENZYME[stoff][saft] : undefined;
    setMeldung(enzym ? `${w.text} Die Schere heißt ${enzym}.` : w.text);
    if (!w.geaendert) return;
    const neu = { ...stand, [stoff]: w.zustand };
    setStand(neu);
    setLauf(wenigBewegung() ? null : { vor: jetzt, p: 0 });
    if (gemeldet.current || !(Object.keys(neu) as StoffId[]).every(s => zerlegt(s, neu[s]))) return;
    gemeldet.current = true;
    melden.geloest("verdauungslabor", true, "Stärke, Eiweiß und Fett vollständig zerlegt");
  };
  const fuelle = () => {
    setStand({ ...stand, [stoff]: voll() });
    setLauf(null);
    setMeldung("");
  };

  return (
    <div ref={ref} className="flex flex-col gap-4">
      <Chips wahl={WAHL} gewaehlt={stoff} setze={s => { setStoff(s); setLauf(null); setMeldung(""); }} />
      <Blatt bild={<>
        <Buehne bild={bild} name={`Schale mit ${STOFFE[stoff].name}`} />
        <ul aria-label="Legende" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {stoff === "staerke" && <Zeichen art={bausteinVon("staerke", 0)} name="Sechseck: ein Zuckerbaustein" />}
          {stoff === "eiweiss" && AMINOSAEUREN.map((a, i) => <Zeichen key={a[0]} art={a} name={`Aminosäure ${i + 1}`} />)}
          {stoff === "fett" && <>
            <Zeichen art="glycerin" name="Glycerin" />
            <Zeichen art="fettsaeure" name="Fettsäure" />
            <li>Im Kreis rechts: ein Fettmolekül, stark vergrößert</li>
          </>}
        </ul>
      </>}>
        <p className="text-sm"><strong>{STOFFE[stoff].name}</strong> ist {STOFFE[stoff].ganz}. Zerlege, bis die Bausteine klein genug für die Darmwand sind.</p>
        <div role="group" aria-label="Säfte, in der Reihenfolge des Körpers" className="flex flex-col gap-2">
          {SAEFTE.map((s, i) => (
            <button key={s.id} type="button" onClick={() => gib(s.id)} className="btn-secondary min-h-10 text-left">
              {i + 1}. {s.name} <span className="text-xs text-muted">({s.woher})</span>
            </button>
          ))}
        </div>
        <p role="status" className="text-sm font-bold min-h-10">{meldung}</p>
        {zerlegt(stoff, jetzt) && <p role="status" className="text-sm font-bold text-ok">✓ Passt durch die Darmwand: {STOFFE[stoff].baustein}.</p>}
        <button type="button" className="btn-primary min-h-10" onClick={fuelle}>Neu füllen</button>
        <p className="text-xs text-muted">Jedes Enzym ist wie eine Schere, die nur zu einer Sorte Bindung passt (Schlüssel und Schloss). Stark vereinfacht: Bei Fett bleibt oft eine Fettsäure am Glycerin hängen.</p>
      </Blatt>
    </div>
  );
}
