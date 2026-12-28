"use client";
/** Verbindung zum Raum `/api/satt/{code}/ws` (api/routers/satt.py). Der Server rechnet den Wald; hier wird nur angezeigt. */
import { useCallback, useState } from "react";
import { useLiveSocket } from "@/hooks/useLiveSocket";

export const ARTEN = ["gras", "brombeere", "buche", "maus", "hase", "reh", "fuchs", "luchs"] as const;
export type Art = (typeof ARTEN)[number];
export type Phase = "lobby" | "wahl" | "druck" | "wette" | "ende";
export type Runde = "wald" | "fehlt" | "duerre";
export type Stufe = 1 | 2 | 3;

/** `mit`: mit Artikel, `wen`: im Akkusativ, `mehr`: Mehrzahl mit Artikel. */
export const ART: Record<Art, { name: string; mit: string; wen: string; mehr: string; stufe: Stufe; frisst?: readonly [Art, Art] }> = {
  gras: { name: "Gras", mit: "das Gras", wen: "das Gras", mehr: "das Gras", stufe: 1 },
  brombeere: { name: "Brombeere", mit: "die Brombeere", wen: "die Brombeere", mehr: "die Brombeeren", stufe: 1 },
  buche: { name: "Buche", mit: "die Buche", wen: "die Buche", mehr: "die Buchen", stufe: 1 },
  maus: { name: "Maus", mit: "die Maus", wen: "die Maus", mehr: "die Mäuse", stufe: 2, frisst: ["gras", "buche"] },
  hase: { name: "Hase", mit: "der Hase", wen: "den Hasen", mehr: "die Hasen", stufe: 2, frisst: ["gras", "brombeere"] },
  reh: { name: "Reh", mit: "das Reh", wen: "das Reh", mehr: "die Rehe", stufe: 2, frisst: ["brombeere", "buche"] },
  fuchs: { name: "Fuchs", mit: "der Fuchs", wen: "den Fuchs", mehr: "die Füchse", stufe: 3, frisst: ["maus", "hase"] },
  luchs: { name: "Luchs", mit: "der Luchs", wen: "den Luchs", mehr: "die Luchse", stufe: 3, frisst: ["reh", "hase"] },
};
export const gross = (s: string) => s[0].toUpperCase() + s.slice(1);
export const STUFE: Record<Stufe, string> = { 1: "Pflanzen", 2: "Pflanzenfresser", 3: "Raubtiere" };

export type Stand = Record<Art, number>;
export type WaldBild = { stand: Stand; pilze: number; duerre: boolean };
type Kopf = { phase: Phase; pause: boolean; rest: number; spieler: number; jahre: number; jahr: number; runde: Runde; raus: Art | null };
export type Wesen = {
  art: Art | "pilz"; wert: number; vorher: number; wahl: number | null; lieber: number;
  /** Anteil, den im letzten Jahr jemand gefressen hat */ geholt: number; satt: number; wurzel: number;
  nahrung: { art: Art; wert: number }[];
  /** was man bis eben war, wenn es sich gerade geändert hat */ war: Art | "pilz" | null;
  wette: Art | null; verlauf?: [Art | "pilz", number][]; antwort?: Art | null;
};
export type Ich = Kopf & { typ: "ich"; ich: Wesen | null };
export type Rueckblick = {
  verlauf: Stand[]; /** derselbe Wald ab der Wende, ohne Dürre oder mit der fehlenden Art */ ohne: Stand[] | null; fluss: { von: Art; nach: Art; menge: number }[]; zuwachs: [number, number, number];
  wetten: Partial<Record<Art, number>>; antwort: Art | null; wende: number | null; duerre: [number, number] | null;
};
export type Buehne = Kopf & { typ: "buehne"; wald: WaldBild | null; fertig: number; von: number; rueckblick?: Rueckblick };

const ABGELEHNT: Record<number, string> = {
  4004: "Diese Sitzung gibt es nicht. Prüfe den Code.",
  4001: "Dein Zugang ist abgelaufen. Tritt noch einmal mit dem Code bei.",
  4003: "Diese Sitzung ist schon beendet.",
};

export function useSattLive(zugang: { code: string; token?: string | null } | undefined) {
  const [ich, setIch] = useState<Ich | null>(null);
  const [buehne, setBuehne] = useState<Buehne | null>(null);
  const [abgelehnt, setAbgelehnt] = useState<string | null>(null);
  const pfad = zugang
    ? `/api/satt/${encodeURIComponent(zugang.code)}/ws${zugang.token ? `?guest_token=${encodeURIComponent(zugang.token)}` : ""}`
    : null;
  const { send, connected } = useLiveSocket(pfad, (n: Ich | Buehne) => {
    if (n?.typ === "ich") setIch(n);
    else if (n?.typ === "buehne") setBuehne(n);
  }, {
    onOpen: () => setAbgelehnt(null),
    onRejected: c => setAbgelehnt(ABGELEHNT[c] ?? "Der Raum hat dich nicht hereingelassen."),
  });
  const sende = useCallback((typ: string, mehr: Record<string, unknown> = {}) => { send({ typ, ...mehr }); }, [send]);
  return { ich: pfad ? ich : null, buehne: pfad ? buehne : null, verbunden: connected, abgelehnt, sende };
}
export type SattLive = ReturnType<typeof useSattLive>;
