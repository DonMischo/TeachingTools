"use client";
/** Gemeinsamer Rahmen der Hacking-Spiele: Kopf, Anleitung, Ergebnis. */
import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Spiel } from "@/lib/hacking/spiele";
import "./hacking.css";

export type SpielProps = {
  farbe: string;
  /** Runde zu Ende: Punkte (0 = nicht geschafft) und eine Zeile für den Verlauf */
  onEnde: (punkte: number, text: string) => void;
  onNochmal: () => void;
  onZurueck: () => void;
};

export type Erg = { ok: boolean; punkte: number; text: string };

/** Meldet das Ende einer Runde genau einmal. */
export function useEnde(onEnde: SpielProps["onEnde"]) {
  const [erg, setErg] = useState<Erg | null>(null);
  const fertig = useRef(false);
  const melde = useCallback((ok: boolean, punkte: number, text: string) => {
    if (fertig.current) return;
    fertig.current = true;
    setErg({ ok, punkte, text });
    onEnde(ok ? punkte : 0, text);
  }, [onEnde]);
  return { erg, melde };
}

export const farbStil = (farbe: string): CSSProperties => ({ ["--hx" as string]: farbe });

export function Konsole({ spiel, onZurueck, zurueckText = "← Zurück ins Netz", children }: { spiel: Spiel; onZurueck: () => void; zurueckText?: string; children: ReactNode }) {
  return (
    <section className="hx-welt hx-scan p-4 sm:p-6 flex flex-col gap-4" style={farbStil(spiel.farbe)} aria-label={spiel.titel}>
      <div className="flex items-start gap-3 flex-wrap">
        <button className="hx-btn" onClick={onZurueck}>{zurueckText}</button>
        <div className="min-w-0">
          <h2 className="text-xl font-black hx-glow hx-mono uppercase">{spiel.icon} {spiel.titel}</h2>
          <p className="text-xs hx-mono opacity-70">Nach dem Vorbild: {spiel.vorbild} · eigene Regeln</p>
        </div>
      </div>
      <p className="text-sm max-w-3xl opacity-85">{spiel.anleitung}</p>
      {children}
    </section>
  );
}

export function Ergebnis({ erg, onNochmal, onZurueck, extra }: { erg: Erg; onNochmal: () => void; onZurueck: () => void; extra?: ReactNode }) {
  return (
    <div className="hx-box p-4 flex flex-col gap-3" role="status" style={erg.ok ? undefined : { ["--hx" as string]: "#ff3b5c" }}>
      <div className="hx-mono font-black text-lg hx-glow uppercase">{erg.ok ? "▣ Zugriff gewährt" : "▢ Verbindung getrennt"}</div>
      <p className="text-sm">{erg.text}</p>
      {erg.ok && <p className="hx-mono text-2xl font-black text-white">{erg.punkte} <span className="text-sm opacity-70">Punkte</span></p>}
      {extra}
      <div className="flex gap-2 flex-wrap">
        <button className="hx-btn" onClick={onNochmal}>↻ Neue Runde</button>
        <button className="hx-btn" onClick={onZurueck}>Zurück ins Netz</button>
      </div>
    </div>
  );
}
