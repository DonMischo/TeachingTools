"use client";
import { useState } from "react";
import { useAvailability } from "@/hooks/useAvailability";
import { KartenRaster, WerkzeugKarte } from "@/components/WerkzeugKarte";
import { kartenFuer } from "@/module/register";
import { ToolSuche, passtZurSuche } from "@/components/ToolSuche";
import { RequireAccount } from "@/components/RequireAccount";
import { StandaloneDownload } from "@/components/StandaloneDownload";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { FachEditor, FachFilter, FachSchild } from "@/components/Faecher";
import { alleFaecher, faecherFuer, istVonHand, passtZumFach } from "@/lib/faecher";

const ALL_CARDS = kartenFuer("simulationen");

export default function SimulationenPage() {
  const { can, ready } = useAvailability();
  const { isAdmin } = useAdminAccess();
  const qc = useQueryClient();
  const [suche, setSuche] = useState("");
  const [faecherFilter, setFaecherFilter] = useState<string[]>([]);
  const [bearbeiten, setBearbeiten] = useState(false);
  const { data: vonHandDaten } = useQuery({ queryKey: ["tool-faecher"], queryFn: api.school.toolFaecher, staleTime: 60_000 });
  const vonHand = vonHandDaten?.faecher;
  const setzen = useMutation({
    mutationFn: ({ slug, faecher }: { slug: string; faecher: string[] | null }) => api.school.setToolFaecher(slug, faecher),
    onSuccess: d => qc.setQueryData(["tool-faecher"], d),
  });

  const ERLAUBT = (ready ? ALL_CARDS.filter(c => can(c.slug, "use")) : [])
    .map(c => ({ ...c, faecher: faecherFuer(c.slug, vonHand) }));
  const ALLE_FAECHER = alleFaecher(ERLAUBT.map(c => c.faecher));
  // Die Suche findet auch das Fach; der Filter wählt eines oder mehrere.
  const CARDS = ERLAUBT.filter(c =>
    passtZurSuche({ title: c.title, description: `${c.description} ${c.faecher.join(" ")}` }, suche)
    && passtZumFach(c.faecher, faecherFilter));
  const nurDieses = (f: string) => setFaecherFilter(alt => alt.length === 1 && alt[0] === f ? [] : [f]);

  return (
    <RequireAccount>
    <div className="flex flex-col gap-8 p-6 max-w-seite mx-auto w-full">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">🔬 Simulationen</h1>
          <p className="text-muted text-sm mt-1">
            Modelle zum Anfassen: ausprobieren, verstellen und zusehen, was passiert.
          </p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setBearbeiten(b => !b)}
            className={`shrink-0 text-xs font-bold px-3 py-1.5 rounded-lg border ${bearbeiten
              ? "bg-accent text-accent-fg border-transparent"
              : "border-line text-muted hover:text-fg"}`}>
            {bearbeiten ? "✓ Fertig" : "🏷️ Fächer bearbeiten"}
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <ToolSuche wert={suche} setzen={setSuche} treffer={CARDS.length} gesamt={ERLAUBT.length} />
        <FachFilter faecher={ALLE_FAECHER} gewaehlt={faecherFilter} setzen={setFaecherFilter} />
        {bearbeiten && (
          <p className="text-xs text-muted">
            Fächer gelten für die ganze Schule. Eigene Fächer einfach eintippen; ↺ stellt die Voreinstellung wieder her.
          </p>
        )}
      </div>

      <KartenRaster>
        {CARDS.map(card => (
          // Beim Bearbeiten keine Links — sonst öffnet jeder Klick ins Eingabefeld die Simulation.
          <WerkzeugKarte key={card.href} karte={card} link={!bearbeiten}>
            {bearbeiten ? (
              <FachEditor faecher={card.faecher} vonHand={istVonHand(card.slug, vonHand)} vorschlaege={ALLE_FAECHER}
                beschaeftigt={setzen.isPending}
                speichern={f => setzen.mutate({ slug: card.slug, faecher: f })}
                zuruecksetzen={() => setzen.mutate({ slug: card.slug, faecher: null })} />
            ) : card.faecher.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {card.faecher.map(f => (
                  <FachSchild key={f} name={f} aktiv={faecherFilter.includes(f)} onClick={() => nurDieses(f)} />
                ))}
              </div>
            )}
          </WerkzeugKarte>
        ))}
      </KartenRaster>

      <StandaloneDownload name="simulationen" />
    </div>
    </RequireAccount>
  );
}
