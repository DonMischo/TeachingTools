"use client";
/** »Mein Wörterbuch«: alles, was bis zum freigeschalteten Kapitel bekannt ist, nach Kapitel, mit Stärke. */
import { useMemo, useState } from "react";
import { stufe, type Stufe } from "@/lib/vokabeln/gedaechtnis";
import type { Spieldaten } from "@/lib/vokabeln/spiel";
import type { Lernstand } from "@/lib/vokabeln/stand";
import { nachKapitel } from "@/lib/vokabeln/woerterbuch";
import { sprich } from "./Runde";

export const STUFEN: Record<Stufe, { name: string; farbe: string }> = {
  neu: { name: "neu", farbe: "bg-line" },
  lernen: { name: "am Lernen", farbe: "bg-amber-400" },
  sicher: { name: "sicher", farbe: "bg-accent" },
  fest: { name: "fest", farbe: "bg-ok" },
  problem: { name: "Problem", farbe: "bg-bad" },
};

const REIHE: Stufe[] = ["problem", "neu", "lernen", "sicher", "fest"];

export default function Woerterbuch({ daten, stand }: { daten: Spieldaten; stand: Lernstand }) {
  const [suche, setSuche] = useState("");
  const jetzt = Date.now();
  const gruppen = useMemo(() => {
    const q = suche.trim().toLowerCase();
    const treffer = q
      ? daten.woerter.filter(w => w.fremd.toLowerCase().includes(q) || w.deutsch.some(d => d.toLowerCase().includes(q)))
      : daten.woerter;
    return nachKapitel(treffer);
  }, [daten, suche]);

  const stufeVon = (id: string): Stufe => {
    const a = stufe(stand.spuren[`${id}.fd`], jetzt), b = stufe(stand.spuren[`${id}.df`], jetzt);
    return REIHE[Math.min(REIHE.indexOf(a), REIHE.indexOf(b))];
  };

  if (daten.woerter.length === 0) return <p className="card p-4 text-muted text-sm">Im Wörterbuch ist noch nichts. Es wächst mit jedem freigeschalteten Kapitel.</p>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <input className="input w-64" placeholder="Suchen …" value={suche} onChange={e => setSuche(e.target.value)} aria-label="Wörterbuch durchsuchen" />
        <ul className="flex flex-wrap gap-3 text-xs text-muted" aria-label="Legende">
          {REIHE.map(s => <li key={s} className="flex items-center gap-1"><span className={`inline-block w-3 h-3 rounded-full ${STUFEN[s].farbe}`} />{STUFEN[s].name}</li>)}
        </ul>
        <button className="btn-secondary ml-auto print:hidden" onClick={() => window.print()}>🖨 Drucken</button>
      </div>
      {gruppen.map(g => (
        <section key={`${g.kap}-${g.titel}`} className="card p-4">
          <h3 className="font-black mb-2">Kapitel {g.kap > 0 ? g.kap : ""} <span className="font-normal text-muted">{g.titel}</span></h3>
          <ul className="grid md:grid-cols-2 gap-x-8">
            {g.eintraege.map(w => (
              <li key={w.id} className="flex items-baseline gap-2 py-1 border-b border-line/50">
                <span className={`inline-block w-3 h-3 rounded-full shrink-0 self-center ${STUFEN[stufeVon(w.id)].farbe}`} title={STUFEN[stufeVon(w.id)].name} />
                <span className="font-bold">{[w.artikel, w.fremd].filter(Boolean).join(" ")}</span>
                {w.formen.length > 0 && <span className="text-xs text-muted">({w.formen.join(", ")})</span>}
                <span className="text-muted">= {w.deutsch.join(" / ")}</span>
                <button className="ml-auto text-sm print:hidden" onClick={() => sprich(w.fremd, daten.sprache.stimme)} aria-label={`${w.fremd} anhören`}>🔊</button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
