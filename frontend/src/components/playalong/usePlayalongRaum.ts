"use client";
/**
 * Verbindung zum Play-Along-Raum (`/api/playalong/{code}/ws`) — oder, ohne
 * Code, derselbe Zustand nur im eigenen Browser (Üben, Vorbereiten).
 *
 * Die Uhr: nach dem Verbinden acht ping/pong in schneller Folge, danach alle
 * vier Sekunden einer. Gezählt wird die Probe mit der kürzesten Laufzeit aus
 * den letzten 16 (zeit.ts, `versatzAus`). Renderer und Taktgeber lesen die
 * Zeit über `uhr()`/`versatz()` in jedem Bild — deshalb steckt sie in einem
 * Ref, nicht im State.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import type { Stueck } from "@/lib/playalong/typen";
import { GESTOPPT, unsicherheit, versatzAus, type Probe, type Transport } from "@/lib/playalong/zeit";

export type RaumZugang = { code: string; token?: string | null };

export interface Mitspieler { key: string; name: string; leiter: boolean; stimme: string | null }

export interface Raum {
  /** im Live-Raum verbunden (sonst: nur lokal) */
  live: boolean;
  verbunden: boolean;
  /** darf Stück, Transport und Zuteilung bestimmen */
  leiter: boolean;
  du: string | null;
  stueck: Stueck | null;
  transport: Transport;
  leute: Mitspieler[];
  freieWahl: boolean;
  /** Unsicherheit der Uhr in ms (halbe Laufzeit), null = noch nicht gemessen */
  genauigkeit: number | null;
  fehler: string | null;
  abgewiesen: number | null;
  /** Serverzeit jetzt (ms) */
  uhr: () => number;
  /** Server − performance.now() */
  versatz: () => number;
  setzeStueck: (s: Stueck | null) => void;
  setzeTransport: (t: Transport) => void;
  zuteilen: (z: Record<string, string | null>) => void;
  setzeFreieWahl: (an: boolean) => void;
  waehle: (stimme: string | null) => void;
}

export function usePlayalongRaum(zugang: RaumZugang | null): Raum {
  // Ohne Server: Wanduhr, damit Startzeiten wie im Raum aussehen.
  const versatzRef = useRef(Date.now() - performance.now());
  const proben = useRef<Probe[]>([]);
  const [genauigkeit, setGenauigkeit] = useState<number | null>(null);
  const [stueck, setStueck] = useState<Stueck | null>(null);
  const [transport, setTransport] = useState<Transport>(GESTOPPT);
  const [leute, setLeute] = useState<Mitspieler[]>([]);
  const [freieWahl, setFreieWahlState] = useState(true);
  const [du, setDu] = useState<string | null>(null);
  const [leiter, setLeiter] = useState(!zugang);
  const [fehler, setFehler] = useState<string | null>(null);
  const [abgewiesen, setAbgewiesen] = useState<number | null>(null);

  const pfad = zugang
    ? `/api/playalong/${encodeURIComponent(zugang.code)}/ws${zugang.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}`
    : null;

  const { send, connected } = useLiveSocket(pfad, (n) => {
    switch (n.typ) {
      case "willkommen":
        proben.current = [];
        versatzRef.current = n.s - performance.now();
        setDu(n.du); setLeiter(!!n.leiter);
        setStueck(n.stueck ?? null);
        setTransport(n.transport ?? GESTOPPT);
        break;
      case "pong": {
        const p = { t0: n.t0, t1: performance.now(), s: n.s };
        proben.current = [...proben.current, p].slice(-16);
        const v = versatzAus(proben.current);
        if (v != null) versatzRef.current = v;
        setGenauigkeit(unsicherheit(proben.current));
        break;
      }
      case "stueck": setStueck(n.stueck); setTransport(n.transport ?? GESTOPPT); break;
      case "transport": setTransport(n.transport); break;
      case "leute": setLeute(n.leute); setFreieWahlState(!!n.freieWahl); break;
      case "fehler": setFehler(n.text); break;
    }
  }, { onRejected: setAbgewiesen });

  useEffect(() => {
    if (!connected) return;
    let n = 0;
    const ping = () => send({ typ: "ping", t0: performance.now() });
    ping();
    const schnell = setInterval(() => {
      ping();
      if (++n >= 7) clearInterval(schnell);
    }, 120);
    const langsam = setInterval(ping, 4000);
    return () => { clearInterval(schnell); clearInterval(langsam); };
  }, [connected, send]);

  const live = !!zugang;
  const setzeStueck = useCallback((s: Stueck | null) => {
    setFehler(null);
    if (live) { if (s) send({ typ: "stueck", stueck: s }); }
    else { setStueck(s); setTransport(GESTOPPT); }
  }, [live, send]);
  const setzeTransport = useCallback((t: Transport) => {
    if (live) send({ typ: "transport", ...t });
    else setTransport(t);
  }, [live, send]);
  const zuteilen = useCallback((z: Record<string, string | null>) => { if (live) send({ typ: "zuteilen", zuteilung: z }); }, [live, send]);
  const setzeFreieWahl = useCallback((an: boolean) => { if (live) send({ typ: "freieWahl", an }); }, [live, send]);
  const waehle = useCallback((stimme: string | null) => { if (live) send({ typ: "waehle", stimme }); }, [live, send]);
  const uhr = useCallback(() => performance.now() + versatzRef.current, []);
  const versatz = useCallback(() => versatzRef.current, []);

  return useMemo(() => ({
    live, verbunden: live ? connected : true, leiter: live ? leiter : true, du, stueck, transport, leute, freieWahl,
    genauigkeit, fehler, abgewiesen, uhr, versatz, setzeStueck, setzeTransport, zuteilen, setzeFreieWahl, waehle,
  }), [live, connected, leiter, du, stueck, transport, leute, freieWahl, genauigkeit, fehler, abgewiesen,
    uhr, versatz, setzeStueck, setzeTransport, zuteilen, setzeFreieWahl, waehle]);
}
