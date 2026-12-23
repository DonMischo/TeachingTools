"use client";
/**
 * Ein Blatt ändern: Welle Stufe für Stufe zeigen, Rückgängig, Welle noch einmal.
 * Dazu `useMeldungen`: was die Sitzung und Lexi von den Änderungen erfahren.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLexiEreignis } from "@/components/begleiterin/useLexiOrt";
import { useSimMelden } from "@/hooks/useSimStand";
import { ereignisName } from "@/lib/lexi/rundgang";
import type { Adresse } from "@/lib/tabelle/adresse";
import { wellen, zwischenstand, type Welle } from "@/lib/tabelle/graph";
import { berechne, type Blatt, type Werte } from "@/lib/tabelle/rechnen";

const TAKT = 500;
const SCHRITTE = 30;

/** Die Zellen, in denen sich zwei Blätter unterscheiden. */
export const unterschiede = (a: Blatt, b: Blatt): Adresse[] =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(z => (a[z] ?? "") !== (b[z] ?? ""));

const ruhig = () => typeof matchMedia !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches;
const ende = (welle: Welle) => Math.max(0, welle.stufen.length - 1);

type Lauf = { welle: Welle; alt: Werte; stufe: number };
/** Gilt nur, solange `blatt` das Blatt ist, das gerade von außen kommt. */
type Merk = { blatt: Blatt; davor: Blatt[]; lauf: Lauf };

export function useBlatt(blatt: Blatt, setze: (b: Blatt) => void) {
  const [merk, setMerk] = useState<Merk | null>(null);
  const gilt = merk?.blatt === blatt ? merk : null;
  const lauf = gilt?.lauf ?? null;
  const fertig = !lauf || lauf.stufe >= ende(lauf.welle);
  const neu = useMemo(() => berechne(blatt), [blatt]);
  const werte = lauf && !fertig ? zwischenstand(lauf.alt, neu, lauf.welle, lauf.stufe) : neu;

  useEffect(() => {
    if (!lauf || fertig) return;
    const t = setTimeout(() => setMerk(m => m && { ...m, lauf: { ...m.lauf, stufe: m.lauf.stufe + 1 } }), TAKT);
    return () => clearTimeout(t);
  }, [lauf, fertig]);

  const starte = (nach: Blatt, geaendert: readonly Adresse[], davor: Blatt[]) => {
    const welle = wellen(nach, geaendert);
    setze(nach);
    setMerk({ blatt: nach, davor, lauf: { welle, alt: neu, stufe: ruhig() ? ende(welle) : 0 } });
  };

  const davor = gilt?.davor ?? [];
  return {
    werte,
    lauf: lauf && { welle: lauf.welle, stufe: lauf.stufe, fertig },
    aendere: (nach: Blatt, geaendert: readonly Adresse[]) => starte(nach, geaendert, [...davor, blatt].slice(-SCHRITTE)),
    zurueck: () => {
      const alt = davor[davor.length - 1];
      if (alt) starte(alt, unterschiede(blatt, alt), davor.slice(0, -1));
    },
    kannZurueck: davor.length > 0,
    nochmal: () => setMerk(m => m && { ...m, lauf: { ...m.lauf, stufe: ruhig() ? ende(m.lauf.welle) : 0 } }),
    kannNochmal: !!lauf && lauf.welle.stufen.length > 0,
  };
}

export function useMeldungen() {
  const melden = useSimMelden();
  const lexi = useLexiEreignis();
  const onFormel = useCallback((a: Adresse, inhalt: string) =>
    melden.erkundet(`${a}: ${inhalt}`, inhalt.includes("$") ? "anker" : "formel"), [melden]);
  const onZahl = useCallback(() => lexi(ereignisName("geaendert", "zahl")), [lexi]);
  const onGefuellt = useCallback((quelle: Adresse, letzte: Adresse) =>
    melden.erkundet(`${quelle} kopiert bis ${letzte}`, "kopieren"), [melden]);
  const onKreis = useCallback((zellen: Adresse[]) => melden.erkundet(`Kreis: ${zellen.join(", ")}`, "kreis"), [melden]);
  return { onFormel, onZahl, onGefuellt, onKreis };
}
