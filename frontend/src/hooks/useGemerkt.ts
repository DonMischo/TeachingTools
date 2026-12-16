"use client";
/**
 * `usePerson(gastToken)` setzt die aktuelle Person für `personSchluessel` (lib/person.ts) und gibt sie
 * zurück — als `key` um die Sim, damit sie neu lädt, sobald das Konto bekannt ist.
 *
 * `useGemerkt(name, start)` ist ein useState, der seinen Wert je Person im Browser merkt.
 * Laden im Effekt, Schreiben nur beim Ändern (sonst überschreibt StrictMode den Stand).
 */
import { useCallback, useEffect, useState, type SetStateAction } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { personSchluessel, personVon, setzePerson } from "@/lib/person";
import { speicherGeaendert } from "@/lib/modulSpeicher";

export function usePerson(gastToken?: string | null): string {
  const { auth } = useAuth();
  const p = personVon(auth, gastToken);
  setzePerson(p);
  return p;
}

/** Passt ein gelesener Wert zur Form des Startwerts? (Grob: Art und Liste/keine Liste.) */
const passt = (x: unknown, start: unknown) =>
  x !== null && typeof x === typeof start && Array.isArray(x) === Array.isArray(start);

export function useGemerkt<T>(name: string, start: T) {
  const schluessel = personSchluessel(name);
  const [wert, setWert] = useState<T>(start);
  useEffect(() => {
    try {
      const roh = localStorage.getItem(schluessel);
      const x: unknown = roh == null ? null : JSON.parse(roh);
      if (passt(x, start)) setWert(x as T);
    } catch { /* kaputt oder gesperrt: Startwert */ }
    // start ist je Stelle fest; neu laden nur, wenn sich der Schlüssel ändert
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schluessel]);
  const setzen = useCallback((x: SetStateAction<T>) => setWert(alt => {
    const neu = typeof x === "function" ? (x as (a: T) => T)(alt) : x;
    try {
      const text = JSON.stringify(neu);
      if (text !== localStorage.getItem(schluessel)) {
        localStorage.setItem(schluessel, text);
        speicherGeaendert(schluessel); // wirkt nur bei Schlüsseln, die mit dem Konto wandern
      }
    } catch { /* nur Komfort */ }
    return neu;
  }), [schluessel]);
  return [wert, setzen] as const;
}
