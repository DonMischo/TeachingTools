/** Kleine Linienkurve in Prozent. Die x-Achse steht von Anfang an ganz da, damit die Kurve sichtbar wächst. */

export interface Reihe { name: string; werte: number[]; farbe: "accent" | "info" | "muted"; gestrichelt?: boolean }

const FARBE = { accent: "var(--accent)", info: "var(--info)", muted: "var(--text-muted)" };
// Schmale viewBox: auf dem Handy bleibt die Schrift so über 11 px
const B = 320, H = 190, LINKS = 38, OBEN = 22, UNTEN = 34;

const prozent = (w: number) => `${Math.round(w * 100)} %`;

export function Kurve({ reihen, xAnzahl, xVon, xTitel, yTitel }: {
  reihen: Reihe[]; xAnzahl: number; xVon: number; xTitel: string; yTitel: string;
}) {
  const benannt = reihen.length > 1;
  const rechts = benannt ? 92 : 22;
  const x = (i: number) => LINKS + 6 + (i * (B - LINKS - rechts - 6)) / (xAnzahl - 1);
  const y = (w: number) => OBEN + (1 - w) * (H - OBEN - UNTEN);

  // Beschriftung am Linienende; liegen zwei zu dicht, rücken sie auseinander
  const enden = reihen.filter(r => r.werte.length > 0).map(r => ({
    name: r.name, wert: r.werte[r.werte.length - 1], x: x(r.werte.length - 1), y: y(r.werte[r.werte.length - 1]),
  })).sort((a, b) => a.y - b.y);
  if (benannt && enden.length === 2 && enden[1].y - enden[0].y < 30) {
    const mitte = Math.min((enden[0].y + enden[1].y) / 2, H - UNTEN - 22);
    enden[0].y = mitte - 15;
    enden[1].y = mitte + 15;
  }
  const hof = { stroke: "var(--surface)", strokeWidth: 3, paintOrder: "stroke" as const };

  return (
    <svg viewBox={`0 0 ${B} ${H}`} className="w-full max-w-md text-fg" role="img" fontSize={12}
      aria-label={`${yTitel} je ${xTitel}. ${reihen.map(r => `${r.name}: ${r.werte.map(prozent).join(", ") || "noch nichts"}`).join(". ")}`}>
      {[0, 0.5, 1].map(w => (
        <g key={w}>
          <line x1={LINKS} x2={B - rechts} y1={y(w)} y2={y(w)} style={{ stroke: "var(--border)" }} strokeWidth={1} />
          <text x={LINKS - 5} y={y(w) + 4} textAnchor="end" fill="currentColor" className="text-muted">{prozent(w)}</text>
        </g>
      ))}
      <text x={2} y={11} fill="currentColor" className="text-muted">{yTitel}</text>
      {Array.from({ length: xAnzahl }, (_, i) => (
        <text key={i} x={x(i)} y={H - 19} textAnchor="middle" fill="currentColor" className="text-muted">{i + xVon}</text>
      ))}
      <text x={(LINKS + B - rechts) / 2} y={H - 4} textAnchor="middle" fill="currentColor" className="text-muted">{xTitel}</text>
      {reihen.map(r => (
        <g key={r.name} style={{ stroke: FARBE[r.farbe], fill: FARBE[r.farbe] }}>
          <polyline points={r.werte.map((w, i) => `${x(i)},${y(w)}`).join(" ")} style={{ fill: "none" }}
            strokeWidth={2} strokeDasharray={r.gestrichelt ? "5 4" : undefined} />
          {r.werte.map((w, i) => (
            <circle key={i} cx={x(i)} cy={y(w)} r={3}><title>{`${xTitel} ${i + xVon}: ${prozent(w)}`}</title></circle>
          ))}
        </g>
      ))}
      {enden.map(e => benannt ? (
        <g key={e.name} fill="currentColor">
          <text x={e.x + 7} y={e.y - 2} style={hof}>{e.name}</text>
          <text x={e.x + 7} y={e.y + 12} style={hof} fontWeight={700}>{prozent(e.wert)}</text>
        </g>
      ) : (
        <text key={e.name} x={e.x} y={e.y - 8} textAnchor="middle" fill="currentColor" fontWeight={700} style={hof}>
          {prozent(e.wert)}
        </text>
      ))}
    </svg>
  );
}
