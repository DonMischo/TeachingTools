"use client";
/**
 * In welchem Raum spielt das Bestiarium die geteilte Welt (Sperren, Tauschbörse, Tauschen, Duelle)?
 * - Mit Konto (Lernende, Lehrkräfte): im gemeinsamen Raum »ALLE« (api/bestiarium_raum.py). Der Spielstand hängt am Konto, nicht an der
 *   Klassensitzung; so treffen sich auch Lernende verschiedener Klassen, und die Welt ist für alle dieselbe.
 * - Gäste (QR/Link) sind mit ihrem Token ebenfalls im Raum »ALLE« (der Server nimmt Gäste einer Bestiarium-Sitzung dort auf), damit
 *   sie mit Konten duellieren und tauschen können. Ihr Stand liegt nur in ihrem Browser.
 * Die Klassensitzung (`useSimZugang`) bleibt für die Übersicht der Lehrkraft; sie bestimmt weder Welt noch Mitspielende.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, type MausZugang } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const ALLE = "ALLE";

export function useRaumZugang(gast: MausZugang | undefined): MausZugang | undefined {
  const { auth, ready } = useAuth();
  const konto = !!auth;
  const { data } = useQuery({ queryKey: ["bestiarium-raum"], queryFn: api.bestiarium.raum, enabled: konto, staleTime: Infinity, retry: 2 });
  const code = data?.code;
  const token = gast?.token ?? null;
  return useMemo(() => (!ready ? undefined : konto ? (code ? { code, token: null } : undefined) : token ? { code: ALLE, token } : gast), [ready, konto, code, gast, token]);
}
