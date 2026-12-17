"use client";
/**
 * Funktionen und Koordinatensystem — ein Werkzeug, zwei Reiter:
 *   Graphen          — Term, Wertetabelle und Graph (Funktionen.tsx)
 *   Koordinaten-Lauf — Punkte setzen im Jump'n'Run (koordinaten/KoordinatenLauf.tsx)
 *
 * TaskCrawler-Stationen benutzen weiter Funktionen.tsx direkt.
 */
import { useState, type ReactNode } from "react";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import Funktionen from "./Funktionen";
import KoordinatenLauf from "@/components/koordinaten/KoordinatenLauf";
import { MatheStandGeben } from "@/components/mathe/MatheStand";
import type { MausZugang } from "@/lib/api";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";

type Reiter = "graphen" | "lauf";
export const REITER: { id: Reiter; label: string }[] = [
  { id: "graphen", label: "📈 Graphen" },
  { id: "lauf", label: "🏃 Koordinaten-Lauf" },
];

const chip = (an: boolean) =>
  `px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${an ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`;

export default function FunktionenWerkzeug({ action, vorgabe, speicherSchluessel, zugang }: {
  action?: ReactNode; vorgabe?: Vorgabe; speicherSchluessel?: string; zugang?: MausZugang;
}) {
  const fest = wahl(vorgabe, "reiter", REITER.map(r => r.id));
  const [reiter, setReiter] = useState<Reiter>(fest ?? "graphen");
  // Ein Klick auf den Reiter »Koordinaten-Lauf« führt immer zur Weltkarte.
  const [zurKarte, setZurKarte] = useState(0);
  useLexiOrt(reiter); // Lexis Rundgänge (src/module/funktionen/lexi.json)

  return (
    <MatheStandGeben slug="funktionen" aktuell={REITER.find(r => r.id === reiter)!.label} zugang={zugang}>
    <div className="flex flex-col w-full">
      <div className="flex flex-col gap-4 px-6 pt-6 max-w-seite mx-auto w-full">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <h1 className="text-2xl font-black tracking-tight">📈 Funktionen und Koordinatensystem</h1>
          <div className="flex items-center gap-2">{action}</div>
        </div>
        {!fest && (
          <div className="inline-flex flex-wrap self-start rounded-xl border border-line p-1 bg-surface" role="tablist">
            {REITER.map(r => (
              <button key={r.id} type="button" role="tab" aria-selected={reiter === r.id}
                onClick={() => { setReiter(r.id); if (r.id === "lauf") setZurKarte(n => n + 1); }} className={chip(reiter === r.id)}>{r.label}</button>
            ))}
          </div>
        )}
      </div>
      {reiter === "graphen"
        ? <Funktionen kopf={false} vorgabe={vorgabe} />
        : <div className="p-6 max-w-seite mx-auto w-full"><KoordinatenLauf speicherSchluessel={speicherSchluessel} zurKarte={zurKarte} /></div>}
    </div>
    </MatheStandGeben>
  );
}
