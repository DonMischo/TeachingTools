"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { erzeuge, MAX_ALARM, position, punkteFuer, RUNDEN, tempo, treffer, type Art } from "@/lib/hacking/nadel";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const FARBE: Record<Art, string> = { gruen: "#46ff7a", blau: "#3fa9ff", rot: "#ff3b5c" };

export default function Nadel({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const seed = useMemo(() => neuerSeed(), []);
  const [runde, setRunde] = useState(0);
  const [punkte, setPunkte] = useState(0);
  const [alarm, setAlarm] = useState(0);
  const [pos, setPos] = useState(0);
  const [meldung, setMeldung] = useState("Stoppe die Nadel in der grünen Zone.");
  const [pause, setPause] = useState(false);
  const { erg, melde } = useEnde(onEnde);
  const zonen = useMemo(() => erzeuge(zufall(seed + runde * 7), runde), [seed, runde]);
  const t0 = useRef(0);

  useEffect(() => {
    if (erg || pause) return;
    t0.current = performance.now();
    let id = 0;
    const lauf = (jetzt: number) => { setPos(position((jetzt - t0.current) / 1000, tempo(runde))); id = requestAnimationFrame(lauf); };
    id = requestAnimationFrame(lauf);
    return () => cancelAnimationFrame(id);
  }, [runde, erg, pause]);

  const stopp = useCallback(() => {
    if (erg || pause) return;
    const art = treffer(zonen, pos);
    const neu = punkte + punkteFuer(art, runde);
    const al = alarm + (art === "rot" ? 1 : 0);
    setPunkte(neu); setAlarm(al); setPause(true);
    setMeldung(art === "blau" ? "Volltreffer! Bonus." : art === "gruen" ? "Sauber gestoppt." : art === "rot" ? "Alarm ausgelöst!" : "Daneben.");
    setTimeout(() => {
      if (al >= MAX_ALARM) { melde(false, 0, "Zweimal Alarm: Die Verbindung wurde getrennt."); return; }
      if (runde + 1 >= RUNDEN) { melde(true, neu, `Alle ${RUNDEN} Runden geschafft, ${al} Alarm.`); return; }
      setRunde(runde + 1); setPause(false); setMeldung("Weiter – die Nadel wird schneller.");
    }, 650);
  }, [erg, pause, zonen, pos, punkte, runde, alarm, melde]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === " ") { e.preventDefault(); stopp(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [stopp]);

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>RUNDE {runde + 1}/{RUNDEN}</span><span>ALARM {"▮".repeat(alarm)}{"▯".repeat(MAX_ALARM - alarm)}</span><span>PUNKTE {punkte}</span></div>
      <button className="hx-box relative h-24 w-full max-w-2xl p-0 overflow-hidden cursor-pointer" onClick={stopp} disabled={!!erg} aria-label="Nadel stoppen">
        {zonen.map((z, i) => (
          <span key={i} className="absolute top-0 bottom-0" style={{ left: `${z.von * 100}%`, width: `${(z.bis - z.von) * 100}%`, background: FARBE[z.art], opacity: z.art === "blau" ? 0.9 : 0.4, boxShadow: `0 0 12px ${FARBE[z.art]}` }} />
        ))}
        <span className="absolute top-0 bottom-0 w-1 bg-white" style={{ left: `${pos * 100}%`, boxShadow: "0 0 12px #fff" }} />
      </button>
      <p className="hx-mono text-sm" role="status">{meldung}</p>
      <div className="flex gap-2"><button className="hx-btn" onClick={stopp} disabled={!!erg || pause}>STOPP (Leertaste)</button></div>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
