"use client";
/** Teil »Vergleichen«: zwei Orte in einem Diagramm, mit Fragen zu ausgesuchten Paaren. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import { achse, aride, mittelT, spanne, summeP } from "@/lib/klima/diagramm";
import { PAARE, type Paar } from "@/lib/klima/lesen";
import { station } from "@/lib/klima/stationen";
import { Klimadiagramm, ROT } from "../Klimadiagramm";
import { StationWahl } from "./StationWahl";

function Frage({ paar }: { paar: Paar }) {
  const melden = useSimMelden();
  const [wahl, setWahl] = useState<number | null>(null);
  const richtig = wahl === paar.richtig;
  const antworte = (i: number) => {
    const ok = i === paar.richtig;
    setWahl(i);
    melden.geloest("lesen", ok, `${station(paar.a).name} und ${station(paar.b).name}: ${paar.frage}`);
  };
  return (
    <div className="flex flex-col gap-1.5">
      <p className="font-bold">{paar.frage}</p>
      {paar.antworten.map((a, i) => <button key={a} type="button" className="btn-secondary text-left" aria-pressed={wahl === i} disabled={richtig} onClick={() => antworte(i)}>{a}</button>)}
      {wahl !== null && (
        <p role="status" className={`text-sm ${richtig ? "text-ok" : "text-bad"}`}>
          <b>{richtig ? "Richtig." : "Noch nicht."}</b> <span className="text-fg">{richtig ? paar.erklaerung : paar.hinweis}</span>
        </p>
      )}
    </div>
  );
}

export function Vergleichen() {
  const melden = useSimMelden();
  const [wahl, setWahl] = useState({ a: PAARE[0].a, b: PAARE[0].b });
  const a = station(wahl.a), b = station(wahl.b);
  const zeige = (neu: { a: string; b: string }) => {
    for (const id of [neu.a, neu.b]) if (id !== wahl.a && id !== wahl.b) melden.erkundet(station(id).name, "diagramme");
    setWahl(neu);
  };
  const paar = PAARE.find(p => p.a === a.id && p.b === b.id);
  const zeilen = [
    ["Mittel im Jahr", `${z(mittelT(a), 1)} °C`, `${z(mittelT(b), 1)} °C`],
    ["Spanne", `${z(spanne(a), 1)} °C`, `${z(spanne(b), 1)} °C`],
    ["Niederschlag im Jahr", `${z(summeP(a), 0)} mm`, `${z(summeP(b), 0)} mm`],
    ["Trockene Monate", String(aride(a).length), String(aride(b).length)],
  ];
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className="card flex flex-col gap-2 p-3">
        <div className="flex flex-wrap gap-2">
          <StationWahl titel="Erster Ort" wert={wahl.a} waehle={id => zeige({ ...wahl, a: id })} />
          <StationWahl titel="Zweiter Ort" wert={wahl.b} waehle={id => zeige({ ...wahl, b: id })} />
        </div>
        <div data-lexi="diagramm">
          <Klimadiagramm werte={a} vergleich={b} grenzen={achse(a, b)} titel={`${a.name} und ${b.name}`} className="max-h-[28rem]" />
        </div>
        <p className="flex flex-wrap justify-center gap-x-4 text-sm">
          <span><svg width="22" height="8" aria-hidden="true"><line x1="0" x2="22" y1="4" y2="4" stroke={ROT} strokeWidth="3" /></svg> {a.name}: Linie durchgezogen, Säulen gefüllt</span>
          <span><svg width="22" height="8" aria-hidden="true"><line x1="0" x2="22" y1="4" y2="4" stroke="#a21caf" strokeWidth="3" strokeDasharray="6 3" /></svg> {b.name}: gestrichelt</span>
        </p>
      </section>
      <section className="card flex flex-col gap-3 p-3">
        <div role="group" aria-label="Ausgesuchte Paare" className="flex flex-wrap gap-1.5">
          {PAARE.map(p => (
            <button key={p.id} type="button" aria-pressed={p === paar} onClick={() => zeige({ a: p.a, b: p.b })} className={`chip ${p === paar ? "chip-on" : ""}`}>{station(p.a).name} und {station(p.b).name}</button>
          ))}
        </div>
        <table className="w-full text-sm">
          <thead><tr className="text-left"><th /><th>{a.name}</th><th>{b.name}</th></tr></thead>
          <tbody>{zeilen.map(([n, x, y]) => <tr key={n} className="border-t border-line"><th className="py-1 text-left font-normal text-muted">{n}</th><td className="tabular-nums">{x}</td><td className="tabular-nums">{y}</td></tr>)}</tbody>
        </table>
        {paar ? <Frage key={paar.id} paar={paar} /> : <p className="text-sm text-muted">Freie Wahl: Was ist gleich, was ist anders? Die ausgesuchten Paare oben haben eine Frage dazu.</p>}
      </section>
    </div>
  );
}
