"use client";
/**
 * Vorlese-Knopf: liest einen Text mit der Sprachausgabe des Browsers vor (speechSynthesis), ohne Server.
 * Ein zweiter Klick hält an. Fehlt die Sprachausgabe im Browser, zeigt sich kein Knopf.
 */
import { useEffect, useState } from "react";
import type { Sprache } from "@/lib/bestiarium/daten";

export function Vorlesen({ text, sprache, className = "" }: { text: string | (string | undefined)[]; sprache: Sprache; className?: string }) {
  const [kann, setKann] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  useEffect(() => {
    setKann(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => { if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel(); };
  }, []);
  const inhalt = (Array.isArray(text) ? text : [text]).filter(Boolean).join(" ");
  // neuer Text: laufende Ausgabe gehört zum alten
  useEffect(() => { setLaeuft(false); }, [inhalt]);
  if (!kann || !inhalt) return null;
  const de = sprache === "de";
  const klick = () => {
    const s = window.speechSynthesis;
    s.cancel();
    if (laeuft) { setLaeuft(false); return; }
    const u = new SpeechSynthesisUtterance(inhalt);
    u.lang = de ? "de-DE" : "en-GB";
    u.rate = 0.95;
    u.onend = u.onerror = () => setLaeuft(false);
    setLaeuft(true);
    s.speak(u);
  };
  const titel = laeuft ? (de ? "Vorlesen anhalten" : "Stop reading") : de ? "Vorlesen" : "Read aloud";
  return (
    <button type="button" className={`btn-secondary shrink-0 px-2 py-0.5 text-sm ${className}`} aria-pressed={laeuft} aria-label={titel} title={titel} onClick={klick}>
      <span aria-hidden>{laeuft ? "⏹" : "🔊"}</span>
    </button>
  );
}
