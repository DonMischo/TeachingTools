/** Lässt einen Lauf in Echtzeit ablaufen: 1× heißt 90 Sekunden je Spieltag. */
import { useCallback, useEffect, useRef, useState } from "react";
import { befehle, rechne, weiter, zurueck, type Lauf } from "@/lib/tiefblau/lauf";
import { TAG, TAKT } from "@/lib/tiefblau/schritt";
import type { Befehl, Ereignis, Zustand } from "@/lib/tiefblau/typen";

export const TEMPI = [0, 1, 3, 10] as const;
export type Tempo = (typeof TEMPI)[number];
const TAKTE_JE_S = TAG / 90 / TAKT;
/** Mehr rechnet kein Bild nach, sonst holt ein Tab aus dem Hintergrund ganze Tage auf. */
const HOECHSTENS = 40;

type OhneZeit<T> = T extends unknown ? Omit<T, "t"> : never;

export type SpielBefehl = OhneZeit<Befehl>;

export function useSpiel(start: Lauf, berechnet: Zustand, sichern: (l: Lauf) => void) {
  const lauf = useRef<Lauf>({ ...start });
  const z = useRef<Zustand>(berechnet);
  const [, neu] = useState(0);
  /** Zählt mit jedem Befehl und jedem Spulen: Dann stimmt eine alte Vorausschau nicht mehr. */
  const [aenderungen, geaendert] = useState(0);
  const [tempo, setTempo] = useState<Tempo>(0);
  /** Das Ereignis, bei dem das Spiel von selbst angehalten hat. */
  const [halt, setHalt] = useState<Ereignis | null>(null);
  const sichernRef = useRef(sichern);
  useEffect(() => { sichernRef.current = sichern; });
  const merke = useCallback(() => sichernRef.current({ ...lauf.current }), []);

  useEffect(() => {
    if (!tempo) return;
    let id = 0, zuletzt = performance.now(), rest = 0;
    const bild = (jetzt: number) => {
      rest = Math.min(HOECHSTENS, rest + (jetzt - zuletzt) / 1000 * TAKTE_JE_S * tempo);
      zuletzt = jetzt;
      let gerechnet = false;
      while (rest >= 1) {
        rest--;
        const s = z.current, tag = Math.floor(s.t / TAG), anzahl = s.ereignisse.length;
        weiter(s);
        gerechnet = true;
        lauf.current.t = s.t;
        // Dieselbe Warnung hält nicht alle Nase lang an: Was schon bekannt und nicht gefährlich ist, steht nur im Logbuch und im Hinweis.
        const bekannt = (e: Ereignis) => (e.schwere < 2 || e.schluessel === "strom") && s.ereignisse.slice(0, anzahl).some(x => x.schluessel === e.schluessel && e.t - x.t < 5 * TAG);
        const wichtig = s.ereignisse.slice(anzahl).find(e => e.schwere > 0 && !bekannt(e));
        if (Math.floor(s.t / TAG) !== tag || s.ende || wichtig) merke();
        if (s.ende || wichtig) {
          setHalt(s.ende ? null : wichtig!);
          setTempo(0);
          neu(n => n + 1);
          return;
        }
      }
      if (gerechnet) neu(n => n + 1);
      id = requestAnimationFrame(bild);
    };
    id = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(id);
  }, [tempo, merke]);

  const tu = useCallback((b: SpielBefehl): string | null => {
    const voll = { ...b, t: z.current.t } as Befehl;
    const fehler = befehle(z.current, voll);
    if (!fehler) { 
      // Schwellen und Bestellungen ändert man in vielen kleinen Schritten: Im selben Augenblick zählt nur der letzte.
      const alt = lauf.current.befehle, vor = alt.at(-1);
      const ersetzt = vor?.t === voll.t && ((voll.art === "regeln" && vor.art === "regeln" && vor.id === voll.id) || (voll.art === "bestellen" && vor.art === "bestellen"));
      lauf.current.befehle = [...(ersetzt ? alt.slice(0, -1) : alt), voll];
      merke();
      geaendert(n => n + 1);
    }
    neu(n => n + 1);
    return fehler;
  }, [merke]);

  const stelle = useCallback((t: Tempo) => {
    setHalt(null);
    setTempo(z.current.ende ? 0 : t);
    if (!t) merke();
  }, [merke]);

  const spule = useCallback((t: number) => {
    setTempo(0);
    setHalt(null);
    lauf.current = zurueck(lauf.current, t);
    z.current = rechne(lauf.current);
    geaendert(n => n + 1);
    merke();
    neu(n => n + 1);
  }, [merke]);

  return { z: z.current, tempo, halt, aenderungen, tu, stelle, spule, lauf };
}
