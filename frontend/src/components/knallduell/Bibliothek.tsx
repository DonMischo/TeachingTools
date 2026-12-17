"use client";
/**
 * Knall-Duell, Lehrkraft: die Bibliothek der Fragensätze (eingebaute, eigene,
 * von Kolleg·innen). Erster Schritt des gemeinsamen Ablaufs: Satz wählen → Sitzung
 * anlegen (Satzseite) → Host-Seite mit der Arena.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { SimKopf } from "@/components/SimKopf";
import { ToolSessionList } from "@/components/ToolSessionList";
import { useToast } from "@/contexts/ToastContext";
import { api } from "@/lib/api";
import { Fragen, SAETZE_SCHLUESSEL } from "./Fragen";

export const satzPfad = (id: number) => `/aktivitaeten/knallduell/${id}`;
export const hostPfad = (code: string) => `/aktivitaeten/knallduell/host/${code}`;

export default function Bibliothek() {
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: eigene = [] } = useQuery({ queryKey: SAETZE_SCHLUESSEL, queryFn: api.knallduell.liste });
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="💥 Knall-Duell">
        Zu zweit auf dem Spielfeld: Knaller legen, Kisten sprengen, die Gegner·in erwischen. Alle 20 Sekunden eine Frage der Lehrkraft.
        Satz wählen, Sitzung anlegen, starten.
      </SimKopf>
      <Fragen eigene={eigene} startText="▶ Sitzung"
        onArena={async (satz, id) => {
          if (id != null) { router.push(satzPfad(id)); return; }
          // eingebaute Sätze haben keine Id: als eigene Kopie speichern (einmal, nicht bei jedem Klick), dann wie bei jedem Satz
          const vorhanden = eigene.find(e => e.mein && e.titel === satz.titel);
          if (vorhanden) { router.push(satzPfad(vorhanden.id)); return; }
          try {
            const neu = await api.knallduell.anlegen(satz, false);
            qc.invalidateQueries({ queryKey: SAETZE_SCHLUESSEL });
            router.push(satzPfad(neu.id));
          } catch (e) { toast(e instanceof Error ? e.message : "Der Satz ließ sich nicht übernehmen", "error"); }
        }} />
      <ToolSessionList slug="knallduell" hostPfad={hostPfad} titel="Laufende Sitzungen" />
    </div>
  );
}
