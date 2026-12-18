"use client";
/**
 * Verbindung zum Live-Raum »Teufel gegen Engel« (`/api/hoellenpost/{code}/ws`). Der Server kennt keinen Inhalt:
 * Er schickt nur Kennungen und Zählungen, die Texte kommen aus den Daten der Sim. Der Server schickt immer den ganzen Zustand.
 */
import { useCallback, useState } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import { drama, fall as fallMit, restDrama } from "./regeln";
import type { RettungId, TrickId } from "./typen";

export type LiveZugang = { code: string; token?: string | null };

export type Phase = "lobby" | "stoeren" | "retten" | "ergebnis" | "regeln" | "plakat";
export type Rolle = "leitung" | "teufel" | "engel" | "zuschauer";
export type Team = "teufel" | "engel";

/** Ein beendeter Fall: die Kennungen und wie viele Stimmen jede Option bekam. */
export type Runde = {
  fall: string;
  trick: string;
  rettung: string;
  stimmenTrick: Record<string, number>;
  stimmenRettung: Record<string, number>;
};

export type Zustand = {
  typ: "zustand";
  du: string;
  phase: Phase;
  rolle: Rolle;
  teams: Record<Team, number>;
  verlauf: Runde[];
  /** Nur in stoeren, retten und ergebnis. */
  fall?: string;
  optionen?: string[];
  trick?: string | null;
  rettung?: string | null;
  meineStimme?: string | null;
  /** Nur in stoeren und retten: wie viele des abstimmenden Teams schon gewählt haben. */
  abgestimmt?: { n: number; von: number };
  /** Nur Leitung: laufende Zählung der Stimmen. */
  zaehlung?: Record<string, number>;
  /** Nur Leitung: Namen, Team und ob schon gewählt wurde (nie, was gewählt wurde). */
  spieler?: { key: string; name: string; team: Team; da: boolean; gestimmt: boolean }[];
  /** Nur in regeln und plakat. */
  regeln?: { optionen: string[]; meine: string[]; gestimmt: number; von: number; ergebnis?: { id: string; n: number }[] | null };
};

const FEHLER: Record<string, string> = {
  zu_wenig: "Beide Teams brauchen mindestens eine Person. Tauscht oder wartet, bis alle da sind.",
  ungueltig: "Dieser Fall lässt sich nicht starten.",
};

const ABGELEHNT: Record<number, string> = {
  4004: "Diese Sitzung gibt es nicht. Prüfe den Code.",
  4001: "Dein Zugang ist abgelaufen. Tritt noch einmal mit dem Code bei.",
  4003: "Diese Sitzung ist schon beendet.",
};

export function useHoellenLive(zugang: LiveZugang | undefined | null) {
  const [zustand, setZustand] = useState<Zustand | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [abgelehnt, setAbgelehnt] = useState<string | null>(null);

  const pfad = zugang
    ? `/api/hoellenpost/${encodeURIComponent(zugang.code)}/ws${zugang.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}`
    : null;

  const { send, connected } = useLiveSocket(pfad, (n) => {
    if (n.typ === "zustand") { setZustand(n as Zustand); setMeldung(null); }
    else if (n.typ === "fehler") setMeldung(FEHLER[n.grund] ?? "Das hat nicht geklappt.");
  }, {
    onOpen: () => setAbgelehnt(null),
    onRejected: (code) => setAbgelehnt(ABGELEHNT[code] ?? "Der Raum hat dich nicht hereingelassen."),
  });

  const start = useCallback((fall: string, stoerungen: string[], rettungen: string[]) => { send({ typ: "start", fall, stoerungen, rettungen }); }, [send]);
  const stimme = useCallback((wahl: string) => { send({ typ: "stimme", wahl }); }, [send]);
  const weiter = useCallback(() => { send({ typ: "weiter" }); }, [send]);
  const tauschen = useCallback(() => { send({ typ: "tauschen" }); }, [send]);
  const regeln = useCallback((optionen: string[]) => { send({ typ: "regeln", optionen }); }, [send]);
  const regelstimme = useCallback((wahl: string[]) => { send({ typ: "regelstimme", wahl }); }, [send]);
  const neu = useCallback(() => { send({ typ: "neu" }); }, [send]);

  return {
    verbunden: connected, zustand: zugang ? zustand : null, meldung, abgelehnt,
    start, stimme, weiter, tauschen, regeln, regelstimme, neu,
  };
}

export type HoellenLive = ReturnType<typeof useHoellenLive>;

export type Punkte = { teufel: number; engel: number };

/** Punkte einer Runde: Der Teufel bekommt das Drama seines Tricks, der Engel das, was er davon wegnimmt. Unbekannte Kennungen zählen 0. */
export function punkteRunde(r: Pick<Runde, "fall" | "trick" | "rettung">): Punkte {
  const f = fallMit(r.fall);
  if (!f) return { teufel: 0, engel: 0 };
  const d = drama(f, r.trick as TrickId);
  const rest = restDrama(f, r.trick as TrickId, r.rettung as RettungId);
  return { teufel: d, engel: Math.max(0, d - rest) };
}

/** Der laufende Spielstand beider Teams aus dem Verlauf. */
export function punkte(verlauf: Pick<Runde, "fall" | "trick" | "rettung">[]): Punkte {
  return verlauf.reduce<Punkte>((s, r) => {
    const p = punkteRunde(r);
    return { teufel: s.teufel + p.teufel, engel: s.engel + p.engel };
  }, { teufel: 0, engel: 0 });
}
