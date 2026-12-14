"use client";
/**
 * Verbindung zum Knall-Duell-Raum (`/api/knallduell/{code}/ws`).
 *
 * Der Server führt jedes Duell; hier kommt nur an, was zu zeichnen ist
 * (`duell`), die Lobby, die eigenen Zahlen (`stats`) und — für die
 * Lehrkraft — die Übersicht über alle Paare. Zurück gehen nur Tasten.
 * Der Duellstand steckt zusätzlich in einem Ref, weil das Canvas ihn in
 * jedem Bild liest.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import type { LogEintrag } from "@/lib/sitzung/typen";
import type { DuellStand, Einstellungen, Fragensatz, Lobby, Stats, Uebersicht } from "@/lib/knallduell/typen";

export type DuellZugang = { code: string; token?: string | null };

export interface DuellRaum {
  verbunden: boolean;
  leiter: boolean;
  du: string | null;
  laeuft: boolean;
  fragensatz: { titel: string; anzahl: number } | null;
  einst: Einstellungen | null;
  duell: DuellStand | null;
  /** Ref auf den neuesten Duellstand samt Empfangszeit (für das Canvas) */
  duellRef: React.RefObject<{ stand: DuellStand; empfangen: number } | null>;
  lobby: Lobby | null;
  stats: Stats | null;
  log: LogEintrag[];
  uebersicht: Uebersicht | null;
  fehler: string | null;
  abgewiesen: number | null;
  /** eigene, vorweggerechnete Lage melden */
  pos: (x: number, y: number) => void;
  /** Knaller legen; die Lage geht mit, damit er auf dem richtigen Feld liegt */
  knall: (x: number, y: number) => void;
  antwort: (i: number) => void;
  // Lehrkraft
  setzeFragen: (s: Fragensatz) => void;
  setzeEinstellungen: (e: Partial<Einstellungen>) => void;
  start: () => void;
  stopp: () => void;
  neueRunde: () => void;
  selbst: () => void;
}

export function useDuellRaum(zugang: DuellZugang | null): DuellRaum {
  const [verbunden, setVerbunden] = useState(false);
  const [leiter, setLeiter] = useState(false);
  const [du, setDu] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [fragensatz, setFragensatz] = useState<DuellRaum["fragensatz"]>(null);
  const [einst, setEinst] = useState<Einstellungen | null>(null);
  const [duell, setDuell] = useState<DuellStand | null>(null);
  const duellRef = useRef<{ stand: DuellStand; empfangen: number } | null>(null);
  const [lobby, setLobby] = useState<Lobby | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [log, setLog] = useState<LogEintrag[]>([]);
  const [uebersicht, setUebersicht] = useState<Uebersicht | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [abgewiesen, setAbgewiesen] = useState<number | null>(null);

  const pfad = zugang
    ? `/api/knallduell/${encodeURIComponent(zugang.code)}/ws${zugang.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}`
    : null;

  const { send, connected } = useLiveSocket(pfad, (n) => {
    switch (n.typ) {
      case "willkommen":
        setDu(n.du); setLeiter(!!n.leiter); setLaeuft(!!n.laeuft);
        setFragensatz(n.fragensatz ?? null); setEinst(n.einst ?? null);
        break;
      case "duell":
        duellRef.current = { stand: n, empfangen: performance.now() };
        setDuell(alt => (alt && alt.id === n.id && alt.v === n.v && alt.phase === n.phase ? alt : n));
        setLobby(null);
        break;
      case "lobby":
        duellRef.current = null;
        setDuell(null);
        setLobby(n);
        break;
      case "stats": setStats(n.stats); setLog(n.log ?? []); break;
      case "uebersicht":
        setUebersicht(n); setLaeuft(!!n.laeuft); setEinst(n.einst); setFragensatz(n.fragensatz ?? null);
        break;
      case "fehler": setFehler(n.text); break;
    }
  }, {
    onRejected: setAbgewiesen,
    onOpen: () => setVerbunden(true),
    onClose: () => setVerbunden(false),
  });

  const pos = useCallback((x: number, y: number) => send({ typ: "pos", x, y }), [send]);
  const knall = useCallback((x: number, y: number) => send({ typ: "knall", x, y }), [send]);
  const antwort = useCallback((i: number) => send({ typ: "antwort", i }), [send]);
  const setzeFragen = useCallback((s: Fragensatz) => { setFehler(null); send({ typ: "fragensatz", daten: s }); }, [send]);
  const setzeEinstellungen = useCallback((e: Partial<Einstellungen>) => send({ typ: "einstellungen", einst: e }), [send]);
  const start = useCallback(() => { setFehler(null); send({ typ: "start" }); }, [send]);
  const stopp = useCallback(() => send({ typ: "stopp" }), [send]);
  const neueRunde = useCallback(() => send({ typ: "neueRunde" }), [send]);
  const selbst = useCallback(() => { setFehler(null); send({ typ: "selbst" }); }, [send]);

  return useMemo(() => ({
    verbunden: verbunden && connected, leiter, du, laeuft, fragensatz, einst, duell, duellRef, lobby, stats, log,
    uebersicht, fehler, abgewiesen, pos, knall, antwort, setzeFragen, setzeEinstellungen, start, stopp, neueRunde, selbst,
  }), [verbunden, connected, leiter, du, laeuft, fragensatz, einst, duell, lobby, stats, log, uebersicht, fehler,
    abgewiesen, pos, knall, antwort, setzeFragen, setzeEinstellungen, start, stopp, neueRunde, selbst]);
}
