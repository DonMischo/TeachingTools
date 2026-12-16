"use client";
/**
 * Ist eine Simulation ausgeschaltet? (Gitter »Verfügbarkeit«, Recht »use«.)
 *
 * Angemeldete: aus ihrer Freigabe, und nur ein ausdrückliches Nein zählt —
 * Namen ohne Eintrag (Binär-Rechner) bleiben. Ohne Konto: die öffentliche
 * Liste; mit Code gelten die Regeln der Klasse bzw. Gruppe der Sitzung.
 *
 * Nur für die Wirte (Seiten, Stationen, Erfolge), nicht für die Sims selbst:
 * die Offline-Datei hat weder Konto noch Server.
 */
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useAvailability } from "@/hooks/useAvailability";
import { api } from "@/lib/api";

export function useSimAus(code?: string) {
  const { auth, ready } = useAuth();
  const { map, fehler } = useAvailability();
  const gast = useQuery({
    queryKey: ["availability-gast", code ?? ""],
    queryFn: () => api.availability.gast(code),
    enabled: ready && !auth,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  /** Noch keine Antwort: nichts zeigen, damit nichts aufblitzt und wieder verschwindet. */
  const laedt = !ready || (auth ? !map && !fehler : gast.isPending);
  const aus = (slug: string) => (auth ? map?.[slug]?.use === false : !!gast.data?.includes(slug));
  return { aus, laedt };
}
