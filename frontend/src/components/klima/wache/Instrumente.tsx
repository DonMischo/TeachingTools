/** Die Instrumente der Wache: Zeiger, Nachlauf-Rohr und Verlaufskurve. Sie liegen auf dunklem Grund. */
import { z } from "@/lib/bausteine/zahlen";
import { EREIGNISSE, RUNDEN, type Zug } from "@/lib/klima/wache";

const zeiger = (t: number, r: number) => {
  const a = Math.PI * (1 - (Math.min(50, Math.max(-50, t)) + 50) / 100);
  return { x: 100 + r * Math.cos(a), y: 104 - r * Math.sin(a) };
};
const bogen = (von: number, bis: number) => {
  const a = zeiger(von, 80), b = zeiger(bis, 80);
  return `M ${a.x} ${a.y} A 80 80 0 0 1 ${b.x} ${b.y}`;
};

export function Thermometer({ grad }: { grad: number }) {
  const spitze = zeiger(grad, 72);
  return (
    <svg viewBox="0 0 200 140" className="mx-auto w-full max-w-64" role="img" aria-label={`Temperatur ${z(grad, 1)} °C. Grüne Zone 10 bis 18 °C.`}>
      <g fill="none" strokeWidth={14}>
        <path d={bogen(-50, 50)} stroke="#334155" />
        <path d={bogen(5, 23)} stroke="#eab308" />
        <path d={bogen(10, 18)} stroke="#22c55e" strokeWidth={20} />
      </g>
      {[-50, 0, 50].map(t => { const p = zeiger(t, 60); return <text key={t} x={p.x} y={p.y + 4} textAnchor="middle" fontSize={10} fill="#94a3b8">{z(t, 0)}</text>; })}
      <line x1={100} y1={104} x2={spitze.x} y2={spitze.y} stroke="#f8fafc" strokeWidth={4} strokeLinecap="round" />
      <circle cx={100} cy={104} r={8} fill="#f8fafc" />
      <text x={100} y={136} textAnchor="middle" fontSize={24} fontWeight={800} fill="#ffffff">{z(grad, 1)} °C</text>
    </svg>
  );
}

/** Was aus früheren Zügen noch ankommt (ln CO₂ je kommender Runde) */
export function Rohr({ unterwegs }: { unterwegs: readonly number[] }) {
  const teile = unterwegs.slice(0, 2);
  const sagt = teile.map((u, i) => `in Sprung ${i + 1}: ${Math.abs(u) < 0.005 ? "nichts" : u > 0 ? "CO₂ dazu" : "CO₂ weg"}`).join(", ");
  return (
    <div>
      <p className="text-xs font-bold text-white/70">Wirkt noch nach</p>
      <svg viewBox="0 0 200 56" className="mx-auto w-full max-w-64" role="img" aria-label={`Wirkt noch nach, ${sagt}`}>
        <rect x={2} y={10} width={196} height={30} rx={15} fill="#0f172a" stroke="#475569" strokeWidth={2} />
        {teile.map((u, i) => {
          const x = 55 + i * 90, da = Math.abs(u) >= 0.005;
          return (
            <g key={i}>
              {da && <circle cx={x} cy={25} r={Math.min(13, 6 + Math.abs(u) * 9)} fill={u > 0 ? "#f97316" : "#38bdf8"} />}
              <text x={x} y={30} textAnchor="middle" fontSize={15} fontWeight={800} fill={da ? "#ffffff" : "#64748b"}>{da ? (u > 0 ? "+" : "−") : "·"}</text>
              <text x={x} y={53} textAnchor="middle" fontSize={10} fill="#94a3b8">{i ? "übernächster" : "nächster"} Sprung</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function Kurve({ verlauf }: { verlauf: readonly Zug[] }) {
  const x = (r: number) => 8 + (r / RUNDEN) * 344;
  // Der grüne Bereich bleibt gut sichtbar; erst wenn es extremer wird, rückt die Skala auseinander.
  const von = Math.min(-5, ...verlauf.map(v => v.temperatur - 3)), bis = Math.max(30, ...verlauf.map(v => v.temperatur + 3));
  const y = (t: number) => 98 - ((t - von) / (bis - von)) * 78;
  return (
    <svg viewBox="0 0 360 104" className="w-full" role="img" aria-label={`Verlauf der Temperatur über ${verlauf.length} von ${RUNDEN} Runden`}>
      <rect x={8} y={y(18)} width={344} height={y(10) - y(18)} fill="#22c55e" fillOpacity={0.25} />
      <line x1={8} x2={352} y1={y(0)} y2={y(0)} stroke="#475569" strokeDasharray="4 4" />
      <text x={352} y={y(0) - 3} textAnchor="end" fontSize={9} fill="#94a3b8">0 °C</text>
      <polyline points={verlauf.map(v => `${x(v.runde)},${y(v.temperatur)}`).join(" ")} fill="none" stroke="#f8fafc" strokeWidth={2.5} strokeLinejoin="round" />
      {verlauf.map(v => (
        <g key={v.runde}>
          <circle cx={x(v.runde)} cy={y(v.temperatur)} r={3} fill={v.punkte === 4 ? "#22c55e" : v.punkte === 2 ? "#eab308" : "#ef4444"} />
          {v.ereignis !== "ruhig" && <text x={x(v.runde)} y={13} textAnchor="middle" fontSize={11}>{EREIGNISSE[v.ereignis].icon}</text>}
        </g>
      ))}
    </svg>
  );
}
