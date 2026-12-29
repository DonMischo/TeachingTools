"use client";
/** Spiel »Spuren«: fertige Zellen ansehen und herausfinden, was beim Teilen geschah. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { rng } from "@/lib/bausteine/rng";
import { fall, punkte, reihenfolge, SPUREN, SPUR_LISTE, type Spur } from "@/lib/zellteilung/spuren";
import { zellen, type Teilung } from "@/lib/zellteilung/teilung";
import type { BlattProps } from "@/lib/zellteilung/sitzung";
import { Satz, Zeichnung } from "./Zeichnung";

interface Runde { faelle: { spur: Spur; t: Teilung }[]; nr: number; falsch: Spur[]; geloest: boolean; summe: number }
const MAX = 60;

export default function Spuren({ fortschritt, aendere }: BlattProps) {
  const melden = useSimMelden(), [r, setR] = useState<Runde | null>(null);
  const beginne = () => { const z = rng(Math.floor(Math.random() * 1e9)); setR({ faelle: reihenfolge(z).map(spur => ({ spur, t: fall(spur, z) })), nr: 0, falsch: [], geloest: false, summe: 0 }); };
  const f = r && r.faelle[r.nr];
  const rate = (s: Spur) => {
    if (!r || !f || r.geloest) return;
    if (s !== f.spur) { setR({ ...r, falsch: [...r.falsch, s] }); return; }
    const summe = r.summe + punkte(r.falsch.length + 1); setR({ ...r, geloest: true, summe });
    if (r.nr === r.faelle.length - 1) { melden.gespielt("spuren", summe, `Spuren: ${summe} von ${MAX} Punkten`); aendere(alt => ({ ...alt, spuren: Math.max(alt.spuren, summe) })); }
  };
  if (!r || !f) return (
    <section className="card p-5 flex flex-col gap-3 max-w-2xl">
      <h2 className="font-bold text-lg">Was ist hier passiert?</h2>
      <p>Du siehst fertige Zellen. Am Anfang war immer eine Zelle mit sechs Chromosomen, drei Paare. Zähl nach und finde heraus, wie sie geteilt wurde und ob etwas schiefging. Sechs Fälle, beim ersten Versuch gibt es 10 Punkte, beim zweiten 5.</p>
      {fortschritt.spuren > 0 && <p className="text-sm text-muted">Dein Bestwert: {fortschritt.spuren} von {MAX}</p>}
      <button type="button" className="btn-primary self-start" onClick={beginne}>Spuren suchen</button>
    </section>
  );
  const letzte = r.nr === r.faelle.length - 1;
  return (
    <section className="flex flex-col gap-3">
      <p className="font-bold">Fall {r.nr + 1} von {r.faelle.length} · {r.summe} Punkte</p>
      <div className="grid lg:grid-cols-[3fr_2fr] gap-4 items-start">
        <div className="flex flex-col gap-2">
          <Zeichnung t={{ ...f.t, faeden: f.t.faeden.filter(x => !x.weg) }} />
          {/* Am Handy sind die Buchstaben im großen Bild zu klein: dieselben Zellen noch einmal von nahem */}
          <div className="grid grid-cols-2 gap-2 sm:hidden">{zellen(f.t).map((z, i) => <div key={i} className="rounded-xl border border-line p-1" style={{ background: "linear-gradient(135deg, #fbf3e2, #cfc6e2)" }}><Satz straenge={z} titel={`Zelle ${i + 1}: ${z.length} Chromosomen`} /></div>)}</div>
        </div>
        <div className="flex flex-col gap-2" role="group" aria-label="Was ist passiert?">
          {SPUR_LISTE.map(s => {
            const ok = r.geloest && s === f.spur, falsch = r.falsch.includes(s);
            return <button key={s} type="button" disabled={r.geloest || falsch} onClick={() => rate(s)} className={`rounded-xl border-2 p-3 text-left font-bold ${ok ? "border-ok bg-ok/10 text-ok" : falsch ? "border-bad/40 bg-bad/10 text-bad" : "border-line hover:border-line-active"}`}>{ok ? "✓ " : falsch ? "✗ " : ""}{SPUREN[s].text}</button>;
          })}
          <div aria-live="polite">
            {!r.geloest && r.falsch.length > 0 && <p className="text-sm">Noch nicht. Zähl zuerst die Zellen, dann in jeder Zelle, wie oft jedes Paar vorkommt.</p>}
            {r.geloest && <div className="card p-3 flex flex-col gap-2"><p>{SPUREN[f.spur].grund}</p>
              {letzte ? <><p className="font-bold">Geschafft: {r.summe} von {MAX} Punkten.</p><button type="button" className="btn-primary self-start" onClick={beginne}>Neue Fälle</button></>
                : <button type="button" className="btn-primary self-start" onClick={() => setR({ ...r, nr: r.nr + 1, falsch: [], geloest: false })}>Nächster Fall</button>}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}
