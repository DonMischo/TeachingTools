"use client";
/**
 * `const [wert, setzen, bereit] = useModulSpeicher(slug, start)` — ein useState, der mit dem Konto
 * auf andere Geräte wandert. Braucht "speicher" in der modul.json; den Abgleich mit dem Server macht
 * <SpeicherAbgleich>, den der Rahmen um solche Sims legt (module/komponenten.ts).
 *
 * Gespeichert wird je Person unter `hp_modul_<slug>__<person>`; Gäste bleiben im Browser. Hat die Sim
 * schon einen Schlüssel, nennt sie ihn als `basis` — derselbe wie "speicher.basis" in der modul.json.
 * Laden im Effekt, Schreiben nur beim Ändern (sonst überschreibt StrictMode den Stand).
 */
import { useCallback, useEffect, useState, type SetStateAction } from "react";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { usePerson } from "@/hooks/useGemerkt";
import { speicherGeaendert, speicherSchluessel } from "@/lib/modulSpeicher";

/** Passt ein gelesener Wert zur Form des Startwerts? (Grob: Art und Liste/keine Liste.) */
const passt = (x: unknown, start: unknown) =>
  x !== null && typeof x === typeof start && Array.isArray(x) === Array.isArray(start);

function lies<T>(schluessel: string, start: T): T {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(schluessel) ?? "null");
    return passt(x, start) ? x as T : start;
  } catch {
    return start;
  }
}

export function useModulSpeicher<T>(slug: string, start: T, basis = `hp_modul_${slug}`) {
  const person = usePerson(useSimZugang()?.token);
  const schluessel = speicherSchluessel(basis, person);
  const [s, setS] = useState<{ schluessel: string; wert: T }>({ schluessel: "", wert: start });
  useEffect(() => {
    setS({ schluessel, wert: lies(schluessel, start) });
    // start ist je Stelle fest; neu laden nur, wenn sich der Schlüssel ändert
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schluessel]);
  const setzen = useCallback((x: SetStateAction<T>) => setS(alt => {
    if (alt.schluessel !== schluessel) return alt;
    const wert = typeof x === "function" ? (x as (a: T) => T)(alt.wert) : x;
    if (Object.is(wert, alt.wert)) return alt;
    try {
      // Nur echte Änderungen zählen: sonst gälte jeder Besuch als »hier geändert«.
      const text = JSON.stringify(wert);
      if (text !== localStorage.getItem(schluessel)) {
        localStorage.setItem(schluessel, text);
        speicherGeaendert(schluessel);
      }
    } catch { /* nur Komfort */ }
    return { schluessel, wert };
  }), [schluessel]);
  const bereit = s.schluessel === schluessel;
  return [bereit ? s.wert : start, setzen, bereit] as const;
}
