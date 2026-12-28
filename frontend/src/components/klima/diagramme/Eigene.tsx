"use client";
/** Teil »Unser Klima«: eigene Werte eintragen, Diagramm und ähnliche Orte bekommen. */
import { useState } from "react";
import { leseZahl, z } from "@/lib/bausteine/zahlen";
import { MONATE, type Werte } from "@/lib/klima/diagramm";
import { aehnliche, auswertung } from "@/lib/klima/lesen";
import { Klimadiagramm } from "../Klimadiagramm";

const MINUS = String.fromCharCode(0x2212);
function lies(text: string, min: number, max: number): number | null {
  const x = leseZahl(text.replace(MINUS, "-"));
  return x === null || x < min || x > max ? null : x;
}
export type Eingaben = { t: string[]; p: string[] };
export const LEER: Eingaben = { t: Array<string>(12).fill(""), p: Array<string>(12).fill("") };
const GRENZEN = { t: [-90, 60], p: [0, 3000] } as const;

export function Eigene({ eingaben, setze }: { eingaben: Eingaben; setze: (e: Eingaben) => void }) {
  const [monat, setMonat] = useState<number | null>(null);
  const zahlen = (art: "t" | "p") => eingaben[art].map(x => lies(x, GRENZEN[art][0], GRENZEN[art][1]));
  const t = zahlen("t"), p = zahlen("p");
  const voll = [...t, ...p].every(x => x !== null);
  const w: Werte | null = voll ? { t: t as number[], p: p as number[] } : null;
  const fehlen = [...t, ...p].filter(x => x === null).length;

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <section className="card p-3">
        <table className="w-full table-fixed text-sm">
          <caption className="pb-1 text-left">Trag die Werte von eurer Wetterstation oder aus dem Atlas ein.</caption>
          <thead><tr className="text-left"><th>Monat</th><th>°C</th><th>mm</th></tr></thead>
          <tbody>
            {MONATE.map((n, m) => (
              <tr key={n}>
                <th className="text-left font-normal">{n}</th>
                {(["t", "p"] as const).map(art => {
                  const falsch = eingaben[art][m] !== "" && (art === "t" ? t : p)[m] === null;
                  return (
                    <td key={art} className="pr-1">
                      <input className={`input w-full py-0.5 ${falsch ? "border-bad" : ""}`} inputMode="text" aria-label={`${n}, ${art === "t" ? "Temperatur" : "Niederschlag"}`} aria-invalid={falsch}
                        value={eingaben[art][m]} onChange={e => setze({ ...eingaben, [art]: eingaben[art].map((x, i) => (i === m ? e.target.value : x)) })} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card flex flex-col gap-2 p-3" data-lexi="diagramm">
        {w ? <>
          <Klimadiagramm werte={w} titel="Unser Klima" monat={monat} onMonat={setMonat} trocken className="max-h-[24rem]" />
          <p className="min-h-5 text-center text-sm text-muted">{monat === null ? "Gelb unterlegt sind die trockenen Monate." : `${MONATE[monat]}: ${z(w.t[monat], 1)} °C, ${z(w.p[monat], 1)} mm`}</p>
          <p className="text-sm" role="status">{auswertung(w)}</p>
          <h2 className="font-black">Diese Orte sind ähnlich:</h2>
          <ul className="text-sm">{aehnliche(w).map(s => <li key={s.id}><b>{s.name}</b>, {s.land}</li>)}</ul>
        </> : <p className="text-sm text-muted">Noch {fehlen} {fehlen === 1 ? "Feld" : "Felder"}, dann erscheint euer Klimadiagramm.</p>}
      </section>
    </div>
  );
}
