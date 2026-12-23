"use client";
/**
 * Die beiden Schalter der Sim »Anatomie« (Namen, Klasse) als Kontext, mit Voreinstellung,
 * damit Teile auch allein laufen. Dazu das Melden von angesehenen Teilen an die Sitzung.
 */
import { createContext, useCallback, useContext, useRef } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { name, teil, type Namen } from "@/lib/anatomie/teile";
import type { Klasse } from "@/lib/anatomie/typen";

export type Einstellung = { namen: Namen; klasse: Klasse };
export const STANDARD: Einstellung = { namen: "alltag", klasse: 6 };

export const Einstellungen = createContext<Einstellung>(STANDARD);
export const useEinstellungen = () => useContext(Einstellungen);

/** Meldet »Angesehen: …«, dasselbe Teil nicht zweimal hintereinander. */
export function useAngesehen() {
  const melden = useSimMelden();
  const { namen } = useEinstellungen();
  const zuletzt = useRef<string | null>(null);
  return useCallback((id: string) => {
    if (zuletzt.current === id) return;
    zuletzt.current = id;
    melden.erkundet(`Angesehen: ${name(teil(id), namen)}`, "teile");
  }, [melden, namen]);
}
