/** Mittlere Temperatur über der Sonnenstärke: die eigene Spur, auf Wunsch dazu die berechneten Äste. */
import { z } from "@/lib/bausteine/zahlen";

export type Punkt = { x: number; y: number };
export type Ast = { wert: number; hin: number; zurueck: number };

const px = (s: number) => 44 + ((Math.min(135, Math.max(85, s)) - 85) / 50) * 266;
const py = (t: number) => 214 - ((Math.min(65, Math.max(-65, t)) + 65) / 130) * 202;
const linie = (p: readonly Punkt[]) => p.map(q => `${px(q.x).toFixed(1)},${py(q.y).toFixed(1)}`).join(" ");

export function SchleifenBild({ punkt, spur, aeste }: { punkt: Punkt; spur: readonly Punkt[]; aeste: readonly Ast[] | null }) {
  return (
    <svg viewBox="0 0 320 250" className="w-full text-muted" role="img"
      aria-label={`Diagramm: Temperatur über der Sonnenstärke. Jetzt ${z(punkt.x, 0)} % Sonne und ${z(punkt.y, 0)} °C.${aeste ? " Beide berechneten Äste der Schleife sind eingezeichnet." : ""}`}>
      {[-50, -25, 0, 25, 50].map(t => (
        <g key={t}>
          <line x1={44} x2={310} y1={py(t)} y2={py(t)} stroke="currentColor" strokeOpacity={t === 0 ? 0.5 : 0.18} />
          <text x={38} y={py(t) + 4} textAnchor="end" fontSize={11} fill="currentColor">{z(t, 0)}°</text>
        </g>
      ))}
      {[90, 100, 110, 120, 130].map(s => (
        <g key={s}>
          <line x1={px(s)} x2={px(s)} y1={12} y2={214} stroke="currentColor" strokeOpacity={s === 100 ? 0.45 : 0.14} strokeDasharray={s === 100 ? "4 3" : undefined} />
          <text x={px(s)} y={229} textAnchor="middle" fontSize={11} fill="currentColor">{s}</text>
        </g>
      ))}
      <text x={177} y={245} textAnchor="middle" fontSize={11} fill="currentColor">Sonne in % von heute</text>
      {aeste && (
        <g fill="none" strokeWidth={3} strokeLinecap="round">
          <polyline points={linie(aeste.map(a => ({ x: a.wert, y: a.hin })))} stroke="#f59e0b" />
          <polyline points={linie(aeste.map(a => ({ x: a.wert, y: a.zurueck })))} stroke="#38bdf8" strokeDasharray="7 5" />
          <text x={250} y={196} fontSize={11} fill="#38bdf8" stroke="none">von Eis aus</text>
          <text x={52} y={22} fontSize={11} fill="#f59e0b" stroke="none">von warm aus</text>
        </g>
      )}
      <polyline points={linie(spur)} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round" />
      <circle cx={px(punkt.x)} cy={py(punkt.y)} r={11} fill="#f43f5e" fillOpacity={0.25} />
      <circle cx={px(punkt.x)} cy={py(punkt.y)} r={5.5} fill="#f43f5e" stroke="#ffffff" strokeWidth={1.5} />
    </svg>
  );
}
