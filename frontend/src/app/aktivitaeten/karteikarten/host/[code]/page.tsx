"use client";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { RequireAccount } from "@/components/RequireAccount";
import { SitzungKopf, KOPF_KNOPF } from "@/components/sitzung/SitzungKopf";
import { Lernen } from "@/components/karteikarten/Karteikarten";

/** Host-Seite einer Karteikarten-Sitzung: Code, QR, Gastzugang und die Ansicht der Lernenden. */
function Host() {
  const { code } = useParams<{ code: string }>();
  const qc = useQueryClient();
  const { data: sitzung } = useQuery({ queryKey: ["tool-session", code], queryFn: () => api.toolSessions.get(code) });
  const refId = sitzung?.ref_id ?? null;
  const { data: satz } = useQuery({
    queryKey: ["karteikarten-satz", refId], queryFn: () => api.karteikarten.lies(refId!), enabled: refId != null,
  });
  const zu = sitzung?.status === "closed";
  const umschalten = useMutation({
    mutationFn: () => (zu ? api.play.reopen("simulation", code) : api.play.close("simulation", code)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tool-session", code] }),
  });

  return (
    <div className="max-w-seite mx-auto p-4 space-y-4">
      <SitzungKopf titel={`🗂️ ${satz?.titel ?? "Karteikarten"}`} code={code} pfad={`/play/simulation/${code}`} gast="simulation"
        zurueck={{ href: `/aktivitaeten/karteikarten/${refId ?? ""}`, label: "Zum Satz" }}
        info={[zu ? "geschlossen" : "offen", ...(sitzung?.scope_label ? [sitzung.scope_label] : []), ...(satz ? [`${satz.karten} Karten`] : [])]}>
        <button className={KOPF_KNOPF} disabled={umschalten.isPending} onClick={() => umschalten.mutate()}
          title={zu ? "Wieder öffnen: der Code bleibt derselbe" : "Schließen: der Code bleibt gültig, es kommt aber niemand mehr hinein"}>
          {zu ? "Wieder öffnen" : "Sitzung schließen"}
        </button>
      </SitzungKopf>
      {satz && (
        <section className="space-y-2">
          <h2 className="font-semibold text-sm">So sehen es die Lernenden</h2>
          <Lernen satz={{ titel: satz.titel, fach: satz.fach, karten: satz.inhalt.karten }} />
        </section>
      )}
    </div>
  );
}

export default function HostPage() {
  return (
    <RequireAccount icon="🗂️" title="Karteikarten-Builder">
      <Host />
    </RequireAccount>
  );
}
