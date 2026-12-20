"use client";
/**
 * Gemeinsamer Zugriff der drei Reiter auf Ton, Welle und Meldungen.
 * Der Player (Web Audio) entsteht erst beim ersten Ton im Browser.
 */
import { createContext, useContext } from "react";
import type { Stereo } from "@/lib/synthforge/core";
import type { Player } from "@/lib/synthforge/audio";

export type KlangKontext = {
  player: Player;
  /** zeigt die Welle oben und spielt sie einmal ab */
  spiele: (st: Stereo) => void;
  /** nur zeigen (z. B. beim Mischen) */
  zeige: (st: Stereo) => void;
  /** Fehlermeldung für die Lernenden (geht über <Tipp>) */
  fehler: (e: unknown) => void;
  /** Hinweis, der kurz stehen bleibt */
  hinweis: (text: string) => void;
  /** Erkunden melden (Dashboard) und Lexi Bescheid geben */
  erkundet: (text: string, zaehler: string) => void;
  /** Lexi: ein eigenes Bedienelement wurde benutzt (`geaendert:<name>`) */
  geaendert: (name: string) => void;
};

export const Klang = createContext<KlangKontext | null>(null);

export function useKlang(): KlangKontext {
  const k = useContext(Klang);
  if (!k) throw new Error("useKlang außerhalb von <Klang.Provider>");
  return k;
}

export const SR = 44100;
