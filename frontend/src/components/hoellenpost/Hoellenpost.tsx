"use client";
/**
 * Höllenpost — MBI-Lernbereich »Kommunizieren und kooperieren« (Kl. 5/6), von hinten aufgezäumt:
 *   😈 Teufelslehre   Missverständnisse stiften und sehen, was Chats verlieren (Gespräch gegen Chat)
 *   😇 Schutzengel    Nachrichten retten und eigene Chat-Regeln fürs Plakat formulieren
 *   ⚖️ Himmelstor     Chat-Apps verhören: Wem nützt was, Daten- und Jugendschutz
 * Alle Namen und Apps sind erfunden. `vorgabe.reiter` (TaskCrawler-Station) legt ein Blatt fest und blendet die Reiter aus.
 */
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import { SimKopf } from "@/components/SimKopf";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { useModulSpeicher } from "@/hooks/useModulSpeicher";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { ereignisName } from "@/lib/lexi/rundgang";
import { HOELLENPOST_AUFGABEN, HOELLENPOST_ZAEHLER } from "@/lib/hoellenpost/sitzung";
import { LEER_STAND, type HoellenStand } from "@/lib/hoellenpost/typen";
import Hoelle from "./Hoelle";
import Himmel from "./Himmel";
import Tor from "./Tor";
import Live from "./Live";
import { HoeStil } from "./stil";

export const BLAETTER = [
  { id: "hoelle", icon: "😈", label: "Teufelslehre", lp: "Kl. 5/6 · Persönliche Gespräche und digitale Kommunikation vergleichen" },
  { id: "himmel", icon: "😇", label: "Schutzengel", lp: "Kl. 5/6 · Regeln für die Kommunikation selbst formulieren" },
  { id: "tor", icon: "⚖️", label: "Himmelstor", lp: "Kl. 5/6 · Kommunikations-Apps untersuchen: Interessen, Datenschutz, Jugendschutz" },
  { id: "live", icon: "🔥", label: "Teufel gegen Engel", lp: "Kl. 5/6 · Die Klasse formuliert gemeinsam eigene Regeln für die Kommunikation" },
] as const;
export type Blatt = (typeof BLAETTER)[number]["id"];

/** Ereignisse, die die Sim an Lexi (und die Sitzung) meldet; `bei` in lexi.json darf nur diese nennen. */
export const HOELLENPOST_EREIGNISSE: string[] = [
  ...HOELLENPOST_AUFGABEN.map(a => ereignisName("geloest", a.id)),
  ...HOELLENPOST_ZAEHLER.map(z => ereignisName("erkundet", z.id)),
];

type Props = { action?: ReactNode; vorgabe?: Vorgabe; start?: Blatt };

export default function Hoellenpost({ action, vorgabe, start }: Props) {
  const fest = wahl(vorgabe, "reiter", BLAETTER.map(b => b.id));
  const [gewaehlt, setBlatt] = useState<Blatt>(start ?? "hoelle");
  const blatt: Blatt = fest ?? gewaehlt;
  const info = BLAETTER.find(b => b.id === blatt)!;

  useLexiOrt(blatt);
  const lexi = useLexiEreignis();
  const { melden: fuerSitzung } = useStandMelden("hoellenpost", info.label);
  const melden = useMemo<Melden>(() => ({
    geloest: (id, ok, text) => { fuerSitzung.geloest(id, ok, text); if (ok) lexi(ereignisName("geloest", id)); },
    gespielt: fuerSitzung.gespielt,
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);

  const [stand, setSpeicher] = useModulSpeicher<HoellenStand>("hoellenpost", LEER_STAND);
  const setStand = useCallback((f: (s: HoellenStand) => HoellenStand) => setSpeicher(f), [setSpeicher]);
  const schaffe = useCallback((id: string) => setSpeicher(s => ((s.geloest ?? []).includes(id) ? s : { ...s, geloest: [...(s.geloest ?? []), id] })), [setSpeicher]);

  const wechseln = (b: Blatt) => {
    setBlatt(b);
    melden.erkundet(`Blatt »${BLAETTER.find(x => x.id === b)!.label}« geöffnet`, "blatt");
  };

  const props = { stand, setStand, schaffe };

  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <HoeStil />
        <div className="contents print:hidden">
          <SimKopf titel="😈 Höllenpost" action={action}>
            Du fängst als Lehrling in der Hölle an und stiftest Missverständnisse. Dann rettest du als Schutzengel die Nachrichten
            und prüfst am Himmelstor, wem Chat-Apps nützen. So merkst du, was ein Chat nicht transportiert. Alle Namen und Apps sind erfunden.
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
        </div>

        {blatt === "hoelle" && <Hoelle {...props} />}
        {blatt === "himmel" && <Himmel {...props} />}
        {blatt === "tor" && <Tor {...props} />}
        {blatt === "live" && <Live />}
      </div>
    </SimMelden.Provider>
  );
}
