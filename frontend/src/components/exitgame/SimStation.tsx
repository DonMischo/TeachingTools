"use client";
/**
 * Werkzeug an einer TaskCrawler-Station: Die Aufgabe nennt eine Simulation und
 * eine Vorgabe (`task.sim = { tool, config }`), hier wird sie im Vollbild
 * geöffnet. Die Simulation ist nur Hilfsmittel — die Antwort tippt man danach
 * in die Aufgabe, geprüft wird sie wie jede andere auf dem Server.
 *
 * Jede Simulation lädt erst, wenn man sie öffnet (lazy), damit der TaskCrawler
 * nicht alle Werkzeuge mitschleppt. Was eine Simulation mit `vorgabe` macht
 * (z. B. genau eine Gleichung, nur ein Reiter), entscheidet sie selbst; wer
 * `vorgabe` noch nicht kennt, öffnet sich frei.
 */
import { Suspense, createContext, lazy, useCallback, useContext, useEffect, useState, type ComponentType, type LazyExoticComponent } from "react";
import { createPortal } from "react-dom";
import type { ExitGameSim } from "@/lib/api";
import { MathText } from "@/components/MathText";
import { MODULE } from "@/module/register";
import { STATIONS_KOMPONENTEN } from "@/module/komponenten";
import { useParams } from "next/navigation";
import { useSimAus } from "@/hooks/useSimAus";

export type Vorgabe = Record<string, unknown>;

/**
 * Code und Gast-Token der TaskCrawler-Sitzung. Werkzeuge mit Live-Raum (Geschichte
 * der Medien: Nachrichten, Höhlenwand) treffen dort alle aus demselben Lauf.
 */
export const SimZugang = createContext<{ code: string; token?: string | null } | null>(null);

function MedienMitRaum({ Medien, ...p }: { Medien: ComponentType<{ vorgabe?: Vorgabe; live?: { code: string; token?: string | null } }>; vorgabe?: Vorgabe }) {
  const zugang = useContext(SimZugang);
  return <Medien {...p} live={zugang ?? undefined} />;
}
type SimKomponente = ComponentType<{ vorgabe?: Vorgabe }>;

const laden = (f: () => Promise<{ default: unknown }>): LazyExoticComponent<SimKomponente> =>
  lazy(f as () => Promise<{ default: SimKomponente }>);

/** Module, die an der Station eigene Vorgaben an ihre Komponente brauchen. */
const SONDERFAELLE: Record<string, LazyExoticComponent<SimKomponente>> = {
  atommodelle: laden(() => import("@/components/pse/Periodensystem").then(m => ({ default: (p: { vorgabe?: Vorgabe }) => <m.default nur="modelle" {...p} /> }))),
  medien: laden(() => import("@/components/medien/Medien").then(m => ({ default: (p: { vorgabe?: Vorgabe }) => <MedienMitRaum Medien={m.default} {...p} /> }))),
  // Stand nur im Browser, unter eigenem Schlüssel — die Station hängt an keiner Sitzung.
  kikompass: laden(() => import("@/components/kikompass/KiKompass").then(m => ({ default: (p: { vorgabe?: Vorgabe }) => <m.default konto={false} speicherSchluessel="taskcrawler" {...p} /> }))),
};

/**
 * Alle Werkzeuge, die eine Station öffnen kann: jedes Modul mit »station« im
 * Manifest, dazu der Binär-Rechner (ohne Sitzung, deshalb kein Modul).
 */
export const SIM_STATIONEN: Record<string, { name: string; icon: string; Komponente: LazyExoticComponent<SimKomponente> }> = {
  binaerrechner: { name: "Binär-Rechner", icon: "◈", Komponente: laden(() => import("@/components/bausteine/Binaerrechner")) },
  ...Object.fromEntries(MODULE.filter(m => m.station).map(m => [m.slug, {
    name: m.station!.name ?? m.titel,
    icon: m.icon,
    Komponente: SONDERFAELLE[m.slug] ?? STATIONS_KOMPONENTEN[m.slug],
  }])),
};

/** Ausgeschaltete Sims bietet keine Station an. Der Code der laufenden Sitzung zählt für Gäste. */
export function useStationAus() {
  const zugang = useContext(SimZugang);
  const params = useParams<{ code?: string }>();
  return useSimAus(zugang?.code ?? params?.code);
}

/**
 * Die Simulation im Vollbild über allem, mit einer Kopfzeile: Frage (oder Name)
 * und ein Knopf zurück. Escape schließt ebenfalls. Wer einen eigenen Auslöser
 * braucht (Lückentext: Symbol an der Lücke), nimmt das hier statt `SimKnopf`.
 */
export function SimVollbild({ sim, frage, zurueck = "✓ Zur Antwort", onClose }: { sim: ExitGameSim; frage?: string; zurueck?: string; onClose: () => void }) {
  const eintrag = SIM_STATIONEN[sim.tool];
  const { aus, laedt } = useStationAus();

  useEffect(() => {
    const zu = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", zu);
    return () => window.removeEventListener("keydown", zu);
  }, [onClose]);

  if (!eintrag || laedt || aus(sim.tool)) return null;
  const { Komponente } = eintrag;
  return createPortal(
    <div className="fixed inset-0 z-100 bg-page flex flex-col" role="dialog" aria-label={eintrag.name} data-sim-station={sim.tool}>
      <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2">
        <span className="text-xl">{eintrag.icon}</span>
        <div className="flex-1 min-w-0 text-sm">
          {frage ? <MathText text={frage} className="font-medium" /> : <b>{eintrag.name}</b>}
        </div>
        <button onClick={onClose} className="btn-primary text-sm py-1.5 px-4 shrink-0 whitespace-nowrap">{zurueck}</button>
      </div>
      <div className="flex-1 overflow-y-auto app-scroll">
        <Suspense fallback={<p className="p-6 text-sm text-muted">Lade {eintrag.name} …</p>}>
          <Komponente vorgabe={sim.config} />
        </Suspense>
      </div>
    </div>,
    document.body,
  );
}

/** `zurueck`: Beschriftung des Schließen-Knopfs (an Erklärungen gibt es keine Antwort). */
export function SimKnopf({ sim, frage, zurueck = "✓ Zur Antwort" }: { sim: ExitGameSim; frage?: string; zurueck?: string }) {
  const [offen, setOffen] = useState(false);
  const schliessen = useCallback(() => setOffen(false), []);
  const eintrag = SIM_STATIONEN[sim.tool];
  const { aus, laedt } = useStationAus();

  if (!eintrag) {
    return <p className="text-xs text-red-400">Das Werkzeug »{sim.tool}« gibt es nicht.</p>;
  }
  if (laedt || aus(sim.tool)) return null;
  return (
    <>
      <button onClick={() => setOffen(true)}
        className="self-start text-sm px-3 py-1.5 rounded-lg border-2 border-accent font-bold hover:bg-surface-hover">
        {eintrag.icon} {eintrag.name} öffnen
      </button>
      {offen && <SimVollbild sim={sim} frage={frage} zurueck={zurueck} onClose={schliessen} />}
    </>
  );
}
