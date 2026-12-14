"use client";
/**
 * »In Scratch nachbauen«: aufklappbare Karte mit den Skripten je Figur und
 * einem Knopf, der das fertige Projekt als .sb3 herunterlädt (in Scratch:
 * Datei → Von deinem Computer laden).
 */
import { useState, type ReactNode } from "react";
import { sb3, type ProjektBau, type Skript } from "@/lib/spielalgo/scratch";
import { useSimMelden } from "@/hooks/useSimStand";
import { ScratchSkripte } from "./ScratchSkript";

export interface ScratchFigur { name: string; icon: string; skripte: Skript[]; text?: ReactNode }
export interface ScratchVariante { id: string; label: string; datei: string; figuren: ScratchFigur[]; bauen: () => ProjektBau; text?: ReactNode }

function speichern(name: string, daten: Uint8Array) {
  const url = URL.createObjectURL(new Blob([daten as BlobPart], { type: "application/x.scratch.sb3" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function ScratchKasten({ varianten, erklaerung }: { varianten: ScratchVariante[]; erklaerung: ReactNode }) {
  const [vNr, setVNr] = useState(0);
  const [fNr, setFNr] = useState(0);
  const [fehler, setFehler] = useState("");
  const melden = useSimMelden();
  const v = varianten[Math.min(vNr, varianten.length - 1)];
  const f = v.figuren[Math.min(fNr, v.figuren.length - 1)];
  const laden = () => {
    try {
      speichern(v.datei, sb3(v.bauen()));
      setFehler("");
      melden.erkundet(`Scratch-Projekt geladen: ${v.datei}`);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Das Projekt ließ sich nicht bauen.");
    }
  };
  const chip = (an: boolean) => `px-2 py-1 rounded-md text-xs font-bold border ${an ? "bg-accent text-accent-fg border-accent" : "border-line bg-surface text-muted hover:text-fg"}`;
  return (
    <details className="card group text-sm" data-scratch-kasten>
      <summary className="cursor-pointer select-none px-4 py-2.5 font-bold flex items-center gap-2 list-none [&::-webkit-details-marker]:hidden">
        <span className="transition-transform group-open:rotate-90">▶</span>
        🐱 In Scratch nachbauen: Minimalbeispiel
        <span className="font-normal text-muted text-xs ml-auto hidden sm:inline">Skripte ansehen, fertiges Projekt herunterladen</span>
      </summary>
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-4 px-4 pb-4">
        <div className="flex flex-col gap-2 min-w-0">
          {varianten.length > 1 && (
            <div className="flex flex-wrap gap-1" aria-label="Variante">
              {varianten.map((x, i) => <button key={x.id} aria-pressed={i === vNr} onClick={() => { setVNr(i); setFNr(0); }} className={chip(i === vNr)}>{x.label}</button>)}
            </div>
          )}
          <div className="flex flex-wrap gap-1" aria-label="Figur">
            {v.figuren.map((x, i) => <button key={x.name} aria-pressed={i === fNr} onClick={() => setFNr(i)} className={chip(i === fNr)}>{x.icon} {x.name}</button>)}
          </div>
          {f.text && <p className="text-xs text-muted">{f.text}</p>}
          <ScratchSkripte skripte={f.skripte} />
        </div>
        <div className="flex flex-col gap-3 min-w-0 leading-relaxed">
          {v.text}
          {erklaerung}
          <div className="rounded-xl border border-line bg-page p-3 flex flex-col gap-2">
            <button className="btn-primary px-3 py-1.5 text-sm self-start" onClick={laden} data-scratch-laden>⬇ {v.datei} herunterladen</button>
            <p className="text-xs text-muted">In Scratch: Datei → »Von deinem Computer laden«. Alle Figuren, Kostüme und Skripte sind schon drin, die Grafik ist hier gemalt. Grüne Flagge, dann Pfeiltasten.</p>
            {fehler && <p className="text-xs text-bad">{fehler}</p>}
          </div>
        </div>
      </div>
    </details>
  );
}
