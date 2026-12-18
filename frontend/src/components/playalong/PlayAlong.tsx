"use client";
/**
 * Play-Along: Klassenmusizieren im gemeinsamen Takt.
 *
 * Lehrkraft: Bühne (Beamer + Ton), Stücke (Sammlung + Editor), Üben.
 * Lernende mit Sitzung: die eigene Stimme auf dem Gerät (Spieler.tsx).
 * Lernende ohne Sitzung: Üben mit den eingebauten Stücken.
 * Als Station in anderen Werkzeugen (TaskCrawler, Caputh, Fragmente):
 * `vorgabe.stueck` = Id eines eingebauten Stücks → nur Üben mit genau diesem.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { SimKopf } from "@/components/SimKopf";
import { SitzungStart, type SitzungWahl } from "@/components/SitzungWahl";
import { useSimZugang } from "@/contexts/SimSitzungContext";
import { api } from "@/lib/api";
import type { Stueck } from "@/lib/playalong/typen";
import { EINGEBAUT } from "@/lib/playalong/stuecke";
import { usePlayalongRaum } from "./usePlayalongRaum";
import { Buehne, type BibEintrag } from "./Buehne";
import { Stuecke, EIGENE_SCHLUESSEL } from "./Stuecke";
import { Ueben } from "./Ueben";
import { PlayAlongSpieler } from "./Spieler";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";

type Reiter = "buehne" | "stuecke" | "ueben";
const MERK = "hp_playalong_stueck";

const REITER: { id: Reiter; name: string }[] = [
  { id: "buehne", name: "🎬 Bühne" },
  { id: "stuecke", name: "🎼 Stücke" },
  { id: "ueben", name: "🎯 Üben" },
];
/** Die Reiter, für Lexis Rundgänge und die Tests. */
export const BLAETTER = REITER;

export default function PlayAlong({ action, wahl, lehrkraft = false, vorgabe }: {
  action?: ReactNode; wahl?: SitzungWahl; lehrkraft?: boolean; vorgabe?: Record<string, unknown>;
}) {
  const zugang = useSimZugang();
  const fest = EINGEBAUT.find(e => e.id === vorgabe?.stueck);
  if (fest) {
    return (
      <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
        <SimKopf titel="🥁 Play-Along" action={action}>Übe »{fest.stueck.titel}«: Stimme wählen, mittippen, langsamer wenn nötig.</SimKopf>
        <Ueben bibliothek={[{ key: fest.id, titel: fest.stueck.titel, stueck: fest.stueck, quelle: "Eingebaut" }]} />
      </div>
    );
  }
  if (!lehrkraft && zugang) {
    return (
      <div className="flex flex-col gap-3 p-4 sm:p-6 max-w-seite mx-auto w-full">
        <SimKopf titel="🥁 Play-Along" action={action} />
        <div className="h-[calc(100dvh-10rem)] min-h-[480px] rounded-2xl overflow-hidden border border-line">
          <PlayAlongSpieler zugang={zugang} />
        </div>
      </div>
    );
  }
  return <Lehrkraft action={action} wahl={wahl} lehrkraft={lehrkraft} />;
}

function Lehrkraft({ action, wahl, lehrkraft }: { action?: ReactNode; wahl?: SitzungWahl; lehrkraft: boolean }) {
  const [reiter, setReiter] = useState<Reiter>(lehrkraft ? "buehne" : "ueben");
  const [einladen, setEinladen] = useState(false);
  /** Stück, das Schüler·innen auf einer Karte zum Üben gewählt haben. */
  const [uebeKey, setUebeKey] = useState<string>();
  // Lexis Rundgänge (src/module/playalong/lexi.json): welcher Reiter gerade offen ist
  useLexiOrt(reiter);
  const code = wahl?.sitzung?.code;
  const raum = usePlayalongRaum(code ? { code } : null);
  const { data: eigene = [] } = useQuery({ queryKey: EIGENE_SCHLUESSEL, queryFn: api.playalong.liste, enabled: lehrkraft });

  const bibliothek: BibEintrag[] = useMemo(() => [
    ...eigene.map(e => ({ key: `db-${e.id}`, titel: e.titel, stueck: e.daten, quelle: e.mein ? "Meine Stücke" : "Von Kolleg·innen" })),
    ...EINGEBAUT.map(e => ({ key: e.id, titel: e.stueck.titel, stueck: e.stueck, quelle: "Eingebaut" })),
  ], [eigene]);

  function aufBuehne(s: Stueck) {
    raum.setzeStueck(s);
    try { sessionStorage.setItem(MERK, JSON.stringify(s)); } catch { /* nur Komfort */ }
    setReiter("buehne");
  }

  // Nach dem Verbinden (oder Neuladen) das zuletzt gewählte Stück wieder in den Raum
  const { live, verbunden, leiter, stueck, setzeStueck } = raum;
  useEffect(() => {
    if (!lehrkraft || !verbunden || !leiter || stueck) return;
    try {
      const alt = sessionStorage.getItem(MERK);
      if (alt) setzeStueck(JSON.parse(alt));
    } catch { /* nichts gemerkt */ }
  }, [lehrkraft, live, verbunden, leiter, stueck, setzeStueck]);
  useEffect(() => { if (code) setEinladen(false); }, [code]);

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 max-w-seite mx-auto w-full">
      <SimKopf titel="🥁 Play-Along" action={action}>
        Gemeinsam musizieren im selben Takt: der Beamer zeigt alle Stimmen und macht den Ton, jedes Gerät zeigt die eigene Stimme groß.
        Bodypercussion, Boomwhacker, Becher, Rhythmusinstrumente und Akkorde.
      </SimKopf>
      <div className="inline-flex rounded-xl border border-line p-1 bg-surface w-fit">
        {REITER.filter(r => lehrkraft || r.id !== "buehne").map(r => (
          <button key={r.id} onClick={() => setReiter(r.id)}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold ${reiter === r.id ? "bg-accent text-accent-fg" : "hover:bg-surface-hover"}`}>
            {r.name}
          </button>
        ))}
      </div>

      {reiter === "buehne" && lehrkraft && (
        <>
          {einladen && wahl && !code && (
            <div className="card p-4">
              <SitzungStart wahl={wahl} titel="📱 Klasse mitspielen lassen"
                text="Für welche Klasse bzw. welchen Kurs? Danach kommen alle per QR-Code (»📱 Zum Mitmachen« oben) herein und sehen ihre Stimme auf dem eigenen Gerät." />
            </div>
          )}
          <Buehne raum={raum} bibliothek={bibliothek} onWahl={aufBuehne}
            einladen={wahl && !code
              ? <button className="chip" onClick={() => setEinladen(e => !e)}>📱 Klasse mitspielen lassen</button>
              : undefined} />
        </>
      )}
      {reiter === "stuecke" && <Stuecke eigene={eigene} lehrkraft={lehrkraft} onBuehne={s => { if (lehrkraft) return aufBuehne(s); setUebeKey(bibliothek.find(b => b.stueck === s)?.key); setReiter("ueben"); }} />}
      {reiter === "ueben" && <Ueben start={uebeKey} bibliothek={raum.stueck ? [{ key: "aktuell", titel: `${raum.stueck.titel} (auf der Bühne)`, stueck: raum.stueck, quelle: "Bühne" }, ...bibliothek] : bibliothek} />}
    </div>
  );
}
