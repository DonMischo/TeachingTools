"use client";
/** Laufende Sperren aus Sicht der Lehrkraft, für Leiste und Dialog. */
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { stundeApi } from "@/lib/unterricht/api";

const SCHLUESSEL = ["unterricht-liste"];

export function useStunden() {
  const { auth } = useAuth();
  const qc = useQueryClient();
  const [fehler, setFehler] = useState<string | null>(null);
  const lehrkraft = auth?.user_type === "teacher";
  const { data = [] } = useQuery({
    queryKey: SCHLUESSEL,
    queryFn: stundeApi.liste,
    enabled: lehrkraft,
    // Ohne eigene Stunde seltener: sie kann auch an einem anderen Gerät beginnen.
    refetchInterval: q => (q.state.data?.some(s => s.mein) ? 3000 : 15_000),
    retry: false,
  });

  /** Aufruf ausführen, Liste neu holen; false, wenn er scheiterte. */
  async function tue(aufruf: () => Promise<unknown>): Promise<boolean> {
    try {
      await aufruf();
      setFehler(null);
      return true;
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Das hat nicht geklappt.");
      return false;
    } finally {
      qc.invalidateQueries({ queryKey: SCHLUESSEL });
    }
  }

  return { stunden: lehrkraft ? data : [], lehrkraft, tue, fehler };
}
