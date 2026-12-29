"use client";
/** Dein Ohr: acht Zusammenklänge ohne Namen bewerten, danach mit Lehrbüchern und gerechneter Rauheit vergleichen. Richtig oder falsch gibt es nicht. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { faktor, INTERVALLE, rauheit } from "@/lib/musik/harmonie";
import { dauerton } from "@/lib/musik/klang";
import { MitVerweisen } from "../Verweis";
import { useToene } from "../useToene";

const F0 = 262, STUFEN = ["mag ich gar nicht", "eher nicht", "geht so", "gern", "sehr gern"];
/** [Halbtöne, um 1250 konsonant, um 1850 konsonant] in fester, gemischter Reihenfolge */
const FRAGEN: [number, boolean, boolean][] = [[7, true, true], [2, false, false], [4, true, true], [11, false, false], [12, true, true], [6, false, false], [9, false, true], [1, false, false]];
const rau = FRAGEN.map(([h]) => rauheit([F0, F0 * faktor(h * 100)], "saite")), maxRau = Math.max(...rau);

const Punkte = ({ n }: { n: number }) => <span className="inline-flex gap-1" role="img" aria-label={`${n} von 5: ${STUFEN[n - 1]}`}>{STUFEN.map((s, i) => <span key={s} className={`h-3 w-3 rounded-full ${i < n ? "bg-accent" : "bg-line"}`} />)}</span>;

export default function Ohr() {
  const melden = useSimMelden(), { an, spiele, aus } = useToene();
  const [noten, setNoten] = useState<number[]>([]);
  const nr = noten.length, fertig = nr === FRAGEN.length;
  const klinge = (i: number) => spiele(`o${i}`, () => dauerton([F0, F0 * faktor(FRAGEN[i][0] * 100)], "saite").stopp, 4);
  const werte = (n: number) => { aus(); setNoten([...noten, n]); melden.erkundet(`Dein Ohr: ${INTERVALLE[FRAGEN[nr][0]]}, ${STUFEN[n - 1]}`, "labor"); };

  if (!fertig) return (
    <section className="card flex max-w-2xl flex-col gap-5 p-5" aria-label="Dein Ohr">
      <p>Du hörst acht Zusammenklänge, aber keine Namen. Sag bei jedem, wie gern du ihn hörst. Es gibt kein Richtig und kein Falsch.</p>
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => klinge(nr)} aria-pressed={!!an} className="btn-primary min-h-14 px-6 text-lg">{an ? "Anhalten" : "Anhören"}</button>
        <p className="text-lg font-black tabular-nums">Klang {nr + 1} von {FRAGEN.length}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-5" role="group" aria-label="Wie gern hörst du das?">
        {STUFEN.map((s, i) => <button key={s} type="button" onClick={() => werte(i + 1)} className="btn-secondary min-h-12 px-2 text-sm">{s}</button>)}
      </div>
    </section>
  );

  const reihe = FRAGEN.map(([h, a, b], i) => ({ h, a, b, i, note: noten[i], r: rau[i] / maxRau })).sort((p, q) => q.note - p.note);
  const konsonant = (j: boolean) => (j ? "Konsonanz" : "Dissonanz");
  return (
    <section className="flex flex-col gap-4" aria-label="Dein Ohr">
      <h2 className="text-lg font-black">So hast du gehört</h2>
      <div className="card overflow-x-auto p-0" tabIndex={0} role="group" aria-label="Vergleich">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-line text-muted"><tr>{["Klang", "Du", "Gerechnete Rauheit", "Paris um 1250", "Lehrbuch um 1850"].map(t => <th key={t} className="p-3 font-semibold">{t}</th>)}</tr></thead>
          <tbody>{reihe.map(z => (
            <tr key={z.h} className="border-b border-line last:border-0">
              <td className="p-2"><button type="button" onClick={() => klinge(z.i)} aria-pressed={an === `o${z.i}`} className={`${an === `o${z.i}` ? "btn-primary" : "btn-secondary"} min-h-10`}>{INTERVALLE[z.h]}</button></td>
              <td className="p-3"><Punkte n={z.note} /></td>
              <td className="p-3"><span className="block h-2 w-28 overflow-hidden rounded-full bg-line"><span className="block h-full bg-fg" style={{ width: `${Math.max(3, z.r * 100)}%` }} /></span></td>
              <td className="p-3">{konsonant(z.a)}</td><td className="p-3">{konsonant(z.b)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="flex max-w-prose flex-col gap-3">
        <p><MitVerweisen text="Schau auf die große Sexte: Johannes de Garlandia rechnete sie um 1250 zu den Dissonanzen, 600 Jahre später galt sie als [[konsonanz|Konsonanz]]. Die Schwingungen sind dieselben geblieben. Geändert hat sich, was die Menschen gewohnt waren." /></p>
        <p>Josh McDermott und sein Team spielten 2016 Zusammenklänge bei den Tsimane vor, die im Tiefland von Bolivien leben und wenig westliche Musik kannten. Sie fanden konsonante und dissonante Akkorde gleich angenehm. Starkes Schwirren mochten sie aber auch nicht. Andere Forschende sehen trotzdem auch einen Anteil, der in allen Ohren gleich ist. Die Frage ist offen.</p>
        <p className="text-sm text-muted">Vergleiche mit anderen in der Klasse. Wo seid ihr euch einig, wo nicht?</p>
        <button type="button" onClick={() => { aus(); setNoten([]); }} className="btn-secondary min-h-11 self-start">Noch einmal hören</button>
      </div>
    </section>
  );
}
