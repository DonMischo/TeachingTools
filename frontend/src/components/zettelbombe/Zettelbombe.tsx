"use client";
/**
 * Zettelbombe: Die Lehrkraft wickelt Fragen aus einem Ball aus, die Lernenden
 * haben die Antworten auf Zetteln, melden sich und lesen vor. Die Klasse
 * flaggt Falsches, die Lehrkraft bestätigt oder greift ein.
 *
 * Lehrkraft: Arena (die laufende Runde) und Vorlagen (Import, Export, Editor).
 * Lernende mit Sitzung: der eigene Zettel (Spieler.tsx).
 * Lernende ohne Sitzung: Hinweis, wie man hineinkommt.
 */
import { useEffect, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { SitzungStart, type SitzungWahl } from "@/components/SitzungWahl";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { aktivLesen, aktivMerken } from "@/lib/zettelbombe/satz";
import type { Satz } from "@/lib/zettelbombe/typen";
import { Arena } from "./Arena";
import { ZettelSpieler } from "./Spieler";
import { useZettelRaum } from "./useZettelRaum";
import { Vorlagen } from "./Vorlagen";

type Reiter = "arena" | "vorlagen";
const REITER: { id: Reiter; name: string }[] = [
  { id: "arena", name: "💣 Arena" },
  { id: "vorlagen", name: "📂 Vorlagen" },
];

const BESCHREIBUNG = "Alle Fragen sind zu einem Ball gewickelt, die Antworten liegen auf den Zetteln der Klasse. "
  + "Wer die passende Antwort hat, meldet sich und liest vor — die anderen flaggen Falsches.";

export default function Zettelbombe({ action, wahl, lehrkraft = false }: {
  action?: ReactNode; wahl?: SitzungWahl; lehrkraft?: boolean; vorgabe?: Record<string, unknown>;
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
  return <Lehrkraft action={action} wahl={wahl} />;
}

function Lehrkraft({ action, wahl }: { action?: ReactNode; wahl?: SitzungWahl }) {
  const [reiter, setReiter] = useState<Reiter>("arena");
  const [satz, setSatz] = useState<Satz | null>(null);
  const code = wahl?.sitzung?.code;
  const raum = useZettelRaum(code ? { code } : null);
  const { setzeSatz, verbunden, leiter, stand } = raum;
  const laeuft = !!stand && ["wickeln", "frage", "vorlesen"].includes(stand.phase);

  function inArena(s: Satz) {
    setSatz(s);
    setzeSatz(s);
    aktivMerken(s);
    setReiter("arena");
  }

  // Nach dem Verbinden (oder Neuladen) die zuletzt gewählte Vorlage wieder in den Raum
  useEffect(() => {
    if (!verbunden || !leiter || stand?.satz) return;
    const alt = aktivLesen();
    if (alt) { setSatz(alt); setzeSatz(alt); }
  }, [verbunden, leiter, stand?.satz, setzeSatz]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="💣 Zettelbombe" action={action}>{BESCHREIBUNG}</SimKopf>
      <div className="inline-flex rounded-xl border border-line p-1 bg-surface w-fit">
        {REITER.map(r => (
          <button key={r.id} onClick={() => setReiter(r.id)}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold ${reiter === r.id ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}>
            {r.name}
          </button>
        ))}
      </div>

      {reiter === "arena" && (
        code ? <Arena raum={raum} satz={satz} onVorlagen={() => setReiter("vorlagen")} />
          : wahl && (
            <SitzungStart wahl={wahl} titel="📱 Klasse zur Zettelbombe einladen"
              text="Für welche Klasse bzw. welchen Kurs? Danach kommen alle per QR-Code (»📱 Zum Mitmachen« oben) herein und bekommen je eine Antwort." />
          )
      )}
      {reiter === "vorlagen" && <Vorlagen onWahl={inArena} gesperrt={laeuft} />}
    </div>
  );
}
