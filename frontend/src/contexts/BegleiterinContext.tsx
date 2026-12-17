"use client";
/**
 * Begleiterin an/aus und ihr Aussehen (beides pro Browser gemerkt) und was sie gerade sagt.
 *
 * - `aussehen`: "pixel" (Pixelfigur, Standard) oder "illustriert" (gezeichnete Lexi
 *   aus den KI-Bögen); umgestellt in ihrem Menü (`setAussehen`).
 * - `sage({ text, titel })` zeigt eine Sprechblase und gibt eine id zurück;
 *   `verstumme(id)` nimmt genau diese wieder weg (eine neuere bleibt stehen).
 * - `aktionen`: Knöpfe in der Blase (Ja/Nein bei Hilfe-Angeboten, siehe
 *   components/begleiterin/useHilfeAngebot.ts).
 * - `bereit`: sie ist an und steht auf dieser Seite. Nur dann übernimmt sie
 *   Tipps (siehe components/begleiterin/Tipp.tsx), sonst zeigt die Sim sie selbst.
 * - `useLexiAufDerBuehne()`: Lexi tanzt gerade im Play-Along (LexiTanz) — dann
 *   bleibt die Lexi unten rechts weg, sonst stünde sie doppelt da.
 * - `useBegleiterFeature(slug)`: Seiten ohne Slug im Pfad (/play/simulation/<code>)
 *   sagen ihr, welches Werkzeug läuft.
 * - `zeige(aktion)`: sie spielt eine Aktion vor, z. B. `zeige("freuen")`, wenn eine
 *   Aufgabe gelöst ist (Aktionen: AKTIONEN in lib/begleiterin.ts).
 * - `ort` / `ereignis`: für Rundgänge (src/module/<slug>/lexi.json). Die Sim sagt mit
 *   `useLexiOrt(blatt)`, wo sie gerade steht, und meldet mit `useLexiEreignis()`, was die Lernenden
 *   getan haben; ein Schritt mit passendem `bei` geht dann von selbst weiter.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AUSSEHEN, begleiterinSichtbar, featureAusPfad, type Aussehen, type BegleitAktion } from "@/lib/begleiterin";

const LS_KEY = "hp_begleiterin";
const LS_AUSSEHEN = "hp_begleiterin_aussehen";

/** Knopf in der Sprechblase; nach dem Klick geht die Blase zu. */
export interface Aktion { label: string; wirkung: () => void }
export interface Nachricht { id: number; text: string; titel?: string; art: "tipp" | "info" | "frage"; aktionen?: Aktion[] }
type NeueNachricht = { text: string; titel?: string; art?: Nachricht["art"]; aktionen?: Aktion[] };

interface Wert {
  an: boolean;
  umschalten: () => void;
  aussehen: Aussehen;
  setAussehen: (a: Aussehen) => void;
  sichtbar: boolean;
  bereit: boolean;
  feature: string | null;
  nachricht: Nachricht | null;
  sage: (n: NeueNachricht) => number;
  verstumme: (id?: number) => void;
  setFeature: (slug: string | null) => void;
  aufDerBuehne: boolean;
  setAufDerBuehne: (f: (n: number) => number) => void;
  /** Zuletzt gewünschte Aktion; `id` ändert sich bei jedem Wunsch. */
  wunsch: { id: number; name: BegleitAktion } | null;
  zeige: (aktion: BegleitAktion) => void;
  /** Blatt/Reiter der Sim, auf dem die Lernenden gerade sind (für Rundgänge). */
  ort: string | null;
  setOrt: (ort: string | null) => void;
  /** Letztes gemeldetes Ereignis der Sim (»geloest:speicher«); `id` ändert sich bei jedem. */
  ereignis: { id: number; name: string } | null;
  meldeEreignis: (name: string) => void;
}

const Ctx = createContext<Wert | null>(null);

