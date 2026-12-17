"use client";
/**
 * Zettelbombe: Die Lehrkraft wickelt Fragen aus einem Ball aus, die Lernenden
 * haben die Antworten auf Zetteln, melden sich und lesen vor. Die Klasse
 * flaggt Falsches, die Lehrkraft bestätigt oder greift ein.
 *
 * Lehrkraft: die Bibliothek der Vorlagen (Seite /aktivitaeten/zettelbombe, `Bibliothek.tsx`);
 * die Host-Seite einer Sitzung zeigt die Arena (die laufende Runde) mit der Vorlage der Sitzung.
 * Lernende mit Sitzung: der eigene Zettel (Spieler.tsx).
 * Lernende ohne Sitzung: Hinweis, wie man hineinkommt.
 */
import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { SimKopf } from "@/components/SimKopf";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { api, type ToolSessionOut } from "@/lib/api";
import { aktivLesen, aktivMerken } from "@/lib/zettelbombe/satz";
import type { Satz } from "@/lib/zettelbombe/typen";
import { Arena } from "./Arena";
import { ZettelSpieler } from "./Spieler";
import { useZettelRaum } from "./useZettelRaum";

const BESCHREIBUNG = "Alle Fragen sind zu einem Ball gewickelt, die Antworten liegen auf den Zetteln der Klasse. "
  + "Wer die passende Antwort hat, meldet sich und liest vor — die anderen flaggen Falsches.";

export default function Zettelbombe({ action, sitzung, lehrkraft = false }: {
  action?: ReactNode; sitzung?: ToolSessionOut; lehrkraft?: boolean; vorgabe?: Record<string, unknown>;
}) {
  const zugang = useSimZugang();
  if (!lehrkraft && zugang) {
    return (
      <div className="flex flex-col gap-3 p-4 sm:p-6 max-w-seite mx-auto w-full">
        <SimKopf titel="💣 Zettelbombe" action={action} />
        <ZettelSpieler zugang={zugang} />
      </div>
    );
  }
  if (!lehrkraft) {
    return (
      <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
        <SimKopf titel="💣 Zettelbombe" action={action}>{BESCHREIBUNG}</SimKopf>
        <div className="card p-6 text-center flex flex-col gap-2 items-center">
          <div className="text-5xl" aria-hidden>💣</div>
          <p className="font-bold">Die Zettelbombe spielst du in einer Sitzung deiner Lehrkraft.</p>
          <p className="text-sm text-muted">Sobald sie startet, kommst du per QR-Code oder Code unter »/play« hinein.</p>
        </div>
      </div>
    );
  }
  return <Lehrkraft action={action} sitzung={sitzung} />;
}

function Lehrkraft({ action, sitzung }: { action?: ReactNode; sitzung?: ToolSessionOut }) {
  const router = useRouter();
  const code = sitzung?.code;
  const raum = useZettelRaum(code ? { code } : null);
  const { setzeSatz, verbunden, leiter, stand } = raum;
  // Die Vorlage der Sitzung: das Gerät der Lehrkraft schickt sie in den Live-Raum
  const { data: vorlage, isError: vorlageFehlt } = useQuery({
    queryKey: ["zettelbombe-vorlage", code], queryFn: () => api.zettelbombe.satz(code!), enabled: !!code && sitzung?.ref_id != null,
  });
  const satz: Satz | null = vorlage ? { version: 1, titel: vorlage.titel, ...(vorlage.fach ? { fach: vorlage.fach } : {}), paare: vorlage.paare } : null;

  // Nach dem Verbinden (oder Neuladen) die Vorlage in den Raum; älteren Sitzungen ohne Vorlage bleibt die zuletzt gewählte
  useEffect(() => {
    if (!verbunden || !leiter || stand?.satz) return;
    if (satz) { setzeSatz(satz); aktivMerken(satz); return; }
    if (sitzung?.ref_id != null && !vorlageFehlt) return; // noch unterwegs
    const alt = aktivLesen();
    if (alt) setzeSatz(alt);
    // satz ändert sich nur mit der geladenen Vorlage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verbunden, leiter, stand?.satz, vorlage, vorlageFehlt, setzeSatz]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="💣 Zettelbombe" action={action}>{BESCHREIBUNG}</SimKopf>
      <Arena raum={raum} satz={satz} onVorlagen={() => router.push(sitzung?.ref_id != null ? `/aktivitaeten/zettelbombe/${sitzung.ref_id}` : "/aktivitaeten/zettelbombe")} />
    </div>
  );
}
