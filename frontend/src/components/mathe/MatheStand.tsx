"use client";
/**
 * Stand einer Mathe-Sim an die Sitzung melden (lib/mathe-stand.ts): die Sim
 * legt `MatheStandGeben` um ihren Inhalt, die Blätter darin melden mit
 * `useMelden()` — ohne Anbieter (Tests, eingebettete Teile) tut es nichts.
 */
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useSimStand } from "@/hooks/useSimStand";
import type { MausZugang } from "@/lib/api";
import { geprueft, gespielt, leererMatheStand, notiert } from "@/lib/mathe-stand";

export type Melder = {
  /** Aufgabe geprüft; `id` = Aufgabenart in der Matrix. */
  geprueft: (id: string, ok: boolean, text: string) => void;
  /** Spielrunde zu Ende mit Punktzahl. */
  gespielt: (id: string, punkte: number, text: string) => void;
  /** Etwas ausprobiert, ohne richtig/falsch. */
  notiert: (text: string) => void;
};

const nichts: Melder = { geprueft: () => {}, gespielt: () => {}, notiert: () => {} };
const Ctx = createContext<Melder>(nichts);

export const useMelden = () => useContext(Ctx);

export function MatheStandGeben({ slug, aktuell, zugang, children }: {
  slug: string; aktuell?: string | null; zugang?: MausZugang; children: ReactNode;
}) {
  const { aendern } = useSimStand(slug, leererMatheStand, aktuell, zugang);
  const melder = useMemo<Melder>(() => ({
    geprueft: (id, ok, text) => aendern(s => geprueft(s, id, ok, text)),
    gespielt: (id, punkte, text) => aendern(s => gespielt(s, id, punkte, text)),
    notiert: text => aendern(s => notiert(s, text)),
  }), [aendern]);
  // Welches Blatt geöffnet wurde, steht im Verlauf — so sieht man auch reines Erkunden.
  useEffect(() => { if (aktuell) melder.notiert(`Geöffnet: ${aktuell}`); }, [aktuell, melder]);
  return <Ctx.Provider value={melder}>{children}</Ctx.Provider>;
}
