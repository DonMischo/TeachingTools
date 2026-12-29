"use client";
/**
 * Die Fehlerkurve: Übungsheft durchgezogen, Prüfung gestrichelt.
 * Gehen die beiden auseinander, wird auswendig gelernt.
 */
import { useState } from "react";

export type Kurvenpunkt = { d: number; uebung: number; pruefung: number };

const B = 320;
const H = 130;
const RAND = 6;

/** Höchstens `max` Punkte behalten: jeden zweiten weglassen, der letzte bleibt. */
export function duenneAus(v: Kurvenpunkt[], max = 240): Kurvenpunkt[] {
  return v.length <= max ? v : v.filter((_, i) => i % 2 === 0 || i === v.length - 1);
}

const zahl = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function Fehlerkurve({ verlauf }: { verlauf: Kurvenpunkt[] }) {
  const [stelle, setStelle] = useState<number | null>(null);
  const letzter = verlauf[verlauf.length - 1];
  const maxD = Math.max(20, letzter?.d ?? 0);
  const maxF = Math.max(1.2, ...verlauf.map(p => Math.max(p.uebung, p.pruefung)));
  const x = (d: number) => RAND + (d / maxD) * (B - 2 * RAND);
  const y = (f: number) => H - RAND - (f / maxF) * (H - 2 * RAND);
  const linie = (k: "uebung" | "pruefung") => verlauf.map((p, i) => `${i ? "L" : "M"}${x(p.d).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("");
  const p = stelle === null ? letzter : verlauf.reduce((a, b) => (Math.abs(b.d - stelle) < Math.abs(a.d - stelle) ? b : a), letzter);

  return (
    <figure className="flex flex-col gap-1.5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
        <b>📉 Fehler</b>
        <span className="text-muted">nach {p?.d ?? 0} Durchgängen</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${B} ${H}`} className="w-full rounded-lg border border-line bg-page" role="img"
        aria-label={p ? `Fehler im Übungsheft ${zahl(p.uebung)}, in der Prüfung ${zahl(p.pruefung)}` : "Noch kein Durchgang"}
        onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); setStelle(((e.clientX - r.left) / r.width) * maxD); }}
        onPointerLeave={() => setStelle(null)}
      >
        {[0.25, 0.5, 0.75].map(t => (
          <line key={t} x1={RAND} x2={B - RAND} y1={H * t} y2={H * t} style={{ stroke: "var(--border)" }} strokeWidth={0.5} opacity={0.5} />
        ))}
        <path d={linie("pruefung")} fill="none" style={{ stroke: "var(--info)" }} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" />
        <path d={linie("uebung")} fill="none" style={{ stroke: "var(--accent)" }} strokeWidth={2} strokeLinejoin="round" />
        {p && <>
          {stelle !== null && <line x1={x(p.d)} x2={x(p.d)} y1={RAND} y2={H - RAND} style={{ stroke: "var(--text-muted)" }} strokeWidth={0.8} />}
          <circle cx={x(p.d)} cy={y(p.pruefung)} r={3.5} style={{ fill: "var(--info)", stroke: "var(--bg)" }} strokeWidth={1.5} />
          <circle cx={x(p.d)} cy={y(p.uebung)} r={3.5} style={{ fill: "var(--accent)", stroke: "var(--bg)" }} strokeWidth={1.5} />
        </>}
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {([["Übungsheft", "var(--accent)", undefined, p?.uebung], ["Prüfung", "var(--info)", "5 3", p?.pruefung]] as const).map(([name, farbe, strich, wert]) => (
          <span key={name} className="inline-flex items-center gap-1.5">
            <svg width={22} height={6} aria-hidden><line x1={1} x2={21} y1={3} y2={3} style={{ stroke: farbe }} strokeWidth={2.5} strokeDasharray={strich} /></svg>
            {name} <b className="font-mono">{wert === undefined ? "–" : zahl(wert)}</b>
          </span>
        ))}
      </div>
    </figure>
  );
}
