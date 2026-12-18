"use client";
/**
 * Suchwerkstatt — MBI-Lernbereich »Informationen suchen, recherchieren und bewerten« (Kl. 5/6):
 *   ⚙️ So arbeitet eine Suchmaschine   Crawler, Index, Ranking (info-01)
 *   🔎 Gut suchen                      Stichwörter, Operatoren, Filter (info-03, info-04, info-06)
 *   🕵️ Treffer prüfen                  Autor, Datum, Zweck, zweite Quelle (info-05)
 *   ⚖️ Suchmaschinen vergleichen        allgemein, Kinder, Lexikon (info-02)
 *   🤖 Suche gegen KI                  vorbereitete KI-Antwort mit Fehlern, Wortvorhersage
 * Alles läuft offline im Browser auf einem erfundenen Netz (lib/suche/netz.ts).
 *
 * `vorgabe.reiter` (TaskCrawler-Station) legt ein Blatt fest und blendet die Reiter aus.
 */
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import { SimKopf } from "@/components/SimKopf";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { ereignisName } from "@/lib/lexi/rundgang";
import { SUCHE_AUFGABEN, SUCHE_ZAEHLER } from "@/lib/suche/sitzung";
import Maschine from "./Maschine";
import Suchen from "./Suchen";
import Pruefen from "./Pruefen";
import Vergleich from "./Vergleich";
import KiVergleich from "./KiVergleich";
import { LEER_STAND, StandKontext, type SucheStand } from "./bausteine";
import { SucheStil } from "./stil";

export const BLAETTER = [
  { id: "maschine", icon: "⚙️", label: "So arbeitet eine Suchmaschine", lp: "Kl. 5/6 · Funktionsweise von Suchumgebungen: Crawler, Index, Ranking" },
  { id: "suchen", icon: "🔎", label: "Gut suchen", lp: "Kl. 5/6 · Merkmale effektiver Suchanfragen, Suchmethoden und Suchoperatoren, Suchergebnisse filtern" },
  { id: "pruefen", icon: "🕵️", label: "Treffer prüfen", lp: "Kl. 5/6 · Suchergebnisse kritisch bewerten" },
  { id: "vergleich", icon: "⚖️", label: "Suchmaschinen vergleichen", lp: "Kl. 5/6 · Suchumgebungen vergleichen" },
  { id: "ki", icon: "🤖", label: "Suche gegen KI", lp: "Kl. 5/6 · Suchergebnisse kritisch bewerten: Suchmaschine oder KI?" },
] as const;
export type Blatt = (typeof BLAETTER)[number]["id"];

/** Ereignisse, die die Sim an Lexi (und die Sitzung) meldet; `bei` in lexi.json darf nur diese nennen. */
export const SUCHE_EREIGNISSE: string[] = [
  ...SUCHE_AUFGABEN.map(a => ereignisName("geloest", a.id)),
  ...SUCHE_ZAEHLER.map(z => ereignisName("erkundet", z.id)),
];

type Props = { action?: ReactNode; vorgabe?: Vorgabe; start?: Blatt };

export default function Suche({ action, vorgabe, start }: Props) {
  const fest = wahl(vorgabe, "reiter", BLAETTER.map(b => b.id));
  const [gewaehlt, setBlatt] = useState<Blatt>(start ?? "maschine");
  const blatt: Blatt = fest ?? gewaehlt;
  const info = BLAETTER.find(b => b.id === blatt)!;

  useLexiOrt(blatt);
  const lexi = useLexiEreignis();
  const { melden: fuerSitzung } = useStandMelden("suche", info.label);
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
    gespielt: fuerSitzung.gespielt,
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);

  const [stand, setStand] = useModulSpeicher<SucheStand>("suche", LEER_STAND);
  const schaffe = useCallback((id: string) => setStand(s => (s.erledigt.includes(id) ? s : { ...s, erledigt: [...s.erledigt, id] })), [setStand]);
  const kontext = useMemo(() => ({ erledigt: stand.erledigt ?? [], schaffe }), [stand.erledigt, schaffe]);

  const wechseln = (b: Blatt) => {
    setBlatt(b);
    melden.erkundet(`Blatt »${BLAETTER.find(x => x.id === b)!.label}« geöffnet`, "blatt");
  };

  return (
    <SimMelden.Provider value={melden}>
      <StandKontext.Provider value={kontext}>
        <div className="page">
          <SucheStil />
          <SimKopf titel="🔎 Suchwerkstatt" action={action}>
            Wie findet eine Suchmaschine Seiten, und wie fragst du richtig? Hier baust du den Index selbst, stellst das Ranking ein,
            prüfst Treffer und deckst auf, was eine KI-Antwort von einer Suche unterscheidet. Das Netz ist erfunden.
          </SimKopf>

          {!fest && (
            <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface" role="tablist" aria-label="Blätter">
              {BLAETTER.map(b => (
                <button key={b.id} role="tab" aria-selected={blatt === b.id} onClick={() => wechseln(b.id)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${blatt === b.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
                  {b.icon} {b.label}
                </button>
              ))}
            </div>
          )}
          {!fest && <p className="text-xs text-muted -mt-2">📚 Lehrplan MBI: {info.lp}</p>}

          {blatt === "maschine" && <Maschine />}
          {blatt === "suchen" && <Suchen />}
          {blatt === "pruefen" && <Pruefen />}
          {blatt === "vergleich" && <Vergleich />}
          {blatt === "ki" && <KiVergleich />}
        </div>
      </StandKontext.Provider>
    </SimMelden.Provider>
  );
}
