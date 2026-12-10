"use client";
import { useEffect, useMemo, useState } from "react";
import { erzeuge, punkteFuer, RUNDEN, SPALTEN, ZEIT } from "@/lib/hacking/codeabgleich";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

export default function Abgleich({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [rest, setRest] = useState(ZEIT[0]);
  const [falsch, setFalsch] = useState<number[]>([]);
  const { erg, melde } = useEnde(onEnde);
  const r = useMemo(() => erzeuge(zufall(seed + stufe * 31), stufe), [seed, stufe]);

  useEffect(() => {
    if (erg) return;
    const t = setInterval(() => setRest(x => x - 0.25), 250);
    return () => clearInterval(t);
  }, [erg]);
  useEffect(() => { if (rest <= 0 && !erg) melde(false, 0, "Die Zeit ist abgelaufen – der Block wurde nicht gefunden."); }, [rest, erg, melde]);

  const klick = (i: number) => {
    if (erg || falsch.includes(i)) return;
    if (i === r.index) {
      const neu = punkte + punkteFuer(stufe, rest);
      setPunkte(neu);
      if (stufe + 1 >= RUNDEN) { melde(true, neu, "Alle drei Blöcke gefunden."); return; }
      setStufe(stufe + 1); setRest(ZEIT[stufe + 1]); setFalsch([]);
    } else {
      setFalsch(f => [...f, i]); setRest(x => x - 3);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>RUNDE {stufe + 1}/{RUNDEN}</span><span className={rest < 8 ? "hx-blink" : ""}>ZEIT {Math.max(0, rest).toFixed(0)} s</span><span>PUNKTE {punkte}</span></div>
      <div className="hx-box p-3 hx-mono self-start">ZIEL: <span className="hx-glow text-2xl font-black tracking-widest">{r.ziel}</span></div>
      <div className="grid gap-1.5 self-start" style={{ gridTemplateColumns: `repeat(${SPALTEN[stufe]}, minmax(0, auto))` }} role="group" aria-label="Datenblöcke">
        {r.felder.map((f, i) => (
          <button key={i} className={`hx-feld hx-mono px-2 py-2 text-sm ${falsch.includes(i) ? "weg" : ""}`} disabled={!!erg || falsch.includes(i)} onClick={() => klick(i)}>{f}</button>
        ))}
      </div>
      <p className="hx-mono text-xs opacity-70">Falscher Block: −3 Sekunden. Prüfe jedes Zeichen – die Blöcke unterscheiden sich nur in ein bis zwei Stellen.</p>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
