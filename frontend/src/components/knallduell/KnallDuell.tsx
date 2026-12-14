"use client";
/**
 * Knall-Duell: zu zweit auf dem Raster, Knaller legen, Kisten sprengen —
 * und alle paar Sekunden eine Frage der Lehrkraft. Wer zuerst richtig
 * antwortet, bekommt ein Power-up.
 *
 * Lehrkraft: Arena (Fragen wählen, Regeln, starten, alle Paare live) und
 * Fragen (Sammlung, Editor, Import/Export, Caputh übernehmen).
 * Lernende mit Sitzung: das eigene Duell (Spieler.tsx).
 * Lernende ohne Sitzung: Hinweis, wie man hineinkommt — gespielt wird nur zu zweit.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { SimKopf } from "@/components/SimKopf";
import { SitzungStart, type SitzungWahl } from "@/components/SitzungWahl";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { api } from "@/lib/api";
import type { Fragensatz } from "@/lib/knallduell/typen";
import { EINGEBAUT } from "@/lib/knallduell/fragen";
import { Arena, type BibEintrag } from "./Arena";
import { Fragen, SAETZE_SCHLUESSEL } from "./Fragen";
import { KnallduellSpieler } from "./Spieler";
import { useDuellRaum } from "./useDuellRaum";

type Reiter = "arena" | "fragen";
const MERK = "hp_knallduell_satz";

const REITER: { id: Reiter; name: string }[] = [
  { id: "arena", name: "🎮 Arena" },
  { id: "fragen", name: "❓ Fragen" },
];

const BESCHREIBUNG = "Zu zweit auf dem Spielfeld: Knaller legen, Kisten sprengen, die Gegner·in erwischen. "
  + "Alle 20 Sekunden erscheint eine Frage — wer zuerst richtig antwortet, bekommt ein Power-up.";

export default function KnallDuell({ action, wahl, lehrkraft = false }: {
  action?: ReactNode; wahl?: SitzungWahl; lehrkraft?: boolean; vorgabe?: Record<string, unknown>;
}) {
  const zugang = useSimZugang();
  if (!lehrkraft && zugang) {
    return (
      <div className="flex flex-col gap-3 p-4 sm:p-6 max-w-seite mx-auto w-full">
        <SimKopf titel="💥 Knall-Duell" action={action} />
        <KnallduellSpieler zugang={zugang} />
      </div>
    );
  }
  if (!lehrkraft) {
    return (
      <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
        <SimKopf titel="💥 Knall-Duell" action={action}>{BESCHREIBUNG}</SimKopf>
        <div className="card p-6 text-center flex flex-col gap-2 items-center">
          <div className="text-5xl" aria-hidden>⚔️</div>
          <p className="font-bold">Das Knall-Duell spielst du zu zweit in einer Sitzung deiner Lehrkraft.</p>
          <p className="text-sm text-muted">Sobald sie es startet, kommst du per QR-Code oder Code unter »/play« hinein.</p>
        </div>
      </div>
    );
  }
  return <Lehrkraft action={action} wahl={wahl} />;
}

function Lehrkraft({ action, wahl }: { action?: ReactNode; wahl?: SitzungWahl }) {
  const [reiter, setReiter] = useState<Reiter>("arena");
  const [einladen, setEinladen] = useState(false);
  const code = wahl?.sitzung?.code;
  const raum = useDuellRaum(code ? { code } : null);
  const { data: eigene = [] } = useQuery({ queryKey: SAETZE_SCHLUESSEL, queryFn: api.knallduell.liste });

  const bibliothek: BibEintrag[] = useMemo(() => [
    ...eigene.map(e => ({ key: `db-${e.id}`, titel: e.titel, satz: e.daten, quelle: e.mein ? "Meine Fragensätze" : "Von Kolleg·innen" })),
    ...EINGEBAUT.map(e => ({ key: e.id, titel: e.satz.titel, satz: e.satz, quelle: "Eingebaut" })),
  ], [eigene]);

  const { setzeFragen, verbunden, leiter, fragensatz } = raum;
  function inArena(s: Fragensatz) {
    setzeFragen(s);
    try { sessionStorage.setItem(MERK, JSON.stringify(s)); } catch { /* nur Komfort */ }
    setReiter("arena");
  }

  // Nach dem Verbinden (oder Neuladen) den zuletzt gewählten Satz wieder in den Raum
  useEffect(() => {
    if (!verbunden || !leiter || fragensatz) return;
    try {
      const alt = sessionStorage.getItem(MERK);
      if (alt) setzeFragen(JSON.parse(alt));
    } catch { /* nichts gemerkt */ }
  }, [verbunden, leiter, fragensatz, setzeFragen]);
  useEffect(() => { if (code) setEinladen(false); }, [code]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="💥 Knall-Duell" action={action}>{BESCHREIBUNG}</SimKopf>
      <div className="inline-flex rounded-xl border border-line p-1 bg-surface w-fit">
        {REITER.map(r => (
          <button key={r.id} onClick={() => setReiter(r.id)}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold ${reiter === r.id ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}>
            {r.name}
          </button>
        ))}
      </div>

      {reiter === "arena" && (
        code ? (
          <Arena raum={raum} bibliothek={bibliothek} onWahl={inArena} />
        ) : (
          <div className="card p-4 flex flex-col gap-3">
            {wahl && (einladen
              ? <SitzungStart wahl={wahl} titel="📱 Klasse duellieren lassen"
                  text="Für welche Klasse bzw. welchen Kurs? Danach kommen alle per QR-Code (»📱 Zum Mitmachen« oben) herein und werden in Paare eingeteilt." />
              : <>
                  <p>Die Duelle laufen in einer Sitzung: alle kommen per QR-Code herein, der Server teilt sie in Paare ein.</p>
                  <button className="btn-primary w-fit" onClick={() => setEinladen(true)}>📱 Sitzung für die Klasse öffnen</button>
                </>)}
          </div>
        )
      )}
      {reiter === "fragen" && <Fragen eigene={eigene} onArena={inArena} />}
    </div>
  );
}
