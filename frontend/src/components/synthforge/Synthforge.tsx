"use client";
/**
 * SynthForge: Klänge aus dem Nichts. Instrumente, Spieleffekte und ganze Stücke werden aus Mathematik
 * berechnet (Oszillatoren, Rauschen, Filter, physikalische Modelle), ohne Samples. Der Kern liegt in
 * lib/synthforge/core (rein, ohne Browser-Aufrufe); gerechnet wird in einem Worker.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SimKopf } from "@/components/SimKopf";
import { Tipp } from "@/components/begleiterin/Tipp";
import { useLexiEreignis, useLexiOrt } from "@/components/begleiterin/useLexiOrt";
import { useStandMelden } from "@/hooks/useSimStand";
import { ereignisName } from "@/lib/lexi/rundgang";
import type { Stereo } from "@/lib/synthforge/core";
import { Player } from "@/lib/synthforge/audio";
import { beendeRechner } from "@/lib/synthforge/rpc";
import { Effekte } from "./Effekte";
import { Instrumente } from "./Instrumente";
import { Klang, type KlangKontext } from "./Klang";
import { Komponist } from "./Komponist";
import { Oszilloskop } from "./Oszilloskop";

export const REITER = [["instrumente", "🎹 Instrumente"], ["effekte", "💥 Effekte & Töne"], ["komponist", "🎼 Komponist"]] as const;
type Reiter = (typeof REITER)[number][0];

export default function Synthforge({ action, vorgabe }: { action?: ReactNode; vorgabe?: { reiter?: string } }) {
  const fest = REITER.find(([id]) => id === vorgabe?.reiter)?.[0];
  const [gewaehlt, setGewaehlt] = useState<Reiter>("instrumente");
  const reiter = fest ?? gewaehlt;
  const name = REITER.find(([id]) => id === reiter)![1];

  const { melden } = useStandMelden("synthforge", name.slice(2).trim());
  useLexiOrt(reiter);
  const lexi = useLexiEreignis();

  const player = useMemo(() => new Player(), []);
  const [welle, setWelle] = useState<Stereo | null>(null);
  const [fehlerText, setFehlerText] = useState<string | null>(null);
  const [hinweisText, setHinweisText] = useState<string | null>(null);
  const hinweisTimer = useRef(0);

  // Beim Verlassen: Ton aus, Worker beenden (StrictMode startet beides beim nächsten Aufruf neu).
  useEffect(() => () => { player.stopTransport(false); beendeRechner(); }, [player]);

  const kontext = useMemo<KlangKontext>(() => ({
    player,
    spiele: st => { setWelle(st); setFehlerText(null); player.shot(st); },
    zeige: st => setWelle(st),
    fehler: e => setFehlerText(e instanceof Error ? e.message : String(e)),
    hinweis: text => {
      setHinweisText(text);
      clearTimeout(hinweisTimer.current);
      hinweisTimer.current = window.setTimeout(() => setHinweisText(null), 2200);
    },
    erkundet: (text, zaehler) => { melden.erkundet(text, zaehler); lexi(ereignisName("erkundet", zaehler)); },
    geaendert: n => lexi(ereignisName("geaendert", n)),
  }), [player, melden, lexi]);

  const stopp = useCallback(() => { player.stopTransport(); }, [player]);

  return (
    <div className="page">
      <SimKopf titel="🎹 SynthForge" action={action}>
        Klänge aus dem Nichts: Jeder Ton wird berechnet, aus Schwingungen, Rauschen und Filtern. Ohne Aufnahmen und ohne Samples.
      </SimKopf>

      {!fest && (
        <div className="inline-flex self-start rounded-xl border border-line p-1 bg-surface">
          {REITER.map(([id, n]) => (
            <button key={id} type="button" onClick={() => setGewaehlt(id)} aria-pressed={reiter === id}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold ${reiter === id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
              {n}
            </button>
          ))}
        </div>
      )}

      <Klang.Provider value={kontext}>
        <Oszilloskop player={player} welle={welle} onStopp={stopp} />
        <Tipp text={fehlerText} titel="✋ Das hat nicht geklappt">
          <p className="text-sm font-bold text-bad" role="alert">✋ {fehlerText}</p>
        </Tipp>
        {hinweisText && <p className="text-sm font-bold text-ok" role="status">✔ {hinweisText}</p>}
        <div hidden={reiter !== "instrumente"}><Instrumente aktiv={reiter === "instrumente"} /></div>
        <div hidden={reiter !== "effekte"}><Effekte /></div>
        <div hidden={reiter !== "komponist"}><Komponist aktiv={reiter === "komponist"} /></div>
      </Klang.Provider>
    </div>
  );
}
