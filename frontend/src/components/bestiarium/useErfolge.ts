"use client";
/**
 * Haken für Erfolge (siehe lib/bestiarium/erfolge.ts): `melde(ereignis)` gibt ein Spielereignis weiter, die Prüfung trägt neue Erfolge in
 * den Spielstand ein, und `anzeige` ist der Erfolg, der gerade als Hinweis gezeigt wird. Solange keine Erfolge definiert sind, tut `melde`
 * nichts (kein Rendern, kein Aufwand).
 */
import { useCallback, useEffect, useState } from "react";
import "@/lib/bestiarium/erfolgeListe";
import { ERFOLGE, pruefeErfolge, type ErfolgDef, type ErfolgEreignis } from "@/lib/bestiarium/erfolge";
import type { Stand } from "@/lib/bestiarium/stand";

/** So lange (ms) bleibt der Hinweis auf einen neuen Erfolg stehen */
const ANZEIGE_MS = 5000;

export function useErfolge(setStand: (f: (s: Stand) => Stand) => void) {
  const [warten, setWarten] = useState<ErfolgDef[]>([]);
  const melde = useCallback((e: ErfolgEreignis) => {
    if (!ERFOLGE.length) return;
    setStand(s => {
      const r = pruefeErfolge(s, e);
      if (r.neu.length) queueMicrotask(() => setWarten(w => [...w, ...r.neu.filter(n => !w.some(x => x.id === n.id))]));
      return r.stand;
    });
  }, [setStand]);
  const anzeige = warten[0] ?? null;
  useEffect(() => {
    if (!anzeige) return;
    const id = window.setTimeout(() => setWarten(w => w.slice(1)), ANZEIGE_MS);
    return () => window.clearTimeout(id);
  }, [anzeige]);
  return { melde, anzeige, schliesse: () => setWarten(w => w.slice(1)) };
}
