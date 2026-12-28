"use client";
/** Frei titrieren: Paarung und Indikator wählen, tropfen, dabei Kolben, Teilchen und Kurve vergleichen. */
import { useEffect, useRef, useState } from "react";
import { css, farbe, farbName, INDIKATOR_LISTE, INDIKATOREN, type IndikatorId } from "@/lib/saeuren/indikatoren";
import { STOFFE } from "@/lib/saeuren/stoffe";
import { aequivalenz, PAARUNGEN, type Paarung } from "@/lib/saeuren/titration";
import { useSimMelden } from "@/hooks/useSimStand";
import { Legende, Lupe, teilFarbe } from "../Lupe";
import { TEILCHEN, type TeilchenFarbe } from "../stil";
import { useTakt } from "../useTakt";
import { Buehne } from "./Buehne";
import { Kurve } from "./Kurve";
import { useStand, type Stand } from "./useStand";

const phText = (ph: number) => ph.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Wahl des Indikators mit Farbprobe sauer und basisch */
export function IndikatorWahl({ ind, setze, liste = INDIKATOR_LISTE.map(i => i.id) }: { ind: IndikatorId; setze: (i: IndikatorId) => void; liste?: IndikatorId[] }) {
  return (
    <div role="group" aria-label="Indikator" className="flex flex-wrap gap-1.5">
      {liste.map(id => (
        <button key={id} type="button" aria-pressed={ind === id} onClick={() => setze(id)} className={`chip inline-flex items-center gap-1.5 ${ind === id ? "chip-on" : ""}`}>
          <span aria-hidden className="inline-flex overflow-hidden rounded-full border border-line">
            {[2, 7, 12].map(p => <span key={p} className="block h-3 w-2" style={{ background: css(farbe(id, p)) }} />)}
          </span>
          {INDIKATOREN[id].kurz}
        </button>
      ))}
    </div>
  );
}

