"use client";
/** Verbindung zum Live-Raum von »Stille Post 3000« (`/api/stillepost/{code}/ws`). Der Server schickt immer den ganzen Zustand. */
import { useCallback, useState } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import type { Art, KanalId } from "./kanaele";

export type LiveZugang = { code: string; token?: string | null };

export type EintragSicht = {
  /** Kanal, durch den der Eintrag entstand; »start« für den Startsatz. */
  kanal: KanalId | "start";
  art: Art;
  /** Emojis stehen als ein Text, Bilder als Adresse; `null`, wenn die Lehrkraft den Eintrag entfernt hat. */
  inhalt: string | null;
  durchgereicht: boolean;
  entfernt: boolean;
  /** Nur Blitzblick: Der Text soll nach 4 Sekunden verschwinden. */
  blitz: boolean;
  /** Nur in der Ansicht der Lehrkraft. */
  von?: string;
};

/** Nur Lehrkraft, nur in der Runde: ein Eintrag, den gerade jemand weitergibt. */
export type UmlaufEintrag = EintragSicht & { kette: number; schritt: number; bei: string };

export type Phase = "lobby" | "runde" | "aufloesung";
export type Rolle = "lehrkraft" | "spieler" | "zuschauer";

export type Zustand = {
  typ: "zustand";
  du: string;
  rolle: Rolle;
  phase: Phase;
  runde: number;
  runden: number;
  kanal: KanalId | null;
  kanaele: KanalId[];
  anzahl: number;
  /** Nur Lehrkraft. */
  namen?: { key: string; name: string; abgegeben: boolean; da: boolean }[];
  abgegeben?: number;
  umlauf?: UmlaufEintrag[];
  /** Nur Spieler·innen in einer Runde. */
  eintrag?: EintragSicht;
  hatAbgegeben?: boolean;
  meine?: { art: Art; inhalt: string };
  /** Nur Auflösung. */
  kette?: number;
  schritt?: number;
  ketten?: number;
  laenge?: number;
  eintraege?: EintragSicht[];
};

const FEHLER: Record<string, string> = {
  zu_wenig: "Zum Spielen braucht es mindestens zwei Personen, die mitmachen.",
  saetze: "Es gibt nicht genug passende Startsätze.",
  kanaele: "Wähle mindestens einen Kanal.",
  zu_schnell: "Langsam, ein Versuch pro Sekunde.",
};

const ABGELEHNT: Record<number, string> = {
  4004: "Diese Sitzung gibt es nicht. Prüfe den Code.",
  4001: "Dein Zugang ist abgelaufen. Tritt noch einmal mit dem Code bei.",
  4003: "Diese Sitzung ist schon beendet.",
};

export function useStillepostLive(zugang: LiveZugang | undefined | null) {
  const [zustand, setZustand] = useState<Zustand | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [abgelehnt, setAbgelehnt] = useState<string | null>(null);

  const pfad = zugang
    ? `/api/stillepost/${encodeURIComponent(zugang.code)}/ws${zugang.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}`
    : null;

  const { send, connected } = useLiveSocket(pfad, (n) => {
    if (n.typ === "zustand") { setZustand(n as Zustand); setMeldung(null); }
    else if (n.typ === "fehler") setMeldung(FEHLER[n.grund] ?? "Das hat nicht geklappt.");
  }, {
    onOpen: () => setAbgelehnt(null),
    onRejected: (code) => setAbgelehnt(ABGELEHNT[code] ?? "Der Raum hat dich nicht hereingelassen."),
  });

  const start = useCallback((saetze: string[], kanaele: KanalId[]) => { send({ typ: "start", saetze, kanaele }); }, [send]);
  const abgeben = useCallback((art: Art, inhalt: string | string[]) => { send({ typ: "abgabe", art, inhalt }); }, [send]);
  const weiter = useCallback(() => { send({ typ: "weiter" }); }, [send]);
  const zeige = useCallback((kette: number, schritt: number) => { send({ typ: "zeige", kette, schritt }); }, [send]);
  const entfernen = useCallback((kette: number, schritt: number) => { send({ typ: "entfernen", kette, schritt }); }, [send]);
  const neu = useCallback(() => { send({ typ: "neu" }); }, [send]);

  return {
    verbunden: connected, zustand: zugang ? zustand : null, meldung, abgelehnt,
    start, abgeben, weiter, zeige, entfernen, neu,
  };
}

export type StillepostLive = ReturnType<typeof useStillepostLive>;
