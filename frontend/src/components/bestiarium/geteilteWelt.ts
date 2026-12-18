"use client";
/**
 * Die geteilte Welt einer Sitzung (api/routers/bestiarium.py): Sperren nach Funden, Mimik-Hort, Tauschangebote.
 * Ohne Sitzung (kein Zugang) bleibt alles lokal: Der Hook liefert dann leere Daten, und die Aufrufe tun nichts.
 * Alle 8 Sekunden wird nachgefragt, solange die Seite sichtbar ist; wer auf der Duell- oder Tauschliste steht oder ein Duell oder Tauschfenster offen hat,
 * alle 3 Sekunden (die Nachricht »Gegner gefunden« soll schnell ankommen, die Frist zum Beitreten ist kurz). Auch im Hintergrund, damit sie nicht
 * verpasst wird. Dazu klopft der Server über einen Socket an (bestiarium_raum.py), dann wird sofort nachgefragt. Die Server-Zeiten sind Restsekunden; hier werden sie mit
 * der Abfragezeit zu einem Zeitpunkt gemacht, damit die Uhr des Browsers keine Rolle spielt.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type BestiariumTausch, type BestiariumWelt, type MausZugang } from "@/lib/api";
import { useLiveSocket } from "@/hooks/useLiveSocket";

const TAKT_MS = 8000, DUELL_TAKT_MS = 3000, PING_MS = 25_000;
const LEER: BestiariumWelt = { sperren: [], mimiken: [], tausch: [] };
/** so viele Abfragen in Folge schlagen fehl, bevor die Oberfläche sagt, dass sie niemanden erreicht */
const FEHLER_AB = 3;

/** `kurz`: nur Sperren, Mimiken und Börse, ohne Duelle und Tauschen und ohne Anklopfen (für die Klassensitzung neben dem gemeinsamen Raum) */
export function useGeteilteWelt(zugang: MausZugang | undefined, kurz = false) {
  const [welt, setWelt] = useState<BestiariumWelt>(LEER);
  const [geholt, setGeholt] = useState(0);
  const [fehler, setFehler] = useState(0);
  const z = useRef(zugang);
  z.current = zugang;
  const code = zugang?.code;
  /** Nummer der letzten Abfrage: Antworten, die überholt wurden, werden verworfen (sonst überschreibt eine späte, alte Antwort die neue) */
  const lauf = useRef({ gestartet: 0, angenommen: 0 });

  const laden = useCallback(async () => {
    const zz = z.current;
    if (!zz) return;
    const nr = ++lauf.current.gestartet;
    try {
      const w = await api.bestiarium.welt(zz, kurz);
      if (nr < lauf.current.angenommen || zz.code !== z.current?.code) return;
      lauf.current.angenommen = nr;
      setWelt(w); setGeholt(Date.now()); setFehler(0);
    } catch { setFehler(f => f + 1); /* offline oder Sitzung weg: die Welt bleibt, wie sie war */ }
  }, [kurz]);

  // Wer in einem Duell oder Tauschfenster steckt oder auf einer der Listen steht, fragt öfter nach und auch im Hintergrund
  const imDuell = !!(welt.duell?.partie || welt.duell?.liste.some(x => x.meins) || welt.tauschen?.partie || welt.tauschen?.liste.some(x => x.meins));
  useEffect(() => {
    if (!code) { setWelt(LEER); return; }
    laden();
    const t = setInterval(() => { if (imDuell || document.visibilityState === "visible") laden(); }, imDuell ? DUELL_TAKT_MS : TAKT_MS);
    // Wer zum Tab zurückkehrt, will den Stand sofort (Zeitgeber im Hintergrund laufen gedrosselt)
    const zurueck = () => { if (document.visibilityState === "visible") laden(); };
    document.addEventListener("visibilitychange", zurueck);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", zurueck); };
  }, [code, laden, imDuell]);

  // Anklopfen: Der Server meldet über einen Socket, dass es Neues gibt (Duell gefunden, Tauschanfrage …). Ein offener Socket wird im
  // Hintergrund nicht gedrosselt, anders als die Zeitgeber oben. Die Daten kommen weiter per Abfrage.
  const pfad = code && !kurz ? `/api/bestiarium/${encodeURIComponent(code)}/ws${zugang?.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}` : null;
  const { send, connected } = useLiveSocket(pfad, (m: { t?: string }) => { if (m?.t === "neu") void laden(); }, { onOpen: () => void laden() });
  useEffect(() => {
    if (!connected) return;
    const i = setInterval(() => send({ t: "ping" }), PING_MS);
    return () => clearInterval(i);
  }, [connected, send]);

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
    /** mehrere Abfragen in Folge sind fehlgeschlagen: Der Server ist nicht zu erreichen, Meldungen kommen nicht an */
    getrennt: fehler >= FEHLER_AB,
    anbieten: (gibt: string, will: string | null) => aktion(zz => api.bestiarium.tauschAnbieten(zz, gibt, will)),
    annehmen: (id: number, gib: string) => aktion(zz => api.bestiarium.tauschAnnehmen(zz, id, gib)),
    abholen: (id: number) => aktion(zz => api.bestiarium.tauschAbholen(zz, id)),
    zurueck: (id: number) => aktion(zz => api.bestiarium.tauschZurueck(zz, id)),
    /** Tauschen (live): Liste, Anfrage, Fenster. Das offene Fenster selbst fragt TauschFenster.tsx eigens und schneller ab. */
    tauschen: {
      anmelden: () => aktion(zz => api.bestiarium.tauschenAnmelden(zz)),
      abmelden: () => aktion(zz => api.bestiarium.tauschenAbmelden(zz)),
      fragen: (wid: number) => aktion(zz => api.bestiarium.tauschenFragen(zz, wid)),
      zusagen: (id: number) => aktion(zz => api.bestiarium.tauschenZusagen(zz, id)),
      ablehnen: (id: number) => aktion(zz => api.bestiarium.tauschenAblehnen(zz, id)),
      abbrechen: (id: number) => aktion(zz => api.bestiarium.tauschenAbbrechen(zz, id)),
      abholen: (id: number) => aktion(zz => api.bestiarium.tauschenAbholen(zz, id)),
    },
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
