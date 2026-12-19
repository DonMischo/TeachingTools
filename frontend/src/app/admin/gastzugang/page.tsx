"use client";
/**
 * Zwei Zeiten, schulweit, weil die Länge einer Stunde hier keine Frage der
 * einzelnen Lehrkraft ist:
 *
 * - Gastzugang: wie lange ein QR/Join-Link-Gast drinbleibt. Wirkt auf neu
 *   ausgegebene Zugänge. Schon laufende Gäste tragen ihre alte Laufzeit im Token;
 *   wer die sofort loswerden will, startet den Gastzugang der Sitzung neu
 *   (Schalter »Gäste erlauben« › »neu starten«).
 * - Schüler-Anmeldung: wie lange ein Schüler angemeldet bleibt, der sich nicht
 *   abmeldet. Wirkt ab der nächsten Anmeldung.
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
  const [gastEntwurf, setGastEntwurf] = useState<string | null>(null);
  const [schuelerEntwurf, setSchuelerEntwurf] = useState<string | null>(null);

  const saveMut = useMutation({
    mutationFn: (m: { gast: number; schueler: number }) => api.school.setGuestSettings(m.gast, m.schueler),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["guest-settings"] });
      setGastEntwurf(null);
      setSchuelerEntwurf(null);
      toast("Zeiten gespeichert", "success");
    },
    onError: (e: Error) => toast(e.message || "Fehler beim Speichern", "error"),
  });

  if (!ready || !isAdmin) return null;

  const gastWert = gastEntwurf ?? String(data?.guest_minutes ?? "");
  const schuelerWert = schuelerEntwurf ?? String(data?.student_minutes ?? "");
  const gast = Number(gastWert);
  const schueler = Number(schuelerWert);
  const gastGueltig = !!data && Number.isInteger(gast) && gast >= data.min_minutes && gast <= data.max_minutes;
  const schuelerGueltig = !!data && Number.isInteger(schueler)
    && schueler >= data.student_min_minutes && schueler <= data.student_max_minutes;
  const geaendert = !!data && (gast !== data.guest_minutes || schueler !== data.student_minutes);

  return (
    <div className="page">
      <SimKopf titel="⏱️ Gastzugang und Anmeldung" />
      {data && (
        <section className="card p-5 flex flex-col gap-4 max-w-xl">
          <label className="flex flex-col">
            <span className="label">Gastzugang: Gültigkeit in Minuten ({data.min_minutes}–{data.max_minutes})</span>
            <input type="number" min={data.min_minutes} max={data.max_minutes} value={gastWert}
              onChange={e => setGastEntwurf(e.target.value)} className="input w-32" />
          </label>
          <p className="text-xs text-muted leading-relaxed">
            So lange bleibt drin, wer per QR-Code oder Link ohne Konto beitritt. Gilt für neue Beitritte —
            wer gerade drin ist, behält seine Zeit, bis die Lehrkraft den Gastzugang der Sitzung neu startet.
          </p>
          <label className="flex flex-col">
            <span className="label">
              Schüler-Anmeldung: Gültigkeit in Minuten ({data.student_min_minutes}–{data.student_max_minutes})
            </span>
            <input type="number" min={data.student_min_minutes} max={data.student_max_minutes} value={schuelerWert}
              onChange={e => setSchuelerEntwurf(e.target.value)} className="input w-32" />
          </label>
          <p className="text-xs text-muted leading-relaxed">
            So lange bleibt ein Schüler angemeldet, der sich nicht abmeldet; danach muss er sich neu anmelden.
            Wer den Browser ganz schließt oder den Rechner neu startet, ist ohnehin abgemeldet.
            Gilt ab der nächsten Anmeldung — wer gerade angemeldet ist, behält seine Zeit.
          </p>
          <button type="button" onClick={() => saveMut.mutate({ gast, schueler })} className="btn-primary self-start"
            disabled={!gastGueltig || !schuelerGueltig || saveMut.isPending || !geaendert}>
            {saveMut.isPending ? "Speichere…" : "Speichern"}
          </button>
        </section>
      )}
    </div>
  );
}
