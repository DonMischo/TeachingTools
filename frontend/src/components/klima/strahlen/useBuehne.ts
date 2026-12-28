"use client";
/** Hält das Modell, treibt es Bild für Bild an und gibt die Zähler als State heraus. */
import { useCallback, useRef, useState } from "react";
import type { StoffId, StrahlId } from "@/lib/klima/strahlen";
import { flaeche, useTakt } from "../useTakt";
import { male } from "./malen";
import { neueWelt, schritt, sende, type Welt } from "./modell";

export function useBuehne(anfang: readonly StoffId[], gezaehlt?: (zaehler: Welt["zaehler"]) => void) {
  const welt = useRef<Welt | null>(null);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const summe = useRef(0);
  const [zaehler, setZaehler] = useState<Welt["zaehler"]>({});
  const hole = useCallback((an: readonly StoffId[]) => (welt.current ??= neueWelt(an)), []);

  useTakt(dt => {
    const w = hole(anfang);
    schritt(w, dt);
    const n = Object.values(w.zaehler).reduce((s, z) => s + z.durch + z.gestreut + z.aufgenommen, 0);
    if (n !== summe.current) {
      summe.current = n;
      const kopie = Object.fromEntries(Object.entries(w.zaehler).map(([k, z]) => [k, { ...z }])) as Welt["zaehler"];
      setZaehler(kopie);
      gezaehlt?.(kopie);
    }
    const f = flaeche(leinwand.current);
    if (f) male(f.g, f.b, f.h, w, !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  });

  /** Neue Luft oder neuer Strahl: Bühne leeren */
  const leere = useCallback((an: readonly StoffId[]) => {
    welt.current = neueWelt(an);
    summe.current = 0;
    setZaehler({});
  }, []);
  const schicke = useCallback((strahl: StrahlId, zahl: number) => sende(hole(anfang), strahl, zahl), [hole, anfang]);

  return { leinwand, zaehler, leere, schicke };
}
