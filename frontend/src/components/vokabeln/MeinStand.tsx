"use client";
/** »Mein Stand«: wie viele Wörter sitzen, wo es hakt, Grammatik nach Thema. Keine Rangliste, kein Vergleich. */
import { istProblem } from "@/lib/vokabeln/gedaechtnis";
import { beschreibeSpur, type Spieldaten } from "@/lib/vokabeln/spiel";
import { serie, zaehlen, type Lernstand } from "@/lib/vokabeln/stand";
import { STUFEN } from "./Woerterbuch";

export default function MeinStand({ daten, stand }: { daten: Spieldaten; stand: Lernstand }) {
  const jetzt = Date.now();
  const ids = daten.spuren().map(s => s.id);
  const z = zaehlen(stand, ids, jetzt);
  const alle = ids.length || 1;
  const probleme = Object.entries(stand.spuren).filter(([, sp]) => istProblem(sp)).sort((a, b) => b[1].l - a[1].l).slice(0, 8);
  const kategorien = Object.entries(stand.kategorien).filter(([, k]) => k.n >= 2).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n);
  const name = (id: string) => daten.sprache.kategorien.find(k => k.id === id)?.name ?? id;
  const minuten = Math.round(stand.sekunden / 60);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card p-4 flex flex-col gap-3">
        <h3 className="font-black">Wie viel sitzt schon?</h3>
        <div className="flex h-4 rounded overflow-hidden bg-line" role="img" aria-label="Verteilung der Wörter nach Stärke">
          {(["fest", "sicher", "lernen", "problem"] as const).map(s => (
            <div key={s} className={STUFEN[s].farbe} style={{ width: `${(z[s] / alle) * 100}%` }} title={`${STUFEN[s].name}: ${z[s]}`} />
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-1 text-sm">
          {(["fest", "sicher", "lernen", "problem", "neu"] as const).map(s => (
            <li key={s} className="flex items-center gap-2">
              <span className={`inline-block w-3 h-3 rounded-full ${STUFEN[s].farbe}`} /> {STUFEN[s].name}: <b>{z[s]}</b>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">🔥 {serie(stand.tage, jetzt)} {serie(stand.tage, jetzt) === 1 ? "Tag" : "Tage"} in Folge · ⏱ {minuten} Min. geübt</p>
      </section>

      <section className="card p-4 flex flex-col gap-2">
        <h3 className="font-black">Hier üben wir noch</h3>
        {probleme.length === 0 ? <p className="text-sm text-muted">Gerade gibt es keine Problemwörter. 👍</p> : (
          <ul className="text-sm flex flex-col gap-1">
            {probleme.map(([id, sp]) => {
              const b = beschreibeSpur(daten, id);
              return b ? <li key={id} className="flex justify-between gap-3"><span>{b.text}</span><span className="text-muted shrink-0">{sp.l}× falsch</span></li> : null;
            })}
          </ul>
        )}
      </section>

      {kategorien.length > 0 && (
        <section className="card p-4 flex flex-col gap-2 lg:col-span-2">
          <h3 className="font-black">Grammatik</h3>
          <ul className="flex flex-col gap-2">
            {kategorien.map(([id, k]) => {
              const p = Math.round((k.r / k.n) * 100);
              return (
                <li key={id} className="text-sm">
                  <div className="flex justify-between"><span>{name(id)}</span><span className="text-muted">{p} % ({k.n} Aufgaben)</span></div>
                  <div className="h-2 rounded bg-line overflow-hidden"><div className={p >= 75 ? "bg-ok h-full" : p >= 50 ? "bg-amber-400 h-full" : "bg-bad h-full"} style={{ width: `${p}%` }} /></div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
