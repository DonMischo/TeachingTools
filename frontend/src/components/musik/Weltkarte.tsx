"use client";
/** Weltkarte mit einem Punkt je Eintrag. Die Punkte sind eine Zugabe für Maus und Finger: Dieselben Einträge stehen als Liste daneben. */
import { KARTE_B, KARTE_H, LAND, punkt } from "@/lib/musik/karte";

export type Punkt = { id: string; name: string; lat: number; lon: number; an: boolean };
export function Weltkarte({ punkte, waehle, className = "" }: { punkte: Punkt[]; waehle?: (id: string) => void; className?: string }) {
  return (
    <svg viewBox={`0 0 ${KARTE_B} ${KARTE_H}`} className={`block w-full ${className}`} aria-hidden>
      <path d={LAND} style={{ fill: "var(--border)" }} opacity={0.55} />
      {[...punkte].sort((a, b) => +a.an - +b.an).map(p => {
        const [x, y] = punkt(p.lon, p.lat);
        return (
          <g key={p.id} onClick={p.an && waehle ? () => waehle(p.id) : undefined} className={p.an && waehle ? "group cursor-pointer" : ""}>
            <title>{p.name}</title>
            {p.an && waehle && <circle cx={x} cy={y} r={14} fill="transparent" />}
            <circle cx={x} cy={y} r={p.an ? 5.5 : 2.5} className="transition-[r] group-hover:[r:9px]"
              style={{ fill: p.an ? "var(--accent)" : "var(--text-muted)", stroke: "var(--surface)", strokeWidth: p.an ? 1.5 : 0 }} opacity={p.an ? 1 : 0.5} />
          </g>
        );
      })}
    </svg>
  );
}
