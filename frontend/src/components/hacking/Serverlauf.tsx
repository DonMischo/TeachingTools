"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { gesamtPunkte, geschafft, LEBEN, neu, SPUREN, takt, TAKTE, type Ding } from "@/lib/hacking/serverlauf";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, useEnde, type SpielProps } from "./Konsole";

const SYM: Record<string, string> = { daten: "◆", firewall: "▓", bonus: "★" };
const FARBE: Record<string, string> = { daten: "#39d0ff", firewall: "#ff3b5c", bonus: "#ffd166" };

export default function Serverlauf({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const r = useMemo(() => zufall(neuerSeed()), []);
  const [z, setZ] = useState(neu);
  const [laeuft, setLaeuft] = useState(false);
  const bew = useRef<-1 | 0 | 1>(0);
  const { erg, melde } = useEnde(onEnde);

  useEffect(() => {
    if (!laeuft || erg) return;
    const t = setInterval(() => {
      setZ(alt => { const n = takt(alt, r, bew.current); bew.current = 0; return n; });
    }, 300);
    return () => clearInterval(t);
  }, [laeuft, erg, r]);
  useEffect(() => {
    if (z.ende && !erg) melde(geschafft(z), gesamtPunkte(z), geschafft(z) ? `Server durchquert: ${z.daten} Daten, ${z.leben} Leben übrig.` : "Alle Leben verloren – die Firewalls haben dich gestoppt.");
  }, [z, erg, melde]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a") { e.preventDefault(); bew.current = -1; setLaeuft(true); }
      if (e.key === "ArrowRight" || e.key === "d") { e.preventDefault(); bew.current = 1; setLaeuft(true); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="hx-mono text-sm flex gap-4 flex-wrap"><span>LEBEN {"♥".repeat(Math.max(0, z.leben))}{"♡".repeat(LEBEN - Math.max(0, z.leben))}</span><span>DATEN {z.daten}</span><span>PUNKTE {z.punkte}</span><span>TAKT {z.takt}/{TAKTE}</span></div>
      <div className="hx-box p-2 self-start" role="img" aria-label="Server-Lauf: Spielfeld">
        {z.reihen.map((reihe, i) => (
          <div key={i} className="flex gap-1 mb-1">
            {reihe.map((d: Ding, s) => {
              const unten = i === z.reihen.length - 1, ich = unten && s === z.spur;
              return <span key={s} className={`hx-feld w-10 h-8 text-lg ${ich ? "an" : ""}`} style={d ? { color: FARBE[d], opacity: 1 } : undefined}>{ich ? (d === "firewall" ? "✖" : "▲") : d ? SYM[d] : ""}</span>;
            })}
          </div>
        ))}
      </div>
      {!erg && (
        <div className="flex gap-2">
          <button className="hx-btn" onClick={() => { bew.current = -1; setLaeuft(true); }} aria-label="nach links">← links</button>
          <button className="hx-btn" onClick={() => setLaeuft(l => !l)}>{laeuft ? "⏸ Pause" : "▶ Start"}</button>
          <button className="hx-btn" onClick={() => { bew.current = 1; setLaeuft(true); }} aria-label="nach rechts">rechts →</button>
        </div>
      )}
      <p className="hx-mono text-xs opacity-70">{SPUREN} Spuren. ◆ Daten +10, ★ Bonus +40, ▓ Firewall −1 Leben. Du triffst, was in deiner Spur in der untersten Reihe liegt.</p>
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
