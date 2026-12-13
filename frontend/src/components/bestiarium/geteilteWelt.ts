"use client";
/**
 * Die geteilte Welt einer Sitzung (api/routers/bestiarium.py): Sperren nach Funden, Mimik-Hort, Tauschangebote.
 * Ohne Sitzung (kein Zugang) bleibt alles lokal: Der Hook liefert dann leere Daten, und die Aufrufe tun nichts.
 * Alle 8 Sekunden wird nachgefragt, solange die Seite sichtbar ist; wer auf der Duell-Liste steht oder ein Duell offen hat, alle 3 Sekunden
 * (die Nachricht »Gegner gefunden« soll schnell ankommen, die Frist zum Beitreten ist kurz). Auch im Hintergrund, damit sie nicht verpasst wird. Die Server-Zeiten sind Restsekunden; hier werden sie mit
 * der Abfragezeit zu einem Zeitpunkt gemacht, damit die Uhr des Browsers keine Rolle spielt.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type BestiariumTausch, type BestiariumWelt, type MausZugang } from "@/lib/api";

const TAKT_MS = 8000, DUELL_TAKT_MS = 3000;
const LEER: BestiariumWelt = { sperren: [], mimiken: [], tausch: [] };

export function useGeteilteWelt(zugang: MausZugang | undefined) {
  const [welt, setWelt] = useState<BestiariumWelt>(LEER);
  const [geholt, setGeholt] = useState(0);
  const z = useRef(zugang);
  z.current = zugang;
  const code = zugang?.code;

  const laden = useCallback(async () => {
    const zz = z.current;
    if (!zz) return;
    try { setWelt(await api.bestiarium.welt(zz)); setGeholt(Date.now()); } catch { /* offline oder Sitzung weg: die Welt bleibt, wie sie war */ }
  }, []);

  const imDuell = !!(welt.duell?.partie || welt.duell?.liste.some(x => x.meins));
  useEffect(() => {
    if (!code) { setWelt(LEER); return; }
    laden();
    const t = setInterval(() => { if (imDuell || document.visibilityState === "visible") laden(); }, imDuell ? DUELL_TAKT_MS : TAKT_MS);
    return () => clearInterval(t);
  }, [code, laden, imDuell]);

  /** von der Sitzung gesperrte Wesen: Kennung → Zeitpunkt (ms), an dem sie wiederkommen */
  const gesperrtBis = useMemo(() => new Map(welt.sperren.map(s => [s.wesen, geholt + s.rest * 1000])), [welt.sperren, geholt]);

  const gefunden = useCallback(async (wesen: string) => {
    const zz = z.current;
    if (!zz) return;
    setWelt(w => ({ ...w, sperren: [...w.sperren.filter(s => s.wesen !== wesen), { wesen, rest: 120, von: "" }] }));
    setGeholt(Date.now());
    try { await api.bestiarium.gefunden(zz, wesen); } catch { /* die Sperre gilt dann nur hier */ }
  }, []);

  /** Aufgaben mit Sitzung; ohne Sitzung `undefined`, damit der Aufrufer lokal weiterrechnet */
  const mimikBeute = useCallback(async (truhe: string, taler: number) => { const zz = z.current; if (zz) { try { await api.bestiarium.mimikBeute(zz, truhe, taler); } catch { /* */ } } }, []);
  const mimikBesiegt = useCallback(async (truhe: string): Promise<{ hort: number; schon: boolean } | undefined> => {
    const zz = z.current;
    if (!zz) return undefined;
    try { const r = await api.bestiarium.mimikBesiegt(zz, truhe); laden(); return r; } catch { return undefined; }
  }, [laden]);

  const aktion = useCallback(async <T,>(f: (zz: NonNullable<typeof zugang>) => Promise<T>): Promise<T | undefined> => {
    const zz = z.current;
    if (!zz) return undefined;
    try { const r = await f(zz); laden(); return r; } catch { return undefined; }
  }, [laden]);

  return {
    aktiv: !!zugang, welt, gesperrtBis, gefunden, mimikBeute, mimikBesiegt, laden,
    anbieten: (gibt: string, will: string | null) => aktion(zz => api.bestiarium.tauschAnbieten(zz, gibt, will)),
    annehmen: (id: number, gib: string) => aktion(zz => api.bestiarium.tauschAnnehmen(zz, id, gib)),
    abholen: (id: number) => aktion(zz => api.bestiarium.tauschAbholen(zz, id)),
    zurueck: (id: number) => aktion(zz => api.bestiarium.tauschZurueck(zz, id)),
    /** Duelle gegeneinander; das laufende Duell selbst fragt SpielerDuell.tsx eigens und schneller ab */
    duell: {
      anmelden: (stufe: number) => aktion(zz => api.bestiarium.duellAnmelden(zz, stufe)),
      abmelden: () => aktion(zz => api.bestiarium.duellAbmelden(zz)),
      fordern: (wid: number, stufe: number) => aktion(zz => api.bestiarium.duellFordern(zz, wid, stufe)),
      beitreten: (id: number, groesse: number) => aktion(zz => api.bestiarium.duellBeitreten(zz, id, groesse)),
      ablehnen: (id: number) => aktion(zz => api.bestiarium.duellAblehnen(zz, id)),
    },
    zugang,
  };
}
export type GeteilteWelt = ReturnType<typeof useGeteilteWelt>;
export type Angebot = BestiariumTausch;
