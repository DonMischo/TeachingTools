"use client";
/**
 * Verbindung zum Zettelbomben-Raum (`/api/zettelbombe/{code}/ws`).
 *
 * Der Server führt das Spiel; hier kommt je Person die eigene Sicht an
 * (`stand`), die eigenen Zahlen (`stats`) und Fehlermeldungen. Zurück gehen
 * nur Knöpfe: melden, flaggen, auswickeln — und für die Lehrkraft die Eingriffe.
 */
import { useCallback, useMemo, useState } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import type { LogEintrag } from "@/lib/sitzung/typen";
import type { Satz, Stand, Stats } from "@/lib/zettelbombe/typen";

export type ZettelZugang = { code: string; token?: string | null };

export interface ZettelRaum {
  verbunden: boolean;
  leiter: boolean;
  du: string | null;
  stand: Stand | null;
  stats: Stats | null;
  log: LogEintrag[];
  fehler: string | null;
  abgewiesen: number | null;
  melden: () => void;
  zurueck: () => void;
  flag: () => void;
  auswickeln: () => void;
  // Lehrkraft
  setzeSatz: (s: Satz) => void;
  start: () => void;
  neu: () => void;
  aufrufen: (key: string) => void;
  richtig: () => void;
  falsch: () => void;
  aufheben: () => void;
  ueberspringen: () => void;
  beenden: () => void;
}

export function useZettelRaum(zugang: ZettelZugang | null): ZettelRaum {
  const [verbunden, setVerbunden] = useState(false);
  const [leiter, setLeiter] = useState(false);
  const [du, setDu] = useState<string | null>(null);
  const [stand, setStand] = useState<Stand | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [log, setLog] = useState<LogEintrag[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [abgewiesen, setAbgewiesen] = useState<number | null>(null);

  const pfad = zugang
    ? `/api/zettelbombe/${encodeURIComponent(zugang.code)}/ws${zugang.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}`
    : null;

  const { send, connected } = useLiveSocket(pfad, (n) => {
    switch (n.typ) {
      case "willkommen": setDu(n.du); setLeiter(!!n.leiter); break;
      case "stand": setStand(n); setFehler(null); break;
      case "stats": setStats(n.stats); setLog(n.log ?? []); break;
      case "fehler": setFehler(n.text); break;
    }
  }, {
    onRejected: setAbgewiesen,
    onOpen: () => setVerbunden(true),
    onClose: () => setVerbunden(false),
  });

  const sende = useCallback((typ: string, extra: Record<string, unknown> = {}) => { setFehler(null); send({ typ, ...extra }); }, [send]);

  return useMemo(() => ({
    verbunden: verbunden && connected, leiter, du, stand, stats, log, fehler, abgewiesen,
    melden: () => sende("melden"),
    zurueck: () => sende("zurueck"),
    flag: () => sende("flag"),
    auswickeln: () => sende("auswickeln"),
    setzeSatz: (s: Satz) => sende("satz", { daten: s }),
    start: () => sende("start"),
    neu: () => sende("neu"),
    aufrufen: (key: string) => sende("aufrufen", { key }),
    richtig: () => sende("richtig"),
    falsch: () => sende("falsch"),
    aufheben: () => sende("aufheben"),
    ueberspringen: () => sende("ueberspringen"),
    beenden: () => sende("beenden"),
  }), [verbunden, connected, leiter, du, stand, stats, log, fehler, abgewiesen, sende]);
}
