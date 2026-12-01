"use client";
/**
 * Anzeige über der Bühne: Stück, Teil, Takt, Fortschritt und das große
 * Vorzählen. Läuft in einer eigenen Bildschleife und schreibt direkt ins DOM,
 * damit React nicht 60-mal je Sekunde neu rendert.
 */
import { useEffect, useRef } from "react";
import type { Stueck } from "@/lib/playalong/typen";
import { schlaegeGesamt, teilBei } from "@/lib/playalong/typen";
import { schlaegeSeit, stelle, wickle, type Transport } from "@/lib/playalong/zeit";

export function Hud({ stueck, transport, uhr, gross = false }: {
  stueck: Stueck;
  transport: Transport;
  uhr: () => number;
  /** Beamer/Vollbild: größere Schrift */
  gross?: boolean;
}) {
  const teil = useRef<HTMLSpanElement>(null);
  const takt = useRef<HTMLSpanElement>(null);
  const balken = useRef<HTMLDivElement>(null);
  const zahl = useRef<HTMLDivElement>(null);
  const d = useRef({ stueck, transport, uhr });
  d.current = { stueck, transport, uhr };

  useEffect(() => {
    let raf = 0;
    let altTeil = "", altTakt = "", altZahl = "";
    const los = () => {
      raf = requestAnimationFrame(los);
      const { stueck: s, transport: tr, uhr: jetzt } = d.current;
      const u = tr.laeuft ? schlaegeSeit(tr, jetzt()) : 0;
      const pos = tr.laeuft ? wickle(tr, Math.max(0, u)) : (tr.ab ?? 0);
      const { takt: tk } = stelle(s, pos);
      const t = teilBei(s, tk)?.name ?? "";
      const tt = `Takt ${Math.min(tk + 1, s.takte)} / ${s.takte}`;
      if (t !== altTeil && teil.current) { teil.current.textContent = t; altTeil = t; }
      if (tt !== altTakt && takt.current) { takt.current.textContent = tt; altTakt = tt; }
      if (balken.current) balken.current.style.width = `${Math.min(100, (pos / schlaegeGesamt(s)) * 100)}%`;
      let z = "";
      if (tr.laeuft && u < 0 && tr.vor) {
        const n = Math.ceil(-u);
        z = n <= tr.vor ? String(tr.vor - n + 1) : "";
      }
      if (zahl.current) {
        if (z !== altZahl) {
          zahl.current.textContent = z;
          altZahl = z;
          zahl.current.animate?.([{ transform: "scale(1.5)", opacity: 0.2 }, { transform: "scale(1)", opacity: 1 }], { duration: 220, easing: "ease-out" });
        }
        zahl.current.style.opacity = z ? "1" : "0";
      }
    };
    raf = requestAnimationFrame(los);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      <div className="absolute top-0 inset-x-0 p-[1.4%] flex items-start gap-3 pointer-events-none">
        <div className="min-w-0">
          <div className={`font-black text-white drop-shadow-[0_0_12px_rgba(167,139,250,0.8)] truncate ${gross ? "text-[clamp(18px,2.6vw,48px)]" : "text-[clamp(14px,1.8vw,28px)]"}`}>
            {stueck.titel}
          </div>
          <div className={`text-violet-200/90 font-semibold flex gap-3 ${gross ? "text-[clamp(12px,1.4vw,26px)]" : "text-[clamp(10px,1.1vw,16px)]"}`}>
            <span ref={teil} />
            <span ref={takt} className="tabular-nums" />
            <span className="tabular-nums">♩ = {Math.round(transport.tempo ?? stueck.tempo)}</span>
          </div>
        </div>
      </div>
      <div className="absolute bottom-0 inset-x-0 h-1.5 bg-white/10 pointer-events-none">
        <div ref={balken} className="h-full bg-gradient-to-r from-fuchsia-500 via-violet-400 to-cyan-300 shadow-[0_0_12px_rgba(167,139,250,0.9)]" />
      </div>
      <div ref={zahl} className="absolute inset-0 grid place-items-center pointer-events-none font-black text-white text-[clamp(80px,22vw,360px)] leading-none drop-shadow-[0_0_40px_rgba(167,139,250,0.95)] opacity-0" />
    </>
  );
}
