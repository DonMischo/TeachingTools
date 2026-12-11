"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { belegt, erzeuge, gewonnen, loesung, punkteFuer, SPALTEN, ziehe, type Zug, type Zustand } from "@/lib/hacking/datenstrom";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const START = (): Zustand => ({ x: Math.floor(SPALTEN / 2), reihe: 0, takt: 0, leben: 3, zuege: 0 });

export default function Datenstrom({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [stufe, setStufe] = useState(0);
  const feld = useMemo(() => erzeuge(zufall(seed + stufe * 13), stufe), [seed, stufe]);
  const [z, setZ] = useState<Zustand>(START);
  const [punkte, setPunkte] = useState(0);
  const [tipp, setTipp] = useState<Zug | null>(null);
  const { erg, melde } = useEnde(onEnde);

  const zug = useCallback((q: Zug) => {
    if (erg) return;
    setTipp(null);
    const n = ziehe(feld, z, q);
    if (gewonnen(feld, n)) {
      const neu = punkte + punkteFuer(stufe, n.zuege, n.leben);
      setPunkte(neu);
      if (stufe === 2) { melde(true, neu, "Alle drei Datenströme überquert."); setZ(n); return; }
      setStufe(stufe + 1); setZ(START()); return;
    }
    setZ(n);
    if (n.leben <= 0) melde(false, 0, "Alle Leben verbraucht – der Datenstrom hat dich erfasst.");
  }, [erg, feld, z, punkte, stufe, melde]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const m: Record<string, Zug> = { ArrowUp: "hoch", w: "hoch", ArrowLeft: "links", a: "links", ArrowRight: "rechts", d: "rechts", " ": "warten" };
      const q = m[e.key];
      if (q) { e.preventDefault(); zug(q); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [zug]);

  const hilfe = () => { const w = loesung(feld, 80); if (w) setTipp(w[0]); };
  const reihen = feld.spuren.length + 2;

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>FELD {stufe + 1}/3</span><span>LEBEN {"♥".repeat(Math.max(0, z.leben))}</span><span>ZÜGE {z.zuege}</span><span>PUNKTE {punkte}</span></div>
      <div className="hx-box p-2 self-start" role="grid" aria-label="Datenspuren">
        {Array.from({ length: reihen }, (_, k) => reihen - 1 - k).map(reihe => (
          <div key={reihe} className="flex gap-1 mb-1">
            {Array.from({ length: SPALTEN }, (_, x) => {
              const ziel = reihe === reihen - 1, start = reihe === 0;
              const paket = !ziel && !start && belegt(feld.spuren[reihe - 1], x, z.takt);
              const ich = z.reihe === reihe && z.x === x;
              return (
                <span key={x} className={`hx-feld w-9 h-9 text-lg ${paket ? "weg" : ""} ${ich ? "an" : ""}`} style={paket ? { background: "#ff9b3c55", opacity: 1 } : undefined} role="gridcell" aria-label={ich ? "Du" : paket ? "Paket" : ziel ? "Ziel" : "frei"}>
                  {ich ? "◉" : paket ? "▓" : ziel ? "⚑" : ""}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      {!erg && (
        <div className="flex gap-2 flex-wrap items-center">
          <button className="hx-btn" onClick={() => zug("links")}>←</button>
          <button className="hx-btn" onClick={() => zug("hoch")}>↑ vor</button>
          <button className="hx-btn" onClick={() => zug("rechts")}>→</button>
          <button className="hx-btn" onClick={() => zug("warten")}>warten</button>
          {z.zuege === 0 && <button className="hx-btn" onClick={hilfe}>Tipp: erster Zug</button>}
          {tipp && <span className="hx-mono text-xs hx-glow">Tipp: {tipp}</span>}
        </div>
      )}
      <p className="hx-mono text-xs opacity-70">Pfeiltasten/WASD, Leertaste wartet. Jeder Zug – auch Warten – lässt die Pakete weiterlaufen.</p>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