/** Zählt die Teilchen im Bild, ein paarmal je Sekunde. */
function Zaehler({ stand }: { stand: Stand }) {
  const [zahl, setZahl] = useState<[string, number, TeilchenFarbe][]>([]);
  const uhr = useRef(1);
  useTakt(dt => {
    uhr.current += dt;
    if (uhr.current < 0.25) return;
    uhr.current = 0;
    const m = new Map<string, [number, TeilchenFarbe]>();
    for (const t of stand.welt.teile) if (t.art !== "wasser") m.set(t.text, [(m.get(t.text)?.[0] ?? 0) + 1, teilFarbe(t)]);
    const rang: TeilchenFarbe[] = ["h3o", "oh", "molekuel", "plus", "minus", "wasser"];
    setZahl([...m].map(([t, [n, f]]) => [t, n, f] as [string, number, TeilchenFarbe]).sort((a, b) => rang.indexOf(a[2]) - rang.indexOf(b[2]) || a[0].localeCompare(b[0])));
  });
  const da = (f: TeilchenFarbe) => zahl.some(z => z[2] === f);
  const zuSelten = !zahl.length ? "" : stand.ph < 6.8 && !da("h3o") ? "Die Lösung ist noch sauer, aber H₃O⁺ ist zu selten für dieses Bild."
    : stand.ph > 7.2 && !da("oh") ? "Die Lösung ist basisch, aber OH⁻ ist zu selten für dieses Bild." : "";
  return (
    <>
      <ul className="flex flex-wrap gap-1.5 text-sm min-h-8" aria-label="Teilchen im Bild">
        {zahl.map(([t, n, f]) => (
          <li key={t} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5">
            <span aria-hidden className="size-3 rounded-full" style={{ background: TEILCHEN[f].fuell }} />
            <span>{t}</span><strong className="tabular-nums">{n}</strong>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">Ein Teilchen im Bild steht für rund 60 Trillionen echte. Wasser ist nur angedeutet. {zuSelten}</p>
    </>
  );
}

function Versuch({ x, ind, onNeu }: { x: Paarung; ind: IndikatorId; onNeu: () => void }) {
  const stand = useStand(x, ind);
  const [ganz, setGanz] = useState(false);
  const melden = useSimMelden();
  const { ml, ph } = stand;
  const fertig = aequivalenz(x).filter(e => ml >= e).length;
  const gemeldet = useRef(0);
  useEffect(() => {
    if (fertig > gemeldet.current) { gemeldet.current = fertig; melden.erkundet(`${x.titel}: bis zum Sprung titriert`, "sprung"); }
  }, [fertig, melden, x]);
  const vorn = STOFFE[x.vorlage.stoff], sauer = vorn.art === "saeure";
  const arten: TeilchenFarbe[] = ["h3o", "oh", "plus", "minus", ...(vorn.stark ? [] : ["molekuel" as const])];
  const rest = Math.abs(ml - aequivalenz(x)[0]);
  const lage = ph < 6.9 ? "sauer" : ph > 7.1 ? "basisch" : "neutral";
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] items-start">
      <Buehne stand={stand} onNeu={onNeu}>
        <p className="absolute right-3 top-3 rounded-lg px-2.5 py-1.5 text-sm font-bold text-right" style={{ background: "rgb(10 20 28 / 0.82)", color: "#eaf3f8" }} aria-live="polite">
          <span className="block text-xs font-normal" style={{ color: "#a9c0ce" }}>pH-Meter</span>
          <span className="tabular-nums">{phText(ph)}</span>
          <span className="block text-xs font-normal">{lage}, {farbName(ind, ph)}</span>
        </p>
      </Buehne>
      <div className="flex flex-col gap-4">
        <section className="card overflow-hidden" aria-label="Blick auf die Teilchen">
          <Lupe welt={stand.welt} ton={css(farbe(ind, ph))} name="Teilchen in der Lösung, vergrößert" />
          <div className="p-3 flex flex-col gap-2">
            <Zaehler stand={stand} />
            <Legende arten={arten} />
          </div>
        </section>
        <section className="card p-3 flex flex-col gap-2" aria-label="Kurve">
          <div className="flex items-center gap-2">
            <h2 className="font-black">So ändert sich der pH-Wert</h2>
            <button type="button" className={`chip ml-auto ${ganz ? "chip-on" : ""}`} aria-pressed={ganz} onClick={() => setGanz(!ganz)}>Ganze Kurve</button>
          </div>
          <Kurve x={x} ml={ml} ph={ph} ind={ind} ganz={ganz} />
          <p className="text-sm">
            {fertig ? x.merke
              : ml === 0 ? `Im Kolben sind 20 mL ${vorn.loesung}, in der Bürette ist ${STOFFE[x.mass.stoff].loesung}. Dreh den Hahn auf. Wann, glaubst du, ändert sich der pH-Wert am stärksten?`
                : rest < 1 ? "Jetzt nur noch Tropfen für Tropfen. Gleich kommt es auf jeden an." : `Es ist noch ${sauer ? "Säure" : "Base"} übrig. Beobachte die Kurve und die Teilchen.`}
          </p>
        </section>
      </div>
    </div>
  );
}

export function Frei() {
  const [id, setId] = useState(PAARUNGEN[0].id);
  const [ind, setInd] = useState<IndikatorId>("phenol");
  const [runde, setRunde] = useState(0);
  const x = PAARUNGEN.find(p => p.id === id)!;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <label className="flex items-center gap-2 text-sm font-bold min-w-0">
          <span>Was mit was?</span>
          <select className="input w-auto min-w-0" value={id} onChange={e => setId(e.target.value)} data-lexi="paarung">
            {PAARUNGEN.map(p => <option key={p.id} value={p.id}>{p.titel}</option>)}
          </select>
        </label>
        <IndikatorWahl ind={ind} setze={setInd} />
      </div>
      <Versuch key={`${id}-${runde}`} x={x} ind={ind} onNeu={() => setRunde(r => r + 1)} />
    </div>
  );
}
