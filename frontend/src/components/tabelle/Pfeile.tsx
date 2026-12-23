"use client";
/** Pfeile über dem Gitter: von der gelesenen Zelle zur Formelzelle, in Richtung des Datenflusses. */
import { useId } from "react";
import { leseBezug, type Adresse } from "@/lib/tabelle/adresse";
import { verweise, type Verweis } from "@/lib/tabelle/formel";
import type { Graph } from "@/lib/tabelle/graph";
import { KOPF, NUMMER, ZEILE, kasten } from "@/lib/tabelle/masse";

export type Quelle = { ziel: Adresse; formel: string; blass?: boolean };
type Farbe = "info" | "accent" | "bad";

const STRICH: Record<Farbe, string> = { info: "stroke-info", accent: "stroke-accent", bad: "stroke-bad" };
const FUELLUNG: Record<Farbe, string> = { info: "fill-info", accent: "fill-accent", bad: "fill-bad" };

export default function Pfeile({ breiten, zeilen, quellen, kreise, graph }: {
  breiten: number[]; zeilen: number; quellen: Quelle[]; kreise: Adresse[][]; graph: Graph;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const innen = (a: Adresse) => { const b = leseBezug(a)!; return b.spalte < breiten.length && b.zeile < zeilen; };
  // Ansatz am linken Rand: Zahlen stehen rechts und bleiben lesbar
  const ansatz = (von: Adresse, bis = von) => { const k = kasten(von, bis, breiten); return { x: k.x + 6, y: k.y + k.hoehe / 2 }; };
  const imSelbenKreis = (a: Adresse, b: Adresse) => kreise.some(g => g.includes(a) && g.includes(b));

  type Pfeil = { von: Adresse; bis: Adresse; ziel: Adresse; farbe: Farbe; anker: Verweis["anker"]; blass?: boolean };
  const pfeile: Pfeil[] = quellen.filter(q => innen(q.ziel)).flatMap(q => verweise(q.formel)
    .filter(v => innen(v.von) && !(v.von === v.bis && imSelbenKreis(v.von, q.ziel)))
    .map(v => ({
      ...v, ziel: q.ziel, blass: q.blass,
      // Ein Bereich, der über das Blatt hinausragt, endet am Rand
      bis: innen(v.bis) ? v.bis : v.von,
      farbe: v.anker === "keiner" ? "info" as const : "accent" as const,
    })));
  for (const gruppe of kreise) {
    for (const ziel of gruppe) {
      for (const von of graph[ziel] ?? []) {
        if (gruppe.includes(von) && innen(von) && innen(ziel)) pfeile.push({ von, bis: von, ziel, farbe: "bad", anker: "keiner" });
      }
    }
  }

  const breite = breiten.reduce((s, w) => s + w, 0);
  const hoehe = zeilen * ZEILE;
  return (
    <svg aria-hidden className="absolute pointer-events-none overflow-visible" style={{ left: NUMMER, top: KOPF }}
      width={breite} height={hoehe}>
      <defs>
        {(Object.keys(FUELLUNG) as Farbe[]).map(f => (
          <marker key={f} id={`${id}${f}`} markerWidth={9} markerHeight={8} refX={8} refY={4} orient="auto" markerUnits="userSpaceOnUse">
            <path d="M0 0 L9 4 L0 8 z" className={FUELLUNG[f]} />
          </marker>
        ))}
      </defs>
      {pfeile.map((p, i) => {
        const k = kasten(p.von, p.bis, breiten);
        const start = ansatz(p.von, p.bis);
        const stop = ansatz(p.ziel);
        const dx = stop.x - start.x;
        const dy = stop.y - start.y;
        const abstand = Math.hypot(dx, dy);
        const bogen = Math.min(28, 0.3 * abstand);
        // Senkrechte Pfeile wölben sich nach links, waagerechte nach unten
        const senkrecht = Math.abs(dy) > Math.abs(dx);
        const weg = abstand < 1
          ? `M${start.x} ${start.y} c-14 -20 26 -20 7 -2`
          : `M${start.x} ${start.y} Q${(start.x + stop.x) / 2 - (senkrecht ? bogen : 0)} ${(start.y + stop.y) / 2 + (senkrecht ? 0 : bogen)} ${stop.x} ${stop.y}`;
        return (
          <g key={`${p.von}${p.bis}${p.ziel}${i}`} opacity={p.blass ? 0.3 : 0.85}>
            {p.farbe !== "bad" && (
              <rect x={k.x + 1} y={k.y + 1} width={k.breite - 2} height={k.hoehe - 2} rx={3} fill="none" strokeWidth={2}
                className={STRICH[p.farbe]} strokeDasharray={p.anker === "teils" ? "5 4" : undefined} />
            )}
            <path d={weg} fill="none" strokeWidth={2} className={STRICH[p.farbe]} markerEnd={`url(#${id}${p.farbe})`}
              strokeDasharray={p.anker === "teils" ? "5 4" : undefined} />
            {p.anker === "keiner"
              ? <circle cx={start.x} cy={start.y} r={3} className={FUELLUNG[p.farbe]} />
              : <text x={start.x} y={start.y} fontSize={11} textAnchor="middle" dominantBaseline="central">⚓</text>}
          </g>
        );
      })}
    </svg>
  );
}
