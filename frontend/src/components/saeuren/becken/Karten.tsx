"use client";
/** Die Fälle zur Auswahl, dazu das Überraschungsbecken. */
import type { ReactNode } from "react";
import { FAELLE, zufallsfall, type Fall } from "@/lib/saeuren/becken";
import { INDIKATOREN } from "@/lib/saeuren/indikatoren";

export function Karten({ onWahl, unten, gesperrt = false }: {
  onWahl: (f: Fall) => void; /** letzte Zeile je Karte, etwa der Bestwert */ unten?: (key: string) => ReactNode; gesperrt?: boolean;
}) {
  const karte = "card p-4 flex flex-col items-start gap-2 text-left transition enabled:hover:bg-surface-hover enabled:hover:-translate-y-0.5 disabled:opacity-60";
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {FAELLE.map(f => (
        <button key={f.id} type="button" disabled={gesperrt} className={karte} onClick={() => onWahl(f)}>
          <span aria-hidden className="text-3xl">{f.icon}</span>
          <span className="font-extrabold">{f.titel}</span>
          <span className="text-sm text-muted">{f.text}</span>
          <span className="text-xs text-muted">Indikatoren: {f.indikatoren.map(i => INDIKATOREN[i].name).join(", ")}</span>
          {unten?.(f.id)}
        </button>
      ))}
      <button type="button" disabled={gesperrt} className={`${karte} border-accent`} onClick={() => onWahl(zufallsfall(1 + Math.floor(Math.random() * 100000)))}>
        <span aria-hidden className="text-3xl">🎲</span>
        <span className="font-extrabold">Überraschungsbecken</span>
        <span className="text-sm text-muted">Jedes Mal ein anderes Becken. Vielleicht Säure, vielleicht Lauge.</span>
        {unten?.("zufall")}
      </button>
    </div>
  );
}
