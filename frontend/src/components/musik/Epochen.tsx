"use client";
/** Blatt »Epochen«: eine Zeile je Weltregion und ein Schnitt durch die Zeit. Darunter steht, was damals überall zugleich war. */
import { useMemo, useState } from "react";
import { EPOCHEN } from "@/lib/musik/daten";
import { jahrText } from "@/lib/musik/text";
import { REGIONEN, type Region } from "@/lib/musik/typen";
import { HEUTE, jahrBei, laeuft, naechste, platz, STRICHE, zeilen } from "@/lib/musik/zeitleiste";
import { MitVerweisen, useOeffnen } from "./Verweis";

const SPRUENGE: [number, string][] = [[-433, "Glocken für Zeng"], [830, "Ziryab in Córdoba"], [1250, "Mali und Notre-Dame"], [1500, "vor den Kolonien"], [1750, "Bachs Tod"], [1930, "Radio und Schallplatte"], [HEUTE, "heute"]];
const regionen = (Object.keys(REGIONEN) as Region[]).map(r => ({ r, reihen: zeilen(EPOCHEN.filter(e => e.regionen[0] === r)) }));

export default function Epochen() {
  const oeffnen = useOeffnen();
  const [jahr, setJahr] = useState(1250);
  const x = platz(jahr);
  const zugleich = useMemo(() => regionen.map(({ r }) => ({ r, liste: EPOCHEN.filter(e => e.regionen[0] === r && laeuft(e, jahr)) })), [jahr]);
  const leer = zugleich.filter(z => !z.liste.length);
  const jetzt = jahr >= HEUTE ? "Heute" : `Um ${jahrText(jahr)}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Zu einem Jahr springen">
        {SPRUENGE.map(([j, text]) => (
          <button key={j} type="button" aria-pressed={jahr === j} onClick={() => setJahr(j)} className={`chip min-h-8 ${jahr === j ? "chip-on" : ""}`}><b>{j === HEUTE ? "" : jahrText(j)}</b> {text}</button>
        ))}
      </div>

      <div className="card overflow-x-auto p-3" tabIndex={0} role="group" aria-label="Zeitstrahl, seitlich verschiebbar">
        <div className="relative min-w-[62rem] pl-32">
          <div className="relative">
            <input type="range" min={0} max={1000} value={Math.round(x * 1000)} onChange={e => setJahr(jahrBei(Number(e.target.value) / 1000))}
              aria-label="Jahr wählen" aria-valuetext={jetzt} className="block h-11 w-full cursor-ew-resize accent-(--accent)" />
            <div className="relative h-5 text-xs text-muted tabular-nums" aria-hidden>
              {STRICHE.map(j => <span key={j} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${platz(j) * 100}%` }}>{jahrText(j)}</span>)}
            </div>
          </div>
          <div className="relative">
            <div className="pointer-events-none absolute inset-0" aria-hidden>
              {STRICHE.map(j => <span key={j} className="absolute inset-y-0 w-px bg-line opacity-60" style={{ left: `${platz(j) * 100}%` }} />)}
            </div>
            {regionen.map(({ r, reihen }) => (
              <div key={r} className="relative border-t border-line py-1.5">
                <span className="absolute -left-32 top-2 w-30 text-xs font-bold leading-tight">{REGIONEN[r]}</span>
                {reihen.map((z, i) => (
                  <div key={i} className="relative h-8">
                    {z.map(e => {
                      const an = laeuft(e, jahr), a = platz(e.von), b = platz(e.bis ?? HEUTE);
                      return (
                        <button key={e.id} type="button" onClick={() => oeffnen(e.id)} title={`${e.name}, ${e.zeit}`}
                          className={`absolute inset-y-0.5 truncate rounded-md border px-1.5 text-left text-xs font-semibold hover:z-10 hover:border-accent ${an ? "border-accent bg-accent text-accent-fg" : "border-line bg-page"}`}
                          style={{ left: `${a * 100}%`, width: `max(calc(${(b - a) * 100}% - 2px), 1.6rem)` }}>{e.name}</button>
                      );
                    })}
                  </div>
                ))}
              </div>
            ))}
            <div className="pointer-events-none absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 bg-fg" style={{ left: `${x * 100}%` }} aria-hidden />
          </div>
        </div>
      </div>

      <section aria-labelledby="zugleich" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 id="zugleich" className="text-3xl font-black tracking-tight tabular-nums">{jetzt}</h2>
          <label className="flex items-center gap-2 text-sm text-muted">Jahr eintippen (vor Christus mit Minus)
            <input type="number" className="input w-28" value={jahr} min={-43000} max={HEUTE} onChange={e => { const n = Math.round(e.target.valueAsNumber); if (Number.isFinite(n)) setJahr(Math.max(-43000, Math.min(HEUTE, n))); }} />
          </label>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {zugleich.flatMap(({ liste }) => liste.map(e => {
            const s = naechste(e, jahr);
            return (
              <article key={e.id} className="card flex flex-col gap-1.5 p-4">
                <p className="text-sm text-muted">{REGIONEN[e.regionen[0]]}</p>
                <button type="button" onClick={() => oeffnen(e.id)} className="self-start text-left text-lg font-bold leading-tight underline decoration-accent decoration-2 underline-offset-4">{e.name}</button>
                <p className="text-sm">{e.kurz}</p>
                {s && <p className="mt-auto pt-1 text-sm"><b className="tabular-nums">{jahrText(s.jahr)}:</b> <MitVerweisen text={s.text} /></p>}
              </article>
            );
          }))}
        </div>
        {leer.length > 0 && <p className="max-w-prose text-sm text-muted">Ohne Eintrag für diese Zeit: {leer.map(z => REGIONEN[z.r]).join(", ")}. Musik gab es dort auch. Es fehlen Funde und Aufzeichnungen, oder sie steht noch nicht in diesem Kompendium.</p>}
      </section>
    </div>
  );
}
