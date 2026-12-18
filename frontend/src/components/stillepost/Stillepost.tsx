"use client";
/**
 * Stille Post 3000: ein Telefonspiel über begrenzte Kanäle.
 *   📡 Spiel         Live mit der Klasse (Sitzung, Code); Kette von Person zu Person, am Ende aufgedeckt
 *   🧪 Kanal-Labor   offline: Was macht jeder Kanal mit einem Satz?
 * Der Raum lebt im Server-Speicher (api/routers/stillepost.py); die Sim speichert nichts.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { SimMelden, useStandMelden, type Melden } from "@/hooks/useSimStand";
import { useLiveZugang } from "@/hooks/useLiveZugang";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { ereignisName } from "@/lib/lexi/rundgang";
import { useStillepostLive } from "@/lib/stillepost/live";
import Labor from "./Labor";
import { Lobby } from "./Lobby";
import { Runde } from "./Runde";
import { Aufloesung } from "./Aufloesung";
import { SpStil, Wellen } from "./stil";

export const BLAETTER = [
  { id: "spiel", icon: "📡", label: "Spiel" },
  { id: "labor", icon: "🧪", label: "Kanal-Labor" },
] as const;
export type Blatt = (typeof BLAETTER)[number]["id"];

/** Ereignisse, die die Sim an Lexi (und die Sitzung) meldet; `bei` in lexi.json darf nur diese nennen. */
export const STILLEPOST_EREIGNISSE: string[] = ["spiel", "labor", "blatt"].map(z => ereignisName("erkundet", z));

function Hinweis({ children }: { children: ReactNode }) {
  return <section className="card p-5 flex flex-col gap-2 max-w-2xl">{children}</section>;
}

function Spiel({ live, zugang }: { live: ReturnType<typeof useStillepostLive>; zugang: boolean }) {
  const { zustand: z, verbunden, abgelehnt, meldung } = live;

  if (!zugang) {
    return (
      <section className="card sp3-buehne p-6 flex flex-col gap-2 max-w-2xl">
        <Wellen />
        <h2 className="relative text-xl font-black">Hier brauchst du eine Sitzung</h2>
        <p className="relative text-sm">
          Stille Post spielt ihr alle zusammen. Die Lehrkraft startet oben rechts eine Sitzung (»📱 Zum Mitmachen«).
          Dann treten alle mit dem Code bei, und es kann losgehen.
        </p>
        <p className="relative text-sm text-muted">
          Du willst schon mal üben? Im »🧪 Kanal-Labor« probierst du die Kanäle allein aus.
        </p>
      </section>
    );
  }
  if (abgelehnt) return <Hinweis><h2 className="text-lg font-black">Das hat nicht geklappt</h2><p className="text-sm font-bold text-bad" role="alert">{abgelehnt}</p></Hinweis>;
  if (!z) return <Hinweis><p className="text-sm text-muted">{verbunden ? "Einen Moment, der Raum wird geöffnet …" : "Verbinde mit dem Raum …"}</p></Hinweis>;

  return (
    <div className="flex flex-col gap-3">
      {!verbunden && <p className="text-sm font-bold text-warn" role="status">Die Verbindung ist weg. Ich versuche es noch einmal …</p>}
      {meldung && <p className="text-sm font-bold text-warn" role="status">{meldung}</p>}
      {z.phase === "lobby" && <Lobby z={z} live={live} />}
      {z.phase === "runde" && <Runde z={z} live={live} />}
      {z.phase === "aufloesung" && <Aufloesung z={z} live={live} />}
    </div>
  );
}

type Props = { action?: ReactNode; start?: Blatt };

export default function Stillepost({ action, start }: Props) {
  const [blatt, setBlatt] = useState<Blatt>(start ?? "spiel");
  useLexiOrt(blatt);
  const lexi = useLexiEreignis();
  const { melden: fuerSitzung } = useStandMelden("stillepost", blatt === "spiel" ? "Spiel" : "Kanal-Labor");
  const melden = useMemo<Melden>(() => ({
    geloest: fuerSitzung.geloest,
    gespielt: fuerSitzung.gespielt,
    erkundet: (text, zaehler) => { fuerSitzung.erkundet(text, zaehler); if (zaehler) lexi(ereignisName("erkundet", zaehler)); },
  }), [fuerSitzung, lexi]);

  const zugang = useLiveZugang("stillepost");
  const live = useStillepostLive(zugang);

  // Eine Partie zählt einmal, wenn sie aufgedeckt wird (Lehrkräfte melden keinen Stand).
  const z = live.zustand;
  const gezaehlt = useRef(false);
  useEffect(() => {
    if (z?.phase === "aufloesung") {
      if (!gezaehlt.current && z.rolle === "spieler") {
        gezaehlt.current = true;
        melden.erkundet(`Stille Post zu Ende: ${z.runden} ${z.runden === 1 ? "Runde" : "Runden"}`, "spiel");
      }
    } else gezaehlt.current = false;
  }, [z?.phase, z?.rolle, z?.runden, melden]);

  const wechseln = (b: Blatt) => {
    setBlatt(b);
    melden.erkundet(`Blatt »${BLAETTER.find(x => x.id === b)!.label}« geöffnet`, "blatt");
  };

  return (
    <SimMelden.Provider value={melden}>
      <div className="page">
        <SpStil />
        <SimKopf titel="📡 Stille Post 3000" action={action}>
          Eine Nachricht wandert von Person zu Person, aber nur durch enge Kanäle: kurz geblitzt, als Telegramm, als Emojis,
          als Zeichnung oder im Rauschen. Am Ende seht ihr, was unterwegs verloren ging.
        </SimKopf>

        <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface" role="tablist" aria-label="Blätter">
          {BLAETTER.map(b => (
            <button key={b.id} role="tab" aria-selected={blatt === b.id} onClick={() => wechseln(b.id)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${blatt === b.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
              {b.icon} {b.label}
            </button>
          ))}
        </div>

        {blatt === "spiel" && <Spiel live={live} zugang={!!zugang} />}
        {blatt === "labor" && <Labor />}
      </div>
    </SimMelden.Provider>
  );
}
