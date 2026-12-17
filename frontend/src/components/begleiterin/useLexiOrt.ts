"use client";
/**
 * Wie eine Sim Lexis Rundgänge füttert (Daten: src/module/<slug>/lexi.json):
 *
 *   useLexiOrt(blatt)                  — wo die Lernenden gerade sind (Blatt/Reiter); gehört zu `ort` im Rundgang
 *   const lexi = useLexiEreignis();    — lexi("geloest:speicher") sagt, was sie getan haben
 *
 * Ereignisse schalten nur Schritte weiter, die genau dieses `bei` haben und nur, wenn die Lernenden
 * »Weiter, wenn ich etwas tue« gewählt haben. Ohne Lexi (aus, Test, Offline-Datei) tun beide nichts.
 */
import { useCallback, useEffect } from "react";
import { useBegleiterin } from "@/contexts/BegleiterinContext";
import { ereignisName } from "@/lib/lexi/rundgang";

export function useLexiOrt(ort: string | null | undefined) {
  const { setOrt } = useBegleiterin();
  useEffect(() => {
    setOrt(ort ?? null);
    return () => setOrt(null);
  }, [ort, setOrt]);
}

export function useLexiEreignis() {
  const { meldeEreignis } = useBegleiterin();
  return useCallback((name: string) => meldeEreignis(name), [meldeEreignis]);
}

/** Dieselben Ereignisse, so wie die Sim sie an die Sitzung meldet (siehe useStandMelden). */
export { ereignisName };
