"use client";
/**
 * 3 – 2 – 1 – Los! groß über dem Wettschreiben. `bis` ist der Zeitpunkt (Date.now()
 * dieses Geräts), an dem es losgeht; er kommt als Restzeit vom Server, damit
 * alle zugleich starten, egal wie ihre Uhren gehen. »Los!« bleibt kurz stehen.
 */
import { useEffect, useState } from "react";

const LOS_MS = 800;

export function StartCountdown({ bis }: { bis: number | null }) {
  const [jetzt, setJetzt] = useState(() => Date.now());
  useEffect(() => {
    if (bis === null) return;
    setJetzt(Date.now());
    const t = setInterval(() => {
      const n = Date.now();
      setJetzt(n);
      if (n > bis + LOS_MS) clearInterval(t);
    }, 100);
    return () => clearInterval(t);
  }, [bis]);

  if (bis === null || jetzt > bis + LOS_MS) return null;
  const rest = bis - jetzt;
  const anzeige = rest > 0 ? String(Math.ceil(rest / 1000)) : "Los!";
  return (
    <div className="fixed inset-0 z-90 flex items-center justify-center pointer-events-none bg-page/40" data-testid="start-countdown">
      <span key={anzeige} role="status" aria-live="assertive"
        className="text-[9rem] sm:text-[12rem] font-black leading-none text-accent drop-shadow-lg animate-pulse">
        {anzeige}
      </span>
    </div>
  );
}
