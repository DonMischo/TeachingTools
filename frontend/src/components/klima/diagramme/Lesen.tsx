"use client";
/** Teil »Lesen«: ein Diagramm, fünf Fragen nacheinander, am Ende der Steckbrief. */
import { useImperativeHandle, useRef, useState, type KeyboardEvent, type MouseEvent, type Ref } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useHilfeAngebot } from "@/components/begleiterin/useHilfeAngebot";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import { aride, MONATE, REGEN, type Regen } from "@/lib/klima/diagramm";
import { bereiche, istKaeltester, istWaermster, regenOk, steckbrief, trockenZahlOk } from "@/lib/klima/lesen";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";
import { artikel, station, STATIONEN, STATIONEN_QUELLE, type Station } from "@/lib/klima/stationen";
import { Klimadiagramm } from "../Klimadiagramm";
import { StationWahl } from "./StationWahl";

const FRAGEN = [
  { kurz: "Wärmster Monat", text: "Welcher Monat ist am wärmsten? Tippe ihn im Diagramm an.", wo: "Die rote Linie zeigt die Temperatur. Suche ihren höchsten Punkt." },
  { kurz: "Kältester Monat", text: "Welcher Monat ist am kältesten? Tippe ihn im Diagramm an.", wo: "Suche den tiefsten Punkt der roten Linie." },
  { kurz: "Unterschied", text: "Wie groß ist der Unterschied zwischen dem wärmsten und dem kältesten Monat?", wo: "Lies beide Werte links an der roten Skala ab und zieh sie voneinander ab." },
  { kurz: "Regen", text: "Wann fällt der meiste Regen?", wo: "Die blauen Säulen zeigen den Regen. Vergleiche die warmen mit den kalten Monaten." },
  { kurz: "Trockene Monate", text: "Wie viele Monate sind trocken?", wo: "Zähle die Monate, in denen die blaue Säule unter der roten Linie endet." },
];

type Antippen = { monat: (m: number) => void };

