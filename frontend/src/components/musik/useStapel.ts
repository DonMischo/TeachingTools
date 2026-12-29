"use client";
/**
 * Offene Pop-ups als Stapel im Browserverlauf: Jeder Verweis ist ein Schritt, »zurück« (auch die Taste am Handy)
 * geht einen Schritt zurück, und `#kora` in der Adresse öffnet den Eintrag direkt. So lässt sich ein Link teilen.
 */
import { useCallback, useEffect, useState } from "react";

const adresse = () => window.location.pathname + window.location.search;
const lies = (state: unknown): string[] => {
  const s = (state as { musik?: unknown } | null)?.musik;
  return Array.isArray(s) ? s.filter((x): x is string => typeof x === "string") : [];
};

export function useStapel(gibtEs: (id: string) => boolean) {
  const [stapel, setStapel] = useState<string[]>([]);
  const schreib = (neu: string[]) => window.history.pushState({ ...window.history.state, musik: neu }, "", `${adresse()}#${neu.at(-1)}`);

  useEffect(() => {
    const geh = () => {
      const vorhanden = lies(window.history.state), anker = decodeURIComponent(window.location.hash.slice(1));
      if (vorhanden.length || !anker || !gibtEs(anker)) { setStapel(vorhanden); return; }
      // Geteilter Link: die Seite selbst darunterlegen, damit »Schließen« hier bleibt
      window.history.replaceState({ ...window.history.state, musik: [] }, "", adresse());
      schreib([anker]);
      setStapel([anker]);
    };
    geh();
    window.addEventListener("popstate", geh);
    return () => window.removeEventListener("popstate", geh);
    // einmal anmelden, gibtEs ändert sich nicht
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const oeffnen = useCallback((id: string) => {
    if (!gibtEs(id)) return;
    const alt = lies(window.history.state);
    if (alt.at(-1) === id) return;
    const neu = [...alt, id];
    schreib(neu);
    setStapel(neu);
  }, [gibtEs]);
  const zurueck = useCallback(() => window.history.back(), []);
  const schliessen = useCallback(() => {
    const n = lies(window.history.state).length;
    if (n) window.history.go(-n);
    setStapel([]);
  }, []);
  return { stapel, oeffnen, zurueck, schliessen };
}
