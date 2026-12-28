/** Ein Kreislauf als Ring: Größen als Knoten, Pfeile mit antippbarem Vorzeichen, beim Anstoßen läuft ein Puls herum. */
import type { Kreislauf, Vorzeichen } from "@/lib/klima/kippen";

const MX = 200, MY = 185, R = 122;
const rad = (g: number) => (g * Math.PI) / 180;
const ort = (g: number, r = R) => ({ x: MX + r * Math.cos(rad(g)), y: MY + r * Math.sin(rad(g)) });

/** Höchstens zwei Zeilen */
function zeilen(name: string): string[] {
  if (name.length <= 18) return [name];
  const w = name.split(" ");
  let a = w.shift()!;
  while (w.length && (a + " " + w[0]).length <= name.length / 2 + 3) a += " " + w.shift();
  return [a, w.join(" ")].filter(Boolean);
}

export function Ring({ k, zeichen, falsch, onPfeil, werte, puls }: {
  k: Kreislauf; zeichen: readonly (Vorzeichen | null)[]; falsch: readonly boolean[]; onPfeil: (i: number) => void;
  /** Abweichung je Größe, −1 bis 1 */ werte: readonly number[];
  /** Pfeil und Anteil des Wegs */ puls: { pfeil: number; anteil: number } | null;
}) {
  const n = k.groessen.length, weite = 360 / n;
  const winkel = (i: number) => -90 + i * weite;
  return (
    <svg viewBox="-60 0 520 400" className="block h-auto max-h-[33rem] w-full rounded-xl" role="group" aria-label={`Kreislauf mit ${n} Größen`}>
      <defs><radialGradient id="klima-ring" cx="50%" cy="42%" r="75%"><stop offset="0%" stopColor="#33466b" /><stop offset="100%" stopColor="#111a2e" /></radialGradient></defs>
      <rect x={-60} width={520} height={400} rx={12} fill="url(#klima-ring)" />
      {k.groessen.map((g, i) => {
        const von = winkel(i) + 23, bis = winkel(i) + weite - 23, a = ort(von), b = ort(bis), aktiv = puls?.pfeil === i;
        return (
          <g key={g.name} fill="none" stroke={aktiv ? "#f59e0b" : "#8b9bb4"}>
            <path d={`M ${a.x} ${a.y} A ${R} ${R} 0 ${bis - von > 180 ? 1 : 0} 1 ${b.x} ${b.y}`} strokeWidth={aktiv ? 6 : 4} strokeLinecap="round" />
            <polygon points="-4,-9 12,0 -4,9" fill={aktiv ? "#f59e0b" : "#8b9bb4"} stroke="none" transform={`translate(${b.x} ${b.y}) rotate(${bis + 90})`} />
          </g>
        );
      })}
      {puls && (() => {
        const p = ort(winkel(puls.pfeil) + 23 + (weite - 46) * puls.anteil);
        return <g><circle cx={p.x} cy={p.y} r={13} fill="#f59e0b" fillOpacity={0.3} /><circle cx={p.x} cy={p.y} r={6} fill="#fbbf24" /></g>;
      })()}
      {k.groessen.map((g, i) => {
        const p = ort(winkel(i)), w = werte[i] ?? 0, r = 34 + 13 * w;
        return (
          <g key={g.name}>
            <circle cx={p.x} cy={p.y} r={r + 7} fill={w > 0 ? "#f97316" : "#38bdf8"} fillOpacity={w ? 0.25 : 0.1} />
            <circle cx={p.x} cy={p.y} r={r} fill="#0d1830" stroke="#7dd3fc" strokeWidth={2} />
            <text x={p.x} y={p.y + 8} textAnchor="middle" fontSize={22 + 6 * w}>{g.icon}</text>
            {w !== 0 && <text x={p.x + r} y={p.y - r + 8} fontSize={18} fontWeight={800} fill={w > 0 ? "#f97316" : "#38bdf8"}>{w > 0 ? "▲" : "▼"}</text>}
            {zeilen(g.name).map((s, j) => (
              <text key={j} x={p.x + 52 * Math.cos(rad(winkel(i)))} y={p.y + 68 + 15 * j} textAnchor="middle" fontSize={14} fontWeight={700} fill="#eef4ff">{s}</text>
            ))}
          </g>
        );
      })}
      {k.groessen.map((g, i) => {
        const p = ort(winkel(i) + weite / 2), v = zeichen[i] ?? null, ziel = k.groessen[(i + 1) % n].name;
        const sagt = v === null ? "noch offen" : v > 0 ? "je mehr, desto mehr" : "je mehr, desto weniger";
        return (
          <g key={g.name} role="button" tabIndex={0} aria-label={`Pfeil von ${g.name} zu ${ziel}: ${sagt}${falsch[i] ? ", stimmt nicht" : ""}`}
            className="cursor-pointer" onClick={() => onPfeil(i)}
            onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPfeil(i); } }}>
            <circle cx={p.x} cy={p.y} r={22} fill={v === null ? "#475569" : v > 0 ? "#b45309" : "#1d4ed8"} stroke={falsch[i] ? "#ef4444" : "#ffffff"} strokeWidth={falsch[i] ? 5 : 2} />
            <text x={p.x} y={p.y + 9} textAnchor="middle" fontSize={26} fontWeight={800} fill="#ffffff">{v === null ? "?" : v > 0 ? "+" : "−"}</text>
          </g>
        );
      })}
    </svg>
  );
}