export function BegleiterinProvider({ children }: { children: ReactNode }) {
  const pfad = usePathname() ?? "";
  const [an, setAn] = useState(true);
  const [aussehen, setAussehenState] = useState<Aussehen>("pixel");
  const [nachricht, setNachricht] = useState<Nachricht | null>(null);
  const [featureOverride, setFeature] = useState<string | null>(null);
  const [buehne, setAufDerBuehne] = useState(0);
  const [wunsch, setWunsch] = useState<Wert["wunsch"]>(null);
  const [ort, setOrt] = useState<string | null>(null);
  const [ereignis, setEreignis] = useState<Wert["ereignis"]>(null);
  const zaehler = useRef(0);

  // Nur lesen; geschrieben wird beim Umschalten (sonst überschreibt StrictMode den Stand).
  useEffect(() => {
    try {
      if (localStorage.getItem(LS_KEY) === "0") setAn(false);
      const a = localStorage.getItem(LS_AUSSEHEN);
      if ((AUSSEHEN as readonly string[]).includes(a ?? "")) setAussehenState(a as Aussehen);
    } catch { /* privat */ }
  }, []);

  const setAussehen = useCallback((a: Aussehen) => {
    setAussehenState(a);
    try { localStorage.setItem(LS_AUSSEHEN, a); } catch { /* privat */ }
  }, []);

  const umschalten = useCallback(() => {
    setAn(v => {
      try { localStorage.setItem(LS_KEY, v ? "0" : "1"); } catch { /* privat */ }
      return !v;
    });
  }, []);

  const sage = useCallback((n: NeueNachricht) => {
    const id = ++zaehler.current;
    setNachricht({ id, text: n.text, titel: n.titel, art: n.art ?? "info", aktionen: n.aktionen });
    return id;
  }, []);

  const verstumme = useCallback((id?: number) => {
    setNachricht(n => (id === undefined || n?.id === id ? null : n));
  }, []);

  const zeige = useCallback((name: BegleitAktion) => {
    setWunsch({ id: ++zaehler.current, name });
  }, []);

  const meldeEreignis = useCallback((name: string) => setEreignis({ id: ++zaehler.current, name }), []);

  const sichtbar = begleiterinSichtbar(pfad);
  const feature = featureOverride ?? featureAusPfad(pfad);
  const wert = useMemo<Wert>(() => ({
    an, umschalten, aussehen, setAussehen, sichtbar, bereit: an && sichtbar, feature, nachricht, sage, verstumme, setFeature,
    aufDerBuehne: buehne > 0, setAufDerBuehne, wunsch, zeige, ort, setOrt, ereignis, meldeEreignis,
  }), [an, umschalten, aussehen, setAussehen, sichtbar, feature, nachricht, sage, verstumme, buehne, wunsch, zeige, ort, ereignis, meldeEreignis]);
  return <Ctx.Provider value={wert}>{children}</Ctx.Provider>;
}

const AUS: Wert = {
  an: false, umschalten: () => {}, aussehen: "pixel", setAussehen: () => {}, sichtbar: false, bereit: false, feature: null, nachricht: null,
  sage: () => 0, verstumme: () => {}, setFeature: () => {},
  aufDerBuehne: false, setAufDerBuehne: () => {}, wunsch: null, zeige: () => {},
  ort: null, setOrt: () => {}, ereignis: null, meldeEreignis: () => {},
};

/** Ohne Provider (Tests, Standalone) ist sie einfach aus. */
export function useBegleiterin(): Wert {
  return useContext(Ctx) ?? AUS;
}

export function useBegleiterFeature(slug: string | null | undefined) {
  const { setFeature } = useBegleiterin();
  useEffect(() => {
    if (!slug) return;
    setFeature(slug);
    return () => setFeature(null);
  }, [slug, setFeature]);
}

export function useLexiAufDerBuehne(aktiv = true) {
  const { setAufDerBuehne } = useBegleiterin();
  useEffect(() => {
    if (!aktiv) return;
    setAufDerBuehne(n => n + 1);
    return () => setAufDerBuehne(n => n - 1);
  }, [aktiv, setAufDerBuehne]);
}
