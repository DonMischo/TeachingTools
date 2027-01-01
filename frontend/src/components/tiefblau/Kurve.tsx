import { prozent, zahl } from "@/lib/tiefblau/anzeige";
import { TAG } from "@/lib/tiefblau/schritt";
import type { Messung } from "@/lib/tiefblau/typen";

const B = 320, H = 110, L = 44, U = 18, O = 8, RR = 8;

/** Ein Messwert über die Zeit, mit Gefahrengrenze und frischer Luft zum Vergleich. */
export function Kurve({ daten, feld, titel, von, bis, grenze, frisch, tage, ab = 0 }: {
  daten: Messung[]; feld: "o2" | "co2" | "temp"; titel: string; von: number; bis: number; grenze: number; frisch: number; tage: number;
  /** Erster gezeigter Tag: Bei einer langen Partie zählen die letzten zehn. */
  ab?: number;
}) {
  const x = (t: number) => L + ((t - ab * TAG) / ((tage - ab) * TAG)) * (B - L - RR);
  const y = (v: number) => O + (1 - (Math.min(bis, Math.max(von, v)) - von) / (bis - von)) * (H - O - U);
  const letzter = daten.at(-1);
  const wert = (v: number, stellen: number) => (feld === "temp" ? `${zahl(v, Math.min(stellen, 1))} °C` : prozent(v, stellen));
  const farbe = feld === "o2" ? "var(--info)" : feld === "co2" ? "var(--warn)" : "var(--red)";
  const alle = tage - ab > 12 ? 10 : 1;
  const oben = grenze > frisch;
  return (
    <figure className="m-0 flex flex-col gap-1">
      <figcaption className="text-xs font-bold flex justify-between gap-2">
        <span>{titel}</span>
        {letzter && <span className="tabular-nums">{wert(letzter[feld], 2)}</span>}
      </figcaption>
      <svg viewBox={`0 0 ${B} ${H}`} className="w-full h-auto" role="img"
        aria-label={letzter ? `${titel}: von ${wert(daten[0][feld], 1)} auf ${wert(letzter[feld], 1)}, Gefahr ${oben ? "über" : "unter"} ${wert(grenze, 0)}` : `${titel}: noch keine Messwerte`}>
        <rect x={L} width={B - L - RR} y={oben ? O : y(grenze)} height={oben ? y(grenze) - O : H - U - y(grenze)} style={{ fill: "var(--red)", opacity: 0.18 }} />
        {[von, frisch, grenze, bis].filter((v, i, a) => a.findIndex(w => Math.abs(y(w) - y(v)) < 11) === i).map(v => (
          <g key={v}>
            <line x1={L} x2={B - RR} y1={y(v)} y2={y(v)} style={{ stroke: "var(--border)" }} strokeDasharray={v === grenze ? "4 3" : undefined} />
            <text x={L - 5} y={y(v) + 3.5} textAnchor="end" fontSize="10" style={{ fill: "var(--text-muted)" }}>{wert(v, 0)}</text>
          </g>
        ))}
        {Array.from({ length: Math.floor((tage - ab) / alle) + 1 }, (_, n) => ab + n * alle).map(i => (
          <text key={i} x={x(i * TAG)} y={H - 5} textAnchor="middle" fontSize="10" style={{ fill: "var(--text-muted)" }}>{i}</text>
        ))}
        {daten.length > 1 && <polyline fill="none" strokeWidth="2.5" strokeLinejoin="round" style={{ stroke: farbe }}
          points={daten.map(m => `${x(m.t).toFixed(1)},${y(m[feld]).toFixed(1)}`).join(" ")} />}
        {letzter && <circle cx={x(letzter.t)} cy={y(letzter[feld])} r="3.5" style={{ fill: farbe }} />}
      </svg>
    </figure>
  );
}

export function LuftKurven({ daten, tage, ab, schmal }: { daten: Messung[]; tage: number; ab?: number; schmal?: boolean }) {
  return (
    <div className={`grid gap-x-6 gap-y-3 sm:grid-cols-2 ${schmal ? "" : "xl:grid-cols-3"}`}>
      <Kurve daten={daten} tage={tage} ab={ab} feld="co2" titel="Kohlenstoffdioxid (CO₂)" von={0} bis={0.05} grenze={0.03} frisch={0.0004} />
      <Kurve daten={daten} tage={tage} ab={ab} feld="o2" titel="Sauerstoff (O₂)" von={0.14} bis={0.22} grenze={0.16} frisch={0.21} />
      <Kurve daten={daten} tage={tage} ab={ab} feld="temp" titel="Temperatur" von={10} bis={40} grenze={32} frisch={20} />
      <p className="text-xs text-muted sm:col-span-full">Waagerecht: Tage seit dem Start. Rot: Gefahr.</p>
    </div>
  );
}
