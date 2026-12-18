"use client";
/**
 * Zugang zum Live-Raum einer Sim, für alle, die mitmachen:
 * - Lernende, Gäste und Lehrkräfte, die über Code/QR beigetreten sind (`useSimMitspiel`),
 * - die Lehrkraft auf der Sim-Seite selbst: Ihre Sitzung wählt sie in der ToolSessionBar; die Leiste merkt
 *   sich den Code je Tab unter `hp_tool_sitzung_<slug>` und meldet jede Wahl mit dem Ereignis `SITZUNG_GEWAEHLT`.
 * Ohne Sitzung: `undefined` (die Sim zeigt dann, wie man eine startet).
 */
import { useSyncExternalStore } from "react";
import type { MausZugang } from "@/lib/api";
import { useSimMitspiel } from "@/contexts/SimSitzungContext";

export const SITZUNG_GEWAEHLT = "hp-tool-sitzung";

const abonnieren = (f: () => void) => {
  window.addEventListener(SITZUNG_GEWAEHLT, f);
  return () => window.removeEventListener(SITZUNG_GEWAEHLT, f);
};

/** Der Code der Sitzung, die die Lehrkraft in diesem Tab für `slug` gewählt hat (sonst null). */
export function useLeitungCode(slug: string): string | null {
  return useSyncExternalStore(abonnieren, () => {
    try {
      const c = sessionStorage.getItem(`hp_tool_sitzung_${slug}`);
      return c && /^[A-Z0-9]{4,10}$/.test(c) ? c : null;
    } catch { return null; }
  }, () => null);
}

export function useLiveZugang(slug: string): MausZugang | undefined {
  const mit = useSimMitspiel();
  const leitung = useLeitungCode(slug);
  if (mit) return mit;
  return leitung ? { code: leitung, token: null } : undefined;
}
