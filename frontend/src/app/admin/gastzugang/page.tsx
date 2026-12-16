"use client";
/**
 * Wie lange ein QR/Join-Link-Gast drinbleibt — schulweit, weil die Länge einer
 * Stunde hier keine Frage der einzelnen Lehrkraft ist.
 *
 * Wirkt auf neu ausgegebene Zugänge. Schon laufende Gäste tragen ihre alte
 * Laufzeit im Token; wer die sofort loswerden will, startet den Gastzugang der
 * Sitzung neu (Schalter »Gäste erlauben« › »neu starten«).
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type GuestSettingsOut } from "@/lib/api";
import { SimKopf } from "@/components/SimKopf";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { useToast } from "@/contexts/ToastContext";

export default function GastzugangPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { ready, isAdmin } = useAdminAccess();
  useEffect(() => {
    if (ready && !isAdmin) router.replace("/");
  }, [ready, isAdmin, router]);

  const { data } = useQuery<GuestSettingsOut>({
    queryKey: ["guest-settings"], queryFn: api.school.guestSettings, enabled: isAdmin,
  });
  const [entwurf, setEntwurf] = useState<string | null>(null);

  const saveMut = useMutation({
    mutationFn: (m: number) => api.school.setGuestSettings(m),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["guest-settings"] });
      setEntwurf(null);
      toast(`Gastzugang gilt jetzt ${res.guest_minutes} Minuten`, "success");
    },
    onError: (e: Error) => toast(e.message || "Fehler beim Speichern", "error"),
  });

  if (!ready || !isAdmin) return null;

  const wert = entwurf ?? String(data?.guest_minutes ?? "");
  const zahl = Number(wert);
  const gueltig = !!data && Number.isInteger(zahl) && zahl >= data.min_minutes && zahl <= data.max_minutes;

  return (
    <div className="page">
      <SimKopf titel="⏱️ Gastzugang" />
      {data && (
        <section className="card p-5 flex flex-col gap-4 max-w-xl">
          <label className="flex flex-col">
            <span className="label">Gültigkeit in Minuten ({data.min_minutes}–{data.max_minutes})</span>
            <input type="number" min={data.min_minutes} max={data.max_minutes} value={wert}
              onChange={e => setEntwurf(e.target.value)} className="input w-32" />
          </label>
          <p className="text-xs text-muted leading-relaxed">
            So lange bleibt drin, wer per QR-Code oder Link ohne Konto beitritt. Gilt für neue Beitritte —
            wer gerade drin ist, behält seine Zeit, bis die Lehrkraft den Gastzugang der Sitzung neu startet.
          </p>
          <button type="button" onClick={() => saveMut.mutate(zahl)} className="btn-primary self-start"
            disabled={!gueltig || saveMut.isPending || zahl === data.guest_minutes}>
            {saveMut.isPending ? "Speichere…" : "Speichern"}
          </button>
        </section>
      )}
    </div>
  );
}