function Schritte({ s, nr, aendere, klick, ref }: { s: Station; nr: number; aendere: BlattProps["aendere"]; klick: (schritt: number) => void; ref: Ref<Antippen> }) {
  const melden = useSimMelden();
  const [schritt, setSchritt] = useState(0);
  const [antworten, setAntworten] = useState<string[]>([]);
  const [falsch, setFalsch] = useState<string | null>(null), [versuche, setVersuche] = useState(0), [zeige, setZeige] = useState(false);
  const [zahl, setZahl] = useState(0);
  const frage = FRAGEN[schritt];

  const antworte = (ok: boolean, gesagt: string, warum: string) => {
    melden.geloest("lesen", ok, `${s.name}: ${FRAGEN[schritt].kurz}`);
    if (!ok) { setFalsch(warum); setVersuche(versuche + 1); return; }
    setAntworten([...antworten, gesagt]); setSchritt(schritt + 1); klick(schritt + 1);
    setFalsch(null); setVersuche(0); setZeige(false);
    if (schritt === FRAGEN.length - 1) aendere(a => ({ ...a, geloest: dazu(a.geloest, `lesen:${s.id}`) }));
  };
  useImperativeHandle(ref, () => ({ monat: m => {
    if (schritt === 0) antworte(istWaermster(s, m), MONATE[m], `Im ${MONATE[m]} sind es ${z(s.t[m], 1)} °C. Die rote Linie geht noch höher.`);
    else if (schritt === 1) antworte(istKaeltester(s, m), MONATE[m], `Im ${MONATE[m]} sind es ${z(s.t[m], 1)} °C. Die rote Linie geht noch tiefer.`);
  } }));
  useHilfeAngebot({
    wann: !!frage && versuche >= 2, schluessel: `lesen-${s.id}-${schritt}`, text: "Soll ich dir zeigen, wo du hinschauen musst?",
    ja: "Ja, zeig es", onJa: () => setZeige(true),
  });

  return (
    <section className="card flex flex-col gap-2 p-3" data-lexi="schritte">
      <h2 className="font-black">Schritt für Schritt</h2>
      {antworten.length > 0 && (
        <ul className="text-sm">
          {antworten.map((a, i) => <li key={FRAGEN[i].kurz}><span className="text-ok">✓</span> {FRAGEN[i].kurz}: <b>{a}</b></li>)}
        </ul>
      )}
      {frage ? <>
        <p className="font-bold">{schritt + 1}. {frage.text}</p>
        {schritt === 2 && (
          <div className="flex flex-wrap gap-1.5">
            {bereiche(s, nr).map(b => (
              <button key={b.von} type="button" className="btn-secondary" onClick={() => antworte(b.ok, `${b.von} bis ${b.bis} °C`, "Nimm den höchsten und den tiefsten Wert der roten Linie. Wie weit liegen sie auseinander?")}>{b.von} bis {b.bis} °C</button>
            ))}
          </div>
        )}
        {schritt === 3 && (
          <div className="grid gap-1.5">
            {(Object.keys(REGEN) as Regen[]).map(r => (
              <button key={r} type="button" className="btn-secondary text-left" onClick={() => antworte(regenOk(s, r), REGEN[r], "Schau, wo die hohen blauen Säulen stehen. Ist die rote Linie dort hoch oder tief? Achte auch auf die Zahlen rechts.")}>{REGEN[r]}</button>
            ))}
          </div>
        )}
        {schritt === 4 && <>
          <p className="text-sm">Trocken ist ein Monat, wenn die Säule niedriger ist als die rote Linie.</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary size-10" aria-label="Ein Monat weniger" disabled={zahl <= 0} onClick={() => setZahl(zahl - 1)}>−</button>
            <output className="w-8 text-center text-lg font-extrabold">{zahl}</output>
            <button type="button" className="btn-secondary size-10" aria-label="Ein Monat mehr" disabled={zahl >= 12} onClick={() => setZahl(zahl + 1)}>+</button>
            <button type="button" className="btn-primary" onClick={() => antworte(trockenZahlOk(s, zahl), String(aride(s).length), "Geh Monat für Monat durch: Endet die blaue Säule unter dem roten Punkt?")}>Antworten</button>
          </div>
        </>}
        {falsch && <p role="status" className="text-sm text-bad"><b>Noch nicht.</b> <span className="text-fg">{falsch}</span></p>}
        <Tipp text={zeige ? frage.wo : null} titel="💡 Schau hier" />
      </> : (
        <div className="flex flex-col gap-2 rounded-xl border border-ok/40 bg-ok/10 p-3 text-sm" role="status">
          <h3 className="font-black">Steckbrief {s.name}</h3>
          <p>{steckbrief(s, MONATE.indexOf(antworten[0]), MONATE.indexOf(antworten[1]))}</p>
          <p><b>Dort wächst:</b> {s.vegetation}.</p>
          <p><b>Warum?</b> {s.warum}</p>
          <p className="text-muted"><a className="underline" href={artikel(s)} target="_blank" rel="noreferrer">Werte: Wikipedia</a>, {STATIONEN_QUELLE.lizenz}</p>
        </div>
      )}
    </section>
  );
}

export function Lesen({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [id, setId] = useState("erfurt");
  const [monat, setMonat] = useState<number | null>(null);
  const [trocken, setTrocken] = useState(false);
  const s = station(id);
  // Das Diagramm gibt angetippte Monate an die Schritte weiter.
  const schritte = useRef<Antippen>(null);

  const waehle = (neu: string) => {
    setId(neu); setMonat(null); setTrocken(false);
    melden.erkundet(station(neu).name, "diagramme");
  };
  const angetippt = (e: MouseEvent | KeyboardEvent) => {
    const name = (e.target as Element).getAttribute("aria-label");
    const m = MONATE.findIndex(n => name?.startsWith(`${n}:`));
    if (m >= 0) schritte.current?.monat(m);
  };
  const fertig = fortschritt.geloest.filter(g => g.startsWith("lesen:")).map(g => g.slice(6));

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className="card flex flex-col gap-2 p-3">
        <StationWahl titel="Ort" wert={id} waehle={waehle} fertig={fertig} />
        <div data-lexi="diagramm" onClick={angetippt} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); angetippt(e); } }}>
          <Klimadiagramm werte={s} titel={`${s.name}, ${s.land}`} monat={monat} onMonat={m => { if (m !== null) setMonat(m); }} trocken={trocken} className="max-h-[30rem]" />
        </div>
        <p className="min-h-10 text-center text-sm">
          {monat === null ? <span className="text-muted">Fahre über einen Monat oder tippe ihn an, um die Werte zu lesen.</span>
            : `Im ${MONATE[monat]} sind es im Mittel ${z(s.t[monat], 1)} °C, es fallen ${z(s.p[monat], 1)} mm Regen.`}
        </p>
      </section>
      <Schritte key={id} ref={schritte} s={s} nr={STATIONEN.indexOf(s)} aendere={aendere} klick={n => setTrocken(n >= FRAGEN.length)} />
    </div>
  );
}
