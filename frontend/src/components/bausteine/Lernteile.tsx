"use client";
/** Kleine Teile für Lernblätter: Schieberegler mit Klartext und Frage mit begründeten Antworten. */
import { useState } from "react";

export function Regler({ name, wert, von, bis, schritt = 1, sagt, onChange, disabled }: { name: string; wert: number; von: number; bis: number; schritt?: number; sagt: string; onChange: (n: number) => void; disabled?: boolean }) {
  return <label className="flex flex-col gap-1 text-sm font-bold"><span className="flex justify-between gap-3"><span>{name}</span><span className="font-normal text-muted tabular-nums">{sagt}</span></span>
    <input type="range" aria-label={name} aria-valuetext={sagt} min={von} max={bis} step={schritt} value={wert} disabled={disabled} onChange={e => onChange(+e.target.value)} className="w-full accent-[var(--accent)]" /></label>;
}

export function Frage({ frage, antworten, onAntwort, erledigt }: { frage: string; antworten: { text: string; richtig?: boolean; weil: string }[]; onAntwort: (ok: boolean, text: string) => void; erledigt?: boolean }) {
  const [wahl, setWahl] = useState<number | null>(null), a = wahl === null ? null : antworten[wahl];
  return <div className="flex flex-col gap-2"><p className="font-bold">{frage}</p>
    {antworten.map((x, i) => <button key={x.text} type="button" disabled={!!a?.richtig} aria-pressed={wahl === i} onClick={() => { setWahl(i); onAntwort(!!x.richtig, x.text); }}
      className={`rounded-xl border px-3 py-2 text-left text-sm ${wahl === i ? (x.richtig ? "border-ok/40 bg-ok/10" : "border-bad/40 bg-bad/10") : "border-line bg-surface hover:bg-surface-hover"}`}>{wahl === i && (x.richtig ? "✓ " : "✗ ")}{x.text}</button>)}
    <p role="status" className={`text-sm ${a ? (a.richtig ? "text-ok" : "text-bad") : "text-muted"}`}>{a ? a.weil : erledigt ? "Diese Frage hast du schon einmal gelöst." : ""}</p></div>;
}
