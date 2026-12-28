"use client";
/** Schutzregeln: Bei acht Aussagen entscheiden, was dazugehört und was falsch ist. */
import { useState } from "react";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useSimMelden } from "@/hooks/useSimStand";
import { MERKSATZ, REGELN } from "@/lib/saeuren/versuche";

export default function Regeln({ onGeschafft }: { onGeschafft: () => void }) {
  const [wahl, setWahl] = useState<Record<string, boolean>>({});
  const [geprueft, setGeprueft] = useState(false);
  const melden = useSimMelden();
  const fehler = REGELN.filter(r => wahl[r.id] !== r.gehoert).length;
  const pruefe = () => {
    setGeprueft(true);
    melden.geloest("versuch", fehler === 0, `Schutzregeln beim Umgang mit Säuren: ${REGELN.length - fehler} von ${REGELN.length} richtig`);
    if (!fehler) onGeschafft();
  };
  return (
    <section className="card p-4 flex flex-col gap-3" aria-label="Schutzregeln">
      <p className="font-bold text-accent">Merksatz: »{MERKSATZ}«</p>
      <h3 className="font-bold">Was gehört dazu, was ist falsch?</h3>
      <ul className="flex flex-col gap-2">
        {REGELN.map(r => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
            <span className="text-sm">{r.text}</span>
            <span className="flex gap-1.5">
              {([true, false] as const).map(w => (
                <button key={String(w)} type="button" aria-pressed={wahl[r.id] === w} aria-label={`${w ? "gehört dazu" : "ist falsch"}: ${r.text}`}
                  className={wahl[r.id] === w ? "chip chip-on" : "chip"} onClick={() => { setWahl(a => ({ ...a, [r.id]: w })); setGeprueft(false); }}>
                  {w ? "gehört dazu" : "ist falsch"}
                </button>
              ))}
            </span>
            {geprueft && <span className={`w-full text-sm ${wahl[r.id] === r.gehoert ? "text-ok" : "text-bad"}`}>{wahl[r.id] === r.gehoert ? "✓" : "✗"} {r.warum}</span>}
          </li>
        ))}
      </ul>
      <button type="button" className="btn-primary self-start" disabled={Object.keys(wahl).length < REGELN.length} onClick={pruefe}>Prüfen</button>
      <Tipp text={geprueft && fehler ? "Frag dich bei jeder Aussage: Schützt das, oder bringt es Säure an Haut, Augen oder Mund?" : null} titel="✋ Noch nicht" />
      {geprueft && !fehler && <p role="status" className="text-sm font-bold text-ok">Alle acht richtig eingeordnet.</p>}
    </section>
  );
}
