"use client";
/**
 * Binär-Rechner: acht Bits umschalten, den Dezimalwert ablesen.
 *
 * Kein eigenes Werkzeug mehr, sondern ein Hilfsmittel: als Popup in den Sims,
 * die mit Binärzahlen arbeiten (`BinaerrechnerKnopf` in Stellenwerttafeln,
 * Schichtenmodell, Bildformate), eingebettet in den Schichtenmodell-Missionen
 * und als Werkzeug in TaskCrawler-Stationen. Gestaltet mit den TT-Tokens.
 */
import { useEffect, useState } from "react";
import { zahl, type Vorgabe } from "@/lib/vorgabe";
import { Schublade } from "@/components/sitzung/Schublade";

const POWERS = [128, 64, 32, 16, 8, 4, 2, 1];

/**
 * `vorgabe` (TaskCrawler-Station): `{ zahl: 0–255 }` stellt die Bits auf diese Zahl
 * (umschaltbar bleiben sie).
 * `ziel`, `zielText`: Zielzahl mit Rückmeldung (Schichtenmodell-Missionen);
 * `onBits` meldet die Bits nach außen.
 */
export default function Binaerrechner({ vorgabe, ziel, zielText, onBits }: {
  vorgabe?: Vorgabe;
  ziel?: number;
  zielText?: string;
  onBits?: (bits: number[]) => void;
}) {
  const startzahl = zahl(vorgabe, "zahl");
  const [bits, setBits] = useState<number[]>(() => {
    const n = startzahl === undefined ? 0 : Math.max(0, Math.min(255, Math.round(startzahl)));
    return Array.from({ length: 8 }, (_, i) => (n >> (7 - i)) & 1);
  });

  const sum = bits.reduce((acc, b, i) => acc + b * POWERS[i], 0);
  const parts = bits.map((b, i) => (b ? POWERS[i] : null)).filter((v): v is number => v !== null);
  const toggle = (i: number) => setBits(prev => prev.map((b, j) => (j === i ? (b ? 0 : 1) : b)));

  useEffect(() => { onBits?.(bits); }, [bits, onBits]);

  return (
    <div className="card p-5 flex flex-col items-center gap-4">
      {ziel !== undefined && (
        <p className={`text-sm font-semibold ${sum === ziel ? "text-ok" : "text-fg"}`}>
          Ziel: {ziel}{zielText ? ` (${zielText})` : ""} ·{" "}
          {sum === ziel ? "✓ stimmt" : sum > ziel ? "zu groß" : `es fehlen ${ziel - sum}`}
        </p>
      )}

      <div className="flex justify-center gap-2 flex-wrap">
        {POWERS.map((p, i) => {
          const an = bits[i] === 1;
          return (
            <div key={i} className="flex flex-col items-center gap-1">
              <span className="text-xs text-muted tabular-nums">{p}</span>
              <button type="button" onClick={() => toggle(i)} aria-pressed={an}
                aria-label={`Bit ${7 - i} mit dem Stellenwert ${p}`}
                className={`w-12 h-16 rounded-xl border-2 font-mono text-2xl font-bold transition-colors
                  ${an ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface text-muted hover:border-accent"}`}>
                {bits[i]}
              </button>
              <span className="text-[10px] text-muted">Bit {7 - i}</span>
            </div>
          );
        })}
      </div>

      <p className="text-sm text-muted font-mono tabular-nums min-h-5">
        {parts.length ? `${parts.join(" + ")} = ${sum}` : " "}
      </p>

      <div className="flex items-baseline gap-3">
        <span className="text-sm text-muted">Dezimalwert</span>
        <span className="text-4xl font-black tabular-nums min-w-20 text-center" aria-live="polite">{sum}</span>
        <span className="text-sm text-muted font-mono">= {bits.join("")}₂</span>
      </div>

      <button type="button" className="btn-secondary text-sm" onClick={() => setBits(Array(8).fill(0))}>↺ Zurücksetzen</button>
      <p className="text-xs text-muted">Klick schaltet ein Bit um · 8 Bit = Zahlen von 0 bis 255</p>
    </div>
  );
}

/** Knopf für den Kopf einer Sim: öffnet den Binär-Rechner als Schublade, die Sim bleibt bedienbar. */
export function BinaerrechnerKnopf() {
  const [offen, setOffen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOffen(true)} title="Binär-Rechner: acht Bits, Dezimalwert mit Rechenweg"
        className="text-sm border border-line rounded-lg px-3 py-1.5 hover:border-accent">◈ Binär-Rechner</button>
      {offen && (
        <Schublade titel="◈ Binär-Rechner" onClose={() => setOffen(false)}>
          <p className="text-sm text-muted">Jedes Bit hat seinen Stellenwert — zusammen ergeben sie jede Zahl von 0 bis 255.</p>
          <Binaerrechner />
        </Schublade>
      )}
    </>
  );
}
