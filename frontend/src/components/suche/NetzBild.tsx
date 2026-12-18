"use client";
/** Das Netz als Bild: Punkte sind Seiten, Linien sind Links. Farben per style (SVG-Attribute verstehen kein var()). */
import { useMemo } from "react";
import { BREITE, HOEHE, platziere } from "@/lib/suche/layout";
import { SEITEN } from "@/lib/suche/netz";

export type Zustand = "unbekannt" | "entdeckt" | "besucht";

export default function NetzBild({ zustand, aktuell }: { zustand: (id: string) => Zustand; aktuell?: string | null }) {
  const ort = useMemo(() => platziere(SEITEN), []);
  return (
    <svg viewBox={`0 0 ${BREITE} ${HOEHE}`} className="w-full h-auto card" role="img"
      aria-label="Das Netz: Punkte sind Seiten, Linien sind Links, die der Crawler folgt">
      {SEITEN.flatMap(s => s.links.map(l => {
        const a = ort.get(s.id)!, b = ort.get(l)!;
        const bekannt = zustand(s.id) === "besucht";
        return <line key={`${s.id}>${l}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
          style={{ stroke: bekannt ? "var(--accent)" : "var(--border)", strokeWidth: bekannt ? 1.4 : 0.8, opacity: bekannt ? 0.9 : 0.6 }} />;
      }))}
      {SEITEN.map(s => {
        const { x, y } = ort.get(s.id)!;
        const z = zustand(s.id);
        const jetzt = aktuell === s.id;
        return (
          <g key={s.id}>
            <title>{s.titel}</title>
            <circle cx={x} cy={y} r={jetzt ? 11 : 8}
              style={{
                fill: z === "besucht" ? "var(--accent)" : "var(--surface)",
                stroke: z === "unbekannt" ? "var(--border)" : "var(--accent)",
                strokeWidth: z === "entdeckt" ? 3 : 1.6,
                strokeDasharray: z === "unbekannt" ? "3 2" : undefined,
              }} />
            {s.anzeige && <text x={x} y={y + 3} textAnchor="middle" fontSize="9" fontWeight="900" style={{ fill: "var(--text)" }}>€</text>}
          </g>
        );
      })}
    </svg>
  );
}
