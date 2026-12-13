"use client";
/**
 * Stand einer Sim für das Sitzungs-Dashboard (docs/styleguide.md, Abschnitt 9).
 *
 * `useSimStand(slug, leer, aktuell?, zugang?)` ist die gemeinsame Grundlage:
 * - Jede Sim hat ihre eigene Datenform `S` (mit `log`), `leer()` liefert den Anfang.
 * - Der Stand liegt je Sitzungscode im Browser (Neuladen setzt ihn nicht zurück)
 *   und geht per useMeinStand an die Lehrkraft. Mit Konto liegt er je Konto
 *   (geteiltes Tablet: das nächste Kind erbt nichts) und kommt vom Server
 *   zurück, wenn dort ein gemeldeter Stand liegt — anderes Gerät, geleerter
 *   Browser-Speicher. Was seit dem Laden geändert wurde, überschreibt er nie.
 * - Ohne Sitzung (Lehrkraft, freies Üben) bleibt er nur im Speicher und wird nicht gemeldet.
 * - Laden im Effekt, Schreiben nur beim Ändern — sonst überschreibt StrictMode den Stand.
 *
 * Für Sims mit Aufgaben/Spielen/Erkunden gibt es darauf `useStandMelden`
 * (Form lib/simStand.ts, Ansicht `simAnsicht`).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useMeinStand } from "@/hooks/useMeinStand";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { useAuth } from "@/contexts/AuthContext";
import { api, type MausZugang } from "@/lib/api";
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

/** Kennung des angemeldeten Kontos für den Speicherschlüssel (»s12«, »t3«), sonst null. */
export function kontoKennung(auth: ReturnType<typeof useAuth>["auth"]): string | null {
  if (!auth) return null;
  const id = auth.student?.id ?? auth.teacher?.id;
  return id == null ? null : `${auth.user_type === "student" ? "s" : "t"}${id}`;
}

/** Passt ein Stand vom Server zu dieser Sim? Alle Felder ihres Anfangsstands müssen da sein. */
export function passtZu(leer: object, daten: Record<string, unknown>): boolean {
  return Object.keys(leer).every(k => k in daten);
}

export function useSimStand<S extends MitLog>(slug: string, leer: () => S, aktuell?: string | null, zugangProp?: MausZugang) {
  const ausKontext = useSimZugang();
  const zugang = zugangProp ?? ausKontext;
  const { auth } = useAuth();
  const konto = zugang ? kontoKennung(auth) : null;
  const name = zugang ? `hp_sim_stand_${slug}_${zugang.code}${konto ? `_${konto}` : ""}` : null;
  // eigen: seit dem Laden selbst geändert — dann gewinnt dieser Stand, nicht der vom Server.
  const [s, setS] = useState<{ name: string | null; stand: S; eigen: boolean }>(
    () => ({ name: null, stand: leer(), eigen: false }));
  // Für welchen Schlüssel hat der Server schon geantwortet? Bis dahin meldet ein
  // Konto nichts — sonst überschriebe der leere Anfang den gespeicherten Stand.
  const [geholt, setGeholt] = useState<string | null>(null);
  useEffect(() => {
    setS(alt => (alt.name === name ? alt : { name, stand: { ...leer(), ...lies<S>(name) }, eigen: false }));
    // leer ist je Sim fest; neu laden nur, wenn sich die Sitzung ändert
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  // Mit Konto: den zuletzt gemeldeten Stand vom Server holen.
  useEffect(() => {
    if (!name || !konto || !zugang) return;
    let aus = false;
    Promise.resolve()
      .then(() => api.sitzungen.meinStand(zugang))
      .then(r => {
        if (aus) return;
        const daten = r?.daten;
        const basis = leer();
        if (daten && passtZu(basis, daten)) {
          const stand = { ...basis, ...(daten as Partial<S>) } as S;
          setS(alt => {
            if (alt.name !== name || alt.eigen) return alt;
            schreib(name, stand);
            return { name, stand, eigen: false };
          });
        }
        setGeholt(name);
      })
      // Ohne Server bleibt der Stand aus dem Browser; gemeldet wird dann erst nach einer eigenen Änderung.
      .catch(() => {});
    return () => { aus = true; };
    // zugang/leer gehören zum Namen; neu laden nur, wenn er sich ändert
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  const aendern = useCallback((f: (s: S) => S) => setS(alt => {
    if (alt.name !== name) return alt;
    const stand = f(alt.stand);
    schreib(name, stand);
    return { name, stand, eigen: true };
  }), [name]);

  const stand = s.name === name ? s.stand : null;
  const melden = !konto || geholt === name || (s.name === name && s.eigen);
  useMeinStand(zugang, melden ? stand : null, aktuell);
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
