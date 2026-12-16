"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type CalendarMeta, type SchoolSettingsOut } from "@/lib/api";
import { SimKopf } from "@/components/SimKopf";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { useToast } from "@/contexts/ToastContext";
import { getSchoolYearStart } from "@/lib/schoolyear";

export default function KalenderEinstellungenPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { ready, isAdmin, has } = useAdminAccess();
  const allowed = isAdmin || has("calendar_settings");
  useEffect(() => {
    if (ready && !allowed) router.replace("/");
  }, [ready, allowed, router]);

  const { data: settings } = useQuery<SchoolSettingsOut>({ queryKey: ["calendar-settings"], queryFn: api.calendar.settings.get, enabled: allowed });
  const { data: meta } = useQuery<CalendarMeta>({ queryKey: ["calendar-meta"], queryFn: api.calendar.meta, staleTime: Infinity, enabled: allowed });
  const [bundesland, setBundesland] = useState<string | null>(null);

  // Mit dem Bundesland kommen gleich die Ferien des laufenden Schuljahrs, damit
  // der Kalender sie ohne zweiten Schritt zeigt.
  const saveMut = useMutation({
    mutationFn: async (b: string) => {
      await api.calendar.settings.set(b);
      return api.calendar.fetchHolidays(getSchoolYearStart());
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["calendar-settings"] });
      qc.invalidateQueries({ queryKey: ["calendar"] });
      toast(`Bundesland gespeichert · ${res.created} Ferientermine geladen`, "success");
    },
    onError: (e: Error) => toast(e.message || "Fehler beim Speichern", "error"),
  });

  if (!ready || !allowed) return null;

  const value = bundesland ?? settings?.bundesland ?? "TH";

  return (
    <div className="page">
      <SimKopf titel="📅 Kalender & Ferien" />
      <section className="card p-5 flex flex-col gap-4 max-w-xl">
        <label className="flex flex-col">
          <span className="label">Bundesland (für den Import der Ferientermine)</span>
          <select className="input" value={value} onChange={e => setBundesland(e.target.value)}>
            {Object.entries(meta?.bundeslaender ?? {}).map(([code, name]) => (
              <option key={code} value={code}>{name}</option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => saveMut.mutate(value)} disabled={saveMut.isPending} className="btn-primary self-start">
          {saveMut.isPending ? "Speichere & lade Ferien…" : "Speichern"}
        </button>
      </section>
    </div>
  );
}
