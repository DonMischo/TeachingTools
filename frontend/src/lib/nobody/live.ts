"use client";
/** Verbindung zum Raum `/api/nobody/{code}/ws` (api/routers/nobody.py). Der Server führt alles; hier wird nur angezeigt. */
import { useCallback, useState } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";

export type Phase = "lobby" | "laeuft" | "pause" | "ende";
export type ZellId = "licht" | "dunkel" | "m1" | "m2" | "m3" | "still" | "links" | "rechts";

/** Ein Faden am Punkt: leuchtet, wenn eine verbundene Zelle feuert. `hell`: 1 schwach, 2 mittel, 3 Gewohnheit. */
export type Faden = { an: boolean; still: boolean; hell: 1 | 2 | 3 };
export type MeineZelle = {
  faeden: Faden[]; pause: boolean; gesperrt: boolean; funken: number; haelt: boolean;
  /** wie oft schon gefeuert */ n: number;
  /** erst am Ende */ war?: ZellId; spiegel?: boolean;
};
export type Ich = {
  typ: "ich"; phase: Phase; rest: number; spieler: number; wurm: number | null; zellen: MeineZelle[];
  gold?: number; schmerz?: number; ueberlast?: boolean; frage?: boolean; lichter?: number;
};
export type WurmBild = {
  x: number; y: number; k: number; lx: number; ly: number;
  /** Sekunden je erreichtem Licht */ zeiten: number[]; schmerz: number; ueberlast: boolean;
};
export type Buehne = { typ: "buehne"; phase: Phase; rest: number; spieler: number; ziel: number; wuermer: WurmBild[] };
export type Person = {
  key: string; name: string; da: boolean; stumm: boolean; ersetzt: boolean; zellen: { wurm: number; zelle: ZellId }[];
};
export type NetzDaten = { spiegel: boolean; verbindungen: { von: ZellId | "welt"; nach: ZellId; still: boolean; staerke: number }[] };
export type Leitung = { typ: "leitung"; leute: Person[]; netze: NetzDaten[] };

/** Die Muskeln heißen im Netz fest »links« und »rechts«; bei gespiegelten Würmern ziehen sie zur anderen Seite. */
export function zellName(id: ZellId, spiegel: boolean): string {
  switch (id) {
    case "licht": return "Auge für hell";
    case "dunkel": return "Auge für dunkel";
    case "still": return "stille Zelle";
    case "links": return spiegel ? "Muskel rechts" : "Muskel links";
    case "rechts": return spiegel ? "Muskel links" : "Muskel rechts";
    default: return `Mitte ${id.slice(1)}`;
  }
}

/** So viele Würmer entstehen bei `n` Leuten (wie `verteilen` im Server). */
export const wurmZahl = (n: number) => Math.min(6, Math.max(1, Math.ceil(n / 8)));

export const uhr = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const ABGELEHNT: Record<number, string> = {
  4004: "Diese Sitzung gibt es nicht. Prüfe den Code.",
  4001: "Dein Zugang ist abgelaufen. Tritt noch einmal mit dem Code bei.",
  4003: "Diese Sitzung ist schon beendet.",
};

export function useNobodyLive(zugang: { code: string; token?: string | null } | undefined) {
  const [ich, setIch] = useState<Ich | null>(null);
  const [buehne, setBuehne] = useState<Buehne | null>(null);
  const [leitung, setLeitung] = useState<Leitung | null>(null);
  const [abgelehnt, setAbgelehnt] = useState<string | null>(null);
  const pfad = zugang
    ? `/api/nobody/${encodeURIComponent(zugang.code)}/ws${zugang.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}`
    : null;
  const { send, connected } = useLiveSocket(pfad, (n: Ich | Buehne | Leitung) => {
    if (n?.typ === "ich") setIch(n);
    else if (n?.typ === "buehne") setBuehne(n);
    else if (n?.typ === "leitung") setLeitung(n);
  }, {
    onOpen: () => setAbgelehnt(null),
    onRejected: c => setAbgelehnt(ABGELEHNT[c] ?? "Der Raum hat dich nicht hereingelassen."),
  });
  const sende = useCallback((typ: string, mehr: Record<string, unknown> = {}) => { send({ typ, ...mehr }); }, [send]);
  return { ich: pfad ? ich : null, buehne: pfad ? buehne : null, leitung, verbunden: connected, abgelehnt, sende };
}
export type NobodyLive = ReturnType<typeof useNobodyLive>;
