"use client";
/** Teil »Kippelemente«: Weltkarte mit Schwellen, davor eine Vermutung zur Reihenfolge. */
import { useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import { KIPP_QUELLE, KIPPELEMENTE, lageBei, type Kippelement, type Lage } from "@/lib/klima/kippen";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";
import { Globus } from "../Globus";

/** Vier für die Vermutung, absichtlich durcheinander */
const RUNDE = ["amoc", "korallen", "wintereis", "amazonas"].map(id => KIPPELEMENTE.find(k => k.id === id)!);
const RICHTIG = [...RUNDE].sort((a, b) => a.ab - b.ab);
const LAGEN: Record<Lage, { farbe: string; text: string }> = {
  ruhig: { farbe: "#8fa6bf", text: "ruhig" },
  moeglich: { farbe: "#f5a524", text: "Kippen möglich" },
  wahrscheinlich: { farbe: "#ef4444", text: "Kippen wahrscheinlich" },
};
const MARKEN_GRAD = [{ wert: 1.4, name: "1,4 heute" }, { wert: 1.5, name: "1,5" }, { wert: 2, name: "2" }];

function Spanne({ k, grad }: { k: Kippelement; grad: number }) {
  const x = (g: number) => 8 + (g / 9) * 284;
  return (
    <svg viewBox="-8 0 316 46" className="w-full text-muted" role="img" aria-label={`Schwelle zwischen ${z(k.von, 1)} und ${z(k.bis, 1)} °C, am ehesten bei ${z(k.ab, 1)} °C`}>
      <rect x={8} y={14} width={284} height={8} rx={4} fill="currentColor" fillOpacity={0.2} />
      <rect x={x(k.von)} y={12} width={x(k.bis) - x(k.von)} height={12} rx={6} fill="#f5a524" />
      <circle cx={x(k.ab)} cy={18} r={7} fill="#ef4444" stroke="#ffffff" strokeWidth={2} />
      <line x1={x(grad)} x2={x(grad)} y1={4} y2={30} stroke="currentColor" strokeWidth={2} />
      {[0, 2, 4, 6, 8].map(g => <text key={g} x={x(g)} y={42} textAnchor="middle" fontSize={11} fill="currentColor">{g} °C</text>)}
    </svg>
  );
}

export function Elemente({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden();
  const [grad, setGrad] = useState(1.4);
  const [offen, setOffen] = useState<Kippelement | null>(null);
  const [folge, setFolge] = useState<string[]>([]);
  const [verglichen, setVerglichen] = useState(false);
  const [aufgedeckt, setAufgedeckt] = useState(() => fortschritt.geloest.includes("schwelle:reihenfolge"));
  const gesehen = useRef(new Set<string>());

  // Vor der eigenen Vermutung verraten die vier nichts über ihre Schwelle.
  const geheim = (k: Kippelement) => !aufgedeckt && RUNDE.includes(k);
  const oeffne = (id: string) => {
    const k = KIPPELEMENTE.find(e => e.id === id)!;
    setOffen(k);
    if (!gesehen.current.has(id)) { gesehen.current.add(id); melden.erkundet(k.name, "kippelemente"); }
  };
  const marken = KIPPELEMENTE.map(k => ({
    id: k.id, breite: k.breite, laenge: k.laenge, zeichen: k.icon, an: offen?.id === k.id,
    name: geheim(k) ? k.name : `${k.name}: ${LAGEN[lageBei(k, grad)].text}`,
    farbe: geheim(k) ? "#ffffff" : LAGEN[lageBei(k, grad)].farbe,
  }));
  const richtig = folge.every((id, i) => RICHTIG[i].id === id);
  const vergleiche = () => {
    setVerglichen(true);
    setAufgedeckt(true);
    melden.geloest("schwelle", richtig, "Reihenfolge");
    if (richtig) aendere(a => ({ ...a, geloest: dazu(a.geloest, "schwelle:reihenfolge") }));
  };

  return (
    <div className="grid items-start gap-3 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0 lg:row-span-2 xl:row-span-1">
        <Globus marken={marken} onMarke={oeffne} blick={offen} className="h-[20rem] sm:h-[28rem] xl:h-[33rem]" label="Weltkarte der Kippelemente" />
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <section className="card flex flex-col gap-1 p-3" data-lexi="erwaermung">
          <label className="flex flex-col gap-1">
            <span className="flex justify-between text-sm font-bold"><span>Erwärmung seit etwa 1875</span><span>{z(grad, 1)} °C</span></span>
            <input type="range" min={0} max={6} step={0.1} value={grad} aria-label="Erwärmung in Grad" onChange={e => setGrad(Number(e.target.value))} className="w-full" />
          </label>
          <div role="group" aria-label="Marken" className="flex flex-wrap gap-1.5">
            {MARKEN_GRAD.map(m => <button key={m.wert} type="button" aria-pressed={grad === m.wert} onClick={() => setGrad(m.wert)} className={`chip ${grad === m.wert ? "chip-on" : ""}`}>{m.name}</button>)}
          </div>
          <p className="text-xs text-muted">Rand der Marken: grau ruhig, gelb möglich, rot wahrscheinlich.</p>
        </section>
        <section className="card flex flex-col gap-2 p-3" aria-live="polite">
          {offen ? (
            <>
              <h3 className="font-bold">{offen.icon} {offen.name}</h3>
              <p className="text-sm">{offen.was}</p>
              <p className="text-sm"><b>Folge:</b> {offen.folge}</p>
              {geheim(offen) ? <p className="text-sm text-accent">Wann es kippt, siehst du nach deiner Reihenfolge.</p> : (
                <>
                  <p className="text-sm"><b>Dauer:</b> {offen.dauer}</p>
                  <Spanne k={offen} grad={grad} />
                </>
              )}
            </>
          ) : <p className="text-sm text-muted">Tipp eine Marke auf der Erde an.</p>}
        </section>
      </div>

      <section className="card flex min-w-0 flex-col gap-2 p-3">
        <h3 className="font-bold">Was kippt zuerst?</h3>
        <p className="text-sm">Tipp die vier nacheinander an, das früheste zuerst.</p>
        <div role="group" aria-label="Reihenfolge wählen" className="flex flex-col gap-1.5">
          {RUNDE.map(k => {
            const nr = folge.indexOf(k.id) + 1;
            return (
              <button key={k.id} type="button" disabled={nr > 0} onClick={() => setFolge([...folge, k.id])} className={`chip text-left ${nr ? "chip-on" : ""}`}>
                {nr ? `${nr}. ` : ""}{k.icon} {k.name}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={folge.length < 4 || verglichen} onClick={vergleiche}>Vergleichen</button>
          <button type="button" className="btn-secondary" disabled={!folge.length} onClick={() => { setFolge([]); setVerglichen(false); }}>Neu ordnen</button>
        </div>
        {verglichen && (
          <div role="status" className="text-sm">
            <p className={`font-extrabold ${richtig ? "text-ok" : "text-warn"}`}>{richtig ? "Genau so schätzt es die Forschung." : "Die Schätzungen ordnen anders."}</p>
            <ol className="list-decimal pl-5">
              {RICHTIG.map((k, i) => <li key={k.id}>{k.name}: etwa {z(k.ab, 1)} °C ({z(k.von, 1)} bis {z(k.bis, 1)}) {folge[i] === k.id ? "✓" : "✗"}</li>)}
            </ol>
          </div>
        )}
        <p className="text-xs text-muted">Das sind Schätzungen mit großen Spannen. »Kippen« heißt nicht »morgen weg«: Bei Grönland dauert es etwa 10 000 Jahre. Jedes Zehntel Grad zählt.</p>
        <p className="text-xs text-muted">Quelle: <a href={KIPP_QUELLE.url} target="_blank" rel="noreferrer" className="underline">{KIPP_QUELLE.name}</a></p>
      </section>
    </div>
  );
}
