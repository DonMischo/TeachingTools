"use client";
import { useMemo, useState } from "react";
import { druecke, erzeuge, fertig, GROESSEN, KLICKS, punkteFuer } from "@/lib/hacking/schaltkreis";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Schaltkreis({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const brett = useMemo(() => erzeuge(zufall(seed + stufe * 5), GROESSEN[stufe], KLICKS[stufe]), [seed, stufe]);
  const [an, setAn] = useState(brett.an);
  const [zuege, setZuege] = useState(0);
  const { erg, melde } = useEnde(onEnde);
  const n = brett.n;

  const klick = (i: number) => {
    if (erg) return;
    const neu = druecke(an, n, i);
    setAn(neu); setZuege(z => z + 1);
    if (fertig(neu)) {
      const p = punkte + punkteFuer(stufe, zuege + 1, brett.klicks.length);
      setPunkte(p);
      if (stufe === 2) { melde(true, p, `Alle drei Kreise leuchten (${zuege + 1} Züge im letzten).`); return; }
      const s = stufe + 1;
      setStufe(s); setZuege(0);
      setAn(erzeuge(zufall(seed + s * 5), GROESSEN[s], KLICKS[s]).an);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>KREIS {stufe + 1}/3 ({n}×{n})</span><span>ZÜGE {zuege}</span><span>RICHTWERT {brett.klicks.length}</span><span>PUNKTE {punkte}</span></div>
      <div className="grid gap-1.5 self-start" style={{ gridTemplateColumns: `repeat(${n}, 3.2rem)` }}>
        {an.map((x, i) => <button key={i} className={`hx-feld h-[3.2rem] text-xl ${x ? "an" : ""}`} onClick={() => klick(i)} disabled={!!erg} aria-label={`Knoten ${i % n + 1}/${Math.floor(i / n) + 1} ${x ? "an" : "aus"}`}>{x ? "●" : "○"}</button>)}
      </div>
      <div className="flex gap-2"><button className="hx-btn" onClick={() => { setAn(brett.an); setZuege(0); }} disabled={!!erg}>↺ Zurücksetzen</button></div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
