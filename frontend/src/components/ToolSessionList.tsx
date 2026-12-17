"use client";
/**
 * Sitzungen eines Werkzeugs aus der gemeinsamen Tabelle (Abakus, Tippen,
 * Markieren, Challenge …) — als `SitzungListe`.
 *
 * Ohne `wahl`: alle laufenden Sitzungen ansehen, eigene schließen; Admins sehen
 * auch fremde, dann steht die Lehrkraft dabei.
 * Mit `wahl` (Sitzung je Klasse): die eigenen Sitzungen wählen und für eine
 * weitere Klasse starten.
 *
 * Eigene Sitzungen lassen sich mit Kolleg·innen teilen (Vertretung); mit mir
 * geteilte stehen dabei, sind aber nicht »meine«: zurückgeben statt teilen.
 *
 * Schließen nimmt Gäste heraus, lässt den Code aber stehen — ein gedruckter QR
 * funktioniert nach dem Wiederöffnen weiter.
 *
 * Mit `hostPfad` (Aktivitäten mit Host-Seite nach dem Vorbild des TaskCrawlers)
 * führt »Neue Sitzung« gleich dorthin, und jede Zeile bekommt »Öffnen« statt »Wählen«.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { api, type PlaySessionRow } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { SitzungListe, SitzungAktion, type SitzungEintrag } from "@/components/sitzung/SitzungListe";
import type { SitzungWahl } from "@/components/SitzungWahl";
import { Schublade } from "@/components/sitzung/Schublade";
import { SitzungTeilen } from "@/components/sitzung/SitzungTeilen";

export function ToolSessionList({ slug, wahl, titel, text, hostPfad }: {
  slug: string;
  wahl?: SitzungWahl;
  titel?: ReactNode;
  text?: ReactNode;
  /** Host-Seite einer Sitzung, z. B. `c => `/aktivitaeten/karteikarten/host/${c}`` */
  hostPfad?: (code: string) => string;
}) {
  const router = useRouter();
  const { auth } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const key = ["tool-sessions-list", slug];

  const isTeacher = auth?.role === "teacher" || auth?.role === "admin";

  const { data: alle = [], isLoading } = useQuery<PlaySessionRow[]>({
    queryKey: key,
    queryFn: () => api.play.sessions("simulation", slug),
    // Mit `wahl` kommt die Liste aus useWerkzeugSitzung (derselbe Schlüssel).
    enabled: isTeacher && !wahl,
  });

  const toggleMut = useMutation({
    mutationFn: (s: PlaySessionRow) =>
      s.closed ? api.play.reopen("simulation", s.code) : api.play.close("simulation", s.code),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e: unknown) => toast((e as Error).message ?? "Fehler", "error"),
  });
  const [teilen, setTeilen] = useState<string | null>(null);
  const zurueck = useMutation({
    mutationFn: (s: PlaySessionRow) => api.play.entziehen("simulation", s.code, auth?.teacher?.id ?? 0),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e: unknown) => toast((e as Error).message ?? "Fehler", "error"),
  });

  if (!isTeacher && !wahl) return null;

  const sessions = wahl ? [...wahl.meine, ...wahl.geteilte] : alle;
  const gewaehlt = wahl?.sitzung?.code;

  return (
    <>
    {teilen && (
      <Schublade titel={`👥 Sitzung ${teilen} teilen`} onClose={() => setTeilen(null)}>
        <SitzungTeilen tool="simulation" code={teilen} />
      </Schublade>
    )}
    <SitzungListe
      titel={titel ?? (wahl ? "Deine Sitzungen" : "Laufende Sitzungen")}
      text={text}
      laedt={wahl ? wahl.laedt : isLoading}
      leer={wahl ? "Noch keine Sitzung — starte oben eine." : "Für dieses Werkzeug läuft gerade keine Sitzung."}
      neu={wahl && {
        ohneKlasse: true,
        onStart: async scope => {
          const s = await wahl.neu(scope);
          if (s && hostPfad) router.push(hostPfad(s.code));
        },
      }}
      eintraege={sessions.map((s): SitzungEintrag => ({
        code: s.code,
        status: s.closed ? { label: "geschlossen", ton: "aus" } : { label: "offen", ton: "live" },
        klasse: s.scope_label ?? (wahl ? "ohne Klasse" : null),
        info: [
          ...(s.ref_title && !wahl ? [s.ref_title] : []),
          ...(s.mine ? [] : [s.geteilt ? `👥 geteilt von ${s.owner ?? "Kolleg·in"}` : s.owner ?? "fremde Sitzung"]),
          ...(s.mine && s.freigaben ? [`👥 geteilt mit ${s.freigaben}`] : []),
          ...(s.created_at ? [new Date(s.created_at).toLocaleDateString("de-DE")] : []),
        ],
        gewaehlt: s.code === gewaehlt,
        aktionen: (
          <>
            {hostPfad
              ? <SitzungAktion art="haupt" href={hostPfad(s.code)}>Öffnen</SitzungAktion>
              : wahl
                ? s.code !== gewaehlt && <SitzungAktion art="haupt" onClick={() => wahl.waehle(s.code)}>Wählen</SitzungAktion>
                : <SitzungAktion art="haupt" href={s.join_url}>Ansehen</SitzungAktion>}
            {(s.mine || s.geteilt) && (
              <SitzungAktion
                disabled={toggleMut.isPending}
                onClick={() => toggleMut.mutate(s)}
                title={s.closed ? "Wieder öffnen — der Code bleibt derselbe" : "Schließen — der Code bleibt gültig"}
              >
                {s.closed ? "Wieder öffnen" : "Schließen"}
              </SitzungAktion>
            )}
            {s.mine && (
              <SitzungAktion onClick={() => setTeilen(s.code)} title="Mit einer Kollegin teilen, z. B. für eine Vertretung">
                👥 Teilen
              </SitzungAktion>
            )}
            {s.geteilt && (
              <SitzungAktion disabled={zurueck.isPending} onClick={() => zurueck.mutate(s)}
                title="Die Freigabe zurückgeben — die Sitzung verschwindet aus deiner Liste">
                Zurückgeben
              </SitzungAktion>
            )}
          </>
        ),
      }))}
    />
    </>
  );
}
