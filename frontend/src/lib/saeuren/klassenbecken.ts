"use client";
/**
 * »Das blinde Becken« mit der Klasse: Verbindung zum Raum `/api/saeuren/{code}/ws` (api/routers/saeuren_live.py)
 * und alles, was die Geräte aus der Liste der Ereignisse selbst ausrechnen. Der Server kennt keinen pH-Wert.
 */
import { useCallback, useRef, useState } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";
import { beckenPH, FAELLE, FENSTER, imFenster, zufallsfall, type Dosis, type Fall } from "./becken";
import type { IndikatorId } from "./indikatoren";

export type Ereignis = (Dosis & { art: "dosis"; von: string }) | { art: "schieber" };
export type Zustand = {
  typ: "zustand"; leitung: boolean; fall: string | null; runde: number;
  /** verbundene Mitspielende ohne Lehrkraft */ spieler: number;
  /** eigener Platz in der Reihe (null: noch keiner) */ platz: number | null; plaetze: number;
  /** Name der Person an der Pumpe */ pumpe: string | null; ichPumpe: boolean;
  ereignisse: Ereignis[]; stimmen: number; meineStimme: boolean;
};

/** Der Fall zur Kennung vom Server; unbekannte Kennungen ergeben keinen Fall. */
export function fallAus(id: string | null): Fall | null {
  if (!id) return null;
  const saat = /^zufall-(\d{1,6})$/.exec(id);
  return saat ? zufallsfall(Number(saat[1])) : FAELLE.find(f => f.id === id) ?? null;
}

export type Auswertung = { dosen: Dosis[]; ph: number; fehl: number; offen: boolean; abgewiesen: "sauer" | "basisch" | null };

/** Spielt die Ereignisse nach. Sobald der Schieber zu Recht aufgeht, zählt nichts mehr. */
export function auswerten(fall: Fall, ereignisse: readonly Ereignis[]): Auswertung {
  const dosen: Dosis[] = [];
  let fehl = 0, ph = beckenPH(fall), abgewiesen: Auswertung["abgewiesen"] = null;
  for (const e of ereignisse) {
    if (e.art === "dosis") {
      dosen.push({ stoff: e.stoff, liter: e.liter });
      ph = beckenPH(fall, dosen);
      abgewiesen = null;
    } else if (imFenster(ph)) return { dosen, ph, fehl, offen: true, abgewiesen: null };
    else { fehl++; abgewiesen = ph < FENSTER[0] ? "sauer" : "basisch"; }
  }
  return { dosen, ph, fehl, offen: false, abgewiesen };
}

/** Jede Person hat einen Indikator. Sind es weniger Leute als Indikatoren, bekommen manche zwei. */
export function meineIndikatoren(fall: Fall, platz: number, plaetze: number): IndikatorId[] {
  const n = fall.indikatoren.length;
  return plaetze >= n ? [fall.indikatoren[platz % n]] : fall.indikatoren.filter((_, i) => i % plaetze === platz);
}

/** Wie viele Personen durch welchen Indikator schauen */
export const verteilung = (fall: Fall, plaetze: number) =>
  fall.indikatoren.map(id => ({ id, n: Array.from({ length: plaetze }, (_, p) => meineIndikatoren(fall, p, plaetze)).filter(l => l.includes(id)).length }));

export const noetig = (spieler: number) => Math.floor(spieler / 2) + 1;

const ABGELEHNT: Record<number, string> = {
  4004: "Diese Sitzung gibt es nicht. Prüfe den Code.",
  4001: "Dein Zugang ist abgelaufen. Tritt noch einmal mit dem Code bei.",
  4003: "Diese Sitzung ist schon beendet.",
};

/** `onGeschafft` kommt genau einmal, wenn die Runde aufgeht, während dieses Gerät dabei ist. */
export function useKlassenbecken(zugang: { code: string; token?: string | null } | undefined, onGeschafft: (fall: Fall, a: Auswertung) => void) {
  const [zustand, setZustand] = useState<Zustand | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const offeneRunde = useRef<number | null>(null);
  const pfad = zugang ? `/api/saeuren/${zugang.code}/ws${zugang.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}` : null;
  const { send, connected } = useLiveSocket(pfad, (n: Zustand) => {
    if (n?.typ !== "zustand") return;
    setZustand(n);
    const fall = fallAus(n.fall);
    if (!fall) { offeneRunde.current = null; return; }
    const a = auswerten(fall, n.ereignisse);
    if (!a.offen) offeneRunde.current = n.runde;
    else if (offeneRunde.current === n.runde) {
      offeneRunde.current = null;
      if (!n.leitung) onGeschafft(fall, a);
    }
  }, { onOpen: () => setFehler(null), onRejected: c => setFehler(ABGELEHNT[c] ?? "Die Verbindung wurde abgelehnt.") });
  const sende = useCallback((n: { typ: string; [k: string]: unknown }) => { send(n); }, [send]);
  return { zustand: pfad ? zustand : null, verbunden: connected, fehler, sende };
}
export type Klassenbecken = ReturnType<typeof useKlassenbecken>;
