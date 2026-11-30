"use client";
/**
 * Stand einer Sim für das Sitzungs-Dashboard (docs/styleguide.md, Abschnitt 9).
 *
 * `useSimStand(slug, leer, aktuell?, zugang?)` ist die gemeinsame Grundlage:
 * - Jede Sim hat ihre eigene Datenform `S` (mit `log`), `leer()` liefert den Anfang.
 * - Der Stand liegt je Sitzungscode im Browser (Neuladen setzt ihn nicht zurück)
 *   und geht per useMeinStand an die Lehrkraft.
 * - Ohne Sitzung (Lehrkraft, freies Üben) bleibt er nur im Speicher und wird nicht gemeldet.
 * - Laden im Effekt, Schreiben nur beim Ändern — sonst überschreibt StrictMode den Stand.
 *
 * Für Sims mit Aufgaben/Spielen/Erkunden gibt es darauf `useStandMelden`
 * (Form lib/simStand.ts, Ansicht `simAnsicht`).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useMeinStand } from "@/hooks/useMeinStand";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import type { MausZugang } from "@/lib/api";
import { erkundet, geloest, gespielt, leererSimStand, mitLog, type MitLog, type SimStand } from "@/lib/simStand";

export { mitLog, type MitLog };

function lies<S>(name: string | null): Partial<S> {
  if (!name) return {};
  try { return JSON.parse(localStorage.getItem(name) ?? "{}") as Partial<S>; } catch { return {}; }
}

function schreib(name: string | null, stand: unknown) {
  if (!name) return;
  try { localStorage.setItem(name, JSON.stringify(stand)); } catch { /* nur Komfort */ }
}

export function useSimStand<S extends MitLog>(slug: string, leer: () => S, aktuell?: string | null, zugangProp?: MausZugang) {
  const ausKontext = useSimZugang();
  const zugang = zugangProp ?? ausKontext;
  const name = zugang ? `hp_sim_stand_${slug}_${zugang.code}` : null;
  const [s, setS] = useState<{ name: string | null; stand: S }>(() => ({ name: null, stand: leer() }));
  useEffect(() => {
    setS(alt => (alt.name === name ? alt : { name, stand: { ...leer(), ...lies<S>(name) } }));
    // leer ist je Sim fest; neu laden nur, wenn sich die Sitzung ändert
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  const aendern = useCallback((f: (s: S) => S) => setS(alt => {
    if (alt.name !== name) return alt;
    const stand = f(alt.stand);
    schreib(name, stand);
    return { name, stand };
  }), [name]);

  const stand = s.name === name ? s.stand : null;
  useMeinStand(zugang, stand, aktuell);
  return { stand: stand ?? s.stand, aendern };
}

export type Melden = {
  geloest: (id: string, ok: boolean, text: string) => void;
  gespielt: (id: string, punkte: number, text: string) => void;
  erkundet: (text: string, zaehler?: string) => void;
};

const nichts: Melden = { geloest: () => {}, gespielt: () => {}, erkundet: () => {} };
/** Unterkomponenten melden über `useSimMelden()`; die Sim stellt `melden` per `<SimMelden.Provider>` bereit. */
export const SimMelden = createContext<Melden>(nichts);
export const useSimMelden = () => useContext(SimMelden);

/** Stand in der gemeinsamen Form (Aufgaben, Spiele, Erkunden, Verlauf). */
export function useStandMelden(slug: string, aktuell?: string | null, zugang?: MausZugang) {
  const { stand, aendern } = useSimStand<SimStand>(slug, leererSimStand, aktuell, zugang);
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => aendern(s => geloest(s, id, ok, text)),
    gespielt: (id, punkte, text) => aendern(s => gespielt(s, id, punkte, text)),
    erkundet: (text, zaehler) => aendern(s => erkundet(s, text, zaehler)),
  }), [aendern]);
  return { stand, melden };
}
