"use client";
import { useMemo, useState } from "react";
import { bewerte, geheim, LAENGE, punkteSchloss, SYMBOLE, VERSUCHE } from "@/lib/hacking/mastermind";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Schloss({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const code = useMemo(() => geheim(zufall(neuerSeed())), []);
  const [eingabe, setEingabe] = useState<number[]>([]);
  const [verlauf, setVerlauf] = useState<{ v: number[]; treffer: number; beinahe: number }[]>([]);
  const { erg, melde } = useEnde(onEnde);

  const sende = () => {
    if (eingabe.length !== LAENGE || erg) return;
    const b = bewerte(code, eingabe);
    const neu = [...verlauf, { v: eingabe, ...b }];
    setVerlauf(neu); setEingabe([]);
    if (b.treffer === LAENGE) melde(true, punkteSchloss(neu.length, true), `Schloss nach ${neu.length} Versuchen offen.`);
    else if (neu.length >= VERSUCHE) melde(false, 0, `Schloss blockiert. Der Code war ${code.map(i => SYMBOLE[i]).join(" ")}.`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm">VERSUCH {Math.min(verlauf.length + 1, VERSUCHE)}/{VERSUCHE}</div>
      <div className="hx-box p-3 flex flex-col gap-1.5 self-start min-w-72">
        {Array.from({ length: VERSUCHE }, (_, i) => {
          const z = verlauf[i];
          return (
            <div key={i} className="flex items-center gap-2">
              <span className="hx-mono text-xs opacity-50 w-4">{i + 1}</span>
              {Array.from({ length: LAENGE }, (_, k) => <span key={k} className={`hx-feld w-10 h-9 ${z ? "an" : ""}`}>{z ? SYMBOLE[z.v[k]] : ""}</span>)}
              <span className="hx-mono text-xs ml-2 whitespace-nowrap">{z ? <><span className="hx-glow">{z.treffer} Treffer</span> · {z.beinahe} Beinahe</> : ""}</span>
            </div>
          );
        })}
      </div>
      {!erg && (
        <div className="flex flex-col gap-2">
          <div className="flex gap-1.5 items-center">
            {Array.from({ length: LAENGE }, (_, k) => <span key={k} className="hx-feld w-12 h-11 rand">{eingabe[k] !== undefined ? SYMBOLE[eingabe[k]] : "?"}</span>)}
            <button className="hx-btn ml-2" onClick={sende} disabled={eingabe.length !== LAENGE}>Senden</button>
            <button className="hx-btn" onClick={() => setEingabe(e => e.slice(0, -1))} disabled={!eingabe.length} aria-label="Letztes Symbol löschen">⌫</button>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {SYMBOLE.map((s, i) => <button key={i} className="hx-feld w-12 h-11 text-xl" onClick={() => eingabe.length < LAENGE && setEingabe(e => [...e, i])} aria-label={`Symbol ${s}`}>{s}</button>)}
          </div>
          <p className="hx-mono text-xs opacity-70">Symbole dürfen sich wiederholen. Treffer = richtiges Symbol am richtigen Platz, Beinahe = kommt vor, aber woanders.</p>
        </div>
      )}
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
