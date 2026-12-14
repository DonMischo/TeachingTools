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

/** Alle Werkzeuge, die eine Station öffnen kann (ohne GTA und Rock your Life). */
export const SIM_STATIONEN: Record<string, { name: string; icon: string; Komponente: LazyExoticComponent<SimKomponente> }> = {
  gleichungswaage: { name: "Gleichungswaage", icon: "⚖️", Komponente: laden(() => import("@/components/waage/Gleichungswaage")) },
  abacus: { name: "Abakus", icon: "🧮", Komponente: laden(() => import("@/components/simulationen/Abakus")) },
  bildformate: { name: "Digitale Bilder", icon: "🖼️", Komponente: laden(() => import("@/components/bilder/DigitaleBilder")) },
  vierecke: { name: "Vierecke", icon: "📐", Komponente: laden(() => import("@/components/simulationen/Vierecke")) },
  geometrie: { name: "Geometrie", icon: "📏", Komponente: laden(() => import("@/components/grundbegriffe/Geometrie")) },
  dreiecke: { name: "Dreiecke", icon: "△", Komponente: laden(() => import("@/components/dreiecke/Dreiecke")) },
  kreis: { name: "Kreis", icon: "⭕", Komponente: laden(() => import("@/components/kreis/Kreis")) },
  koerper: { name: "Körper", icon: "🧊", Komponente: laden(() => import("@/components/koerper/Koerper")) },
  binaerrechner: { name: "Binär-Rechner", icon: "◈", Komponente: laden(() => import("@/components/simulationen/Binaerrechner")) },
  funktionen: { name: "Funktionen", icon: "📈", Komponente: laden(() => import("@/components/simulationen/Funktionen")) },
  rechenregeln: { name: "Rechenregeln", icon: "🍎", Komponente: laden(() => import("@/components/simulationen/Rechenregeln")) },
  tippen: { name: "10-Finger-Trainer", icon: "⌨️", Komponente: laden(() => import("@/components/tippen/Tippen")) },
  maus: { name: "Maus-Führerschein", icon: "🐭", Komponente: laden(() => import("@/components/maus/MausFuehrerschein")) },
  ki: { name: "KI-Werkstatt", icon: "🤖", Komponente: laden(() => import("@/components/ki/KiWerkstatt")) },
  sonnensystem: { name: "Sonnensystem", icon: "🪐", Komponente: laden(() => import("@/components/sonnensystem/Sonnensystem")) },
  kueste: { name: "Küstendynamik", icon: "🌊", Komponente: laden(() => import("@/components/kueste/Kueste")) },
  erdaufbau: { name: "Aufbau der Erde", icon: "🌍", Komponente: laden(() => import("@/components/erde/ErdAufbau")) },
  wilson: { name: "Wilson-Zyklus", icon: "🌋", Komponente: laden(() => import("@/components/wilson/WilsonZyklus")) },
  regeln: { name: "Regel-Labor", icon: "🧬", Komponente: laden(() => import("@/components/regeln/RegelLabor")) },
  wfc: { name: "Wellenfunktionskollaps", icon: "🧩", Komponente: laden(() => import("@/components/wfc/Wellenkollaps")) },
  hacking: { name: "Cyberspace – Hacking-Spiele", icon: "🕶️", Komponente: laden(() => import("@/components/hacking/Hacking")) },
  dla: { name: "Fraktales Wachstum", icon: "🪸", Komponente: laden(() => import("@/components/dla/Wachstum")) },
  stadt: { name: "Stadtentwicklung", icon: "🏘️", Komponente: laden(() => import("@/components/stadt/Stadtentwicklung")) },
  erosion: { name: "Erosion", icon: "🌧️", Komponente: laden(() => import("@/components/erosion/Erosion")) },
  vulkan: { name: "Vulkane", icon: "🌋", Komponente: laden(() => import("@/components/vulkan/Vulkan")) },
  pse: { name: "Periodensystem", icon: "🧪", Komponente: laden(() => import("@/components/pse/Periodensystem")) },
  strukturformeln: { name: "Strukturformeln", icon: "⬡", Komponente: laden(() => import("@/components/struktur/Strukturformeln")) },
  schichten: { name: "Schichtenmodell", icon: "📶", Komponente: laden(() => import("@/components/schichten/Schichtenmodell")) },
  atommodelle: { name: "Atommodelle", icon: "⚛️", Komponente: laden(() => import("@/components/pse/Periodensystem").then(m => ({ default: (p: { vorgabe?: Vorgabe }) => <m.default nur="modelle" {...p} /> }))) },
  groessen: { name: "Größen & Einheiten", icon: "🪜", Komponente: laden(() => import("@/components/groessen/Groessen")) },
  rechenzeichen: { name: "Rechenzeichen", icon: "➗", Komponente: laden(() => import("@/components/rechenzeichen/Rechenzeichen")) },
  prozent: { name: "Prozent- und Zinsrechnung", icon: "💯", Komponente: laden(() => import("@/components/prozent/Prozent")) },
  trigonometrie: { name: "Trigonometrie", icon: "🔺", Komponente: laden(() => import("@/components/trigonometrie/Trigonometrie")) },
  stellenwert: { name: "Stellenwerttafeln", icon: "🔢", Komponente: laden(() => import("@/components/stellenwert/Stellenwert")) },
  farbmodelle: { name: "Farbmodelle", icon: "🎨", Komponente: laden(() => import("@/components/bilder/FarbenStation")) },
  markieren: { name: "Markieren & Bearbeiten", icon: "🖍️", Komponente: laden(() => import("@/components/markieren/Markieren")) },
  pcbau: { name: "PC-Werkstatt", icon: "🪛", Komponente: laden(() => import("@/components/pcbau/PcWerkstatt")) },
  algo: { name: "Algorithmen-Werkstatt", icon: "🔀", Komponente: laden(() => import("@/components/algo/Algorithmen")) },
  stromkreis: { name: "Stromkreise", icon: "💡", Komponente: laden(() => import("@/components/stromkreis/Stromkreis")) },
  quadratisch: { name: "Quadratische Funktionen", icon: "⛲", Komponente: laden(() => import("@/components/quadratisch/Quadratisch")) },
  stochastik: { name: "Daten und Stochastik", icon: "🎲", Komponente: laden(() => import("@/components/stochastik/Stochastik")) },
  stroemung: { name: "Druck & Strömung", icon: "💧", Komponente: laden(() => import("@/components/stroemung/Stroemung")) },
  diagramme: { name: "Diagramm-Werkstatt", icon: "🔀", Komponente: laden(() => import("@/components/diagramme/DiagrammWerkstatt")) },
  baum: { name: "Baumleben", icon: "🌳", Komponente: laden(() => import("@/components/baum/Baumleben")) },
  klikk: { name: "Klikk", icon: "📱", Komponente: laden(() => import("@/components/klikk/Klikk")) },
  medien: { name: "Geschichte der Medien", icon: "📜", Komponente: laden(() => import("@/components/medien/Medien").then(m => ({ default: (p: { vorgabe?: Vorgabe }) => <MedienMitRaum Medien={m.default} {...p} /> }))) },
  playalong: { name: "Play-Along", icon: "🥁", Komponente: laden(() => import("@/components/playalong/PlayAlong")) },
  leviathan: { name: "Leviathan", icon: "🐋", Komponente: laden(() => import("@/components/leviathan/Leviathan")) },
  // Stand nur im Browser, unter eigenem Schlüssel — die Station hängt an keiner Sitzung.
  kikompass: { name: "KI-Kompass", icon: "🧭", Komponente: laden(() => import("@/components/kikompass/KiKompass").then(m => ({ default: (p: { vorgabe?: Vorgabe }) => <m.default konto={false} speicherSchluessel="taskcrawler" {...p} /> }))) },
};

/**
 * Die Simulation im Vollbild über allem, mit einer Kopfzeile: Frage (oder Name)
 * und ein Knopf zurück. Escape schließt ebenfalls. Wer einen eigenen Auslöser
 * braucht (Lückentext: Symbol an der Lücke), nimmt das hier statt `SimKnopf`.
 */
export function SimVollbild({ sim, frage, zurueck = "✓ Zur Antwort", onClose }: { sim: ExitGameSim; frage?: string; zurueck?: string; onClose: () => void }) {
  const eintrag = SIM_STATIONEN[sim.tool];

  useEffect(() => {
    const zu = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", zu);
    return () => window.removeEventListener("keydown", zu);
  }, [onClose]);

  if (!eintrag) return null;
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

  if (!eintrag) {
    return <p className="text-xs text-red-400">Das Werkzeug »{sim.tool}« gibt es nicht.</p>;
  }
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
