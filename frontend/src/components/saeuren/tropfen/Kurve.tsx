/** Titrationskurve: pH über der Zugabe. Links die Farben des Indikators, damit man Kurve und Kolben vergleicht. */
import { useMemo } from "react";
import { css, farbe, INDIKATOREN, type IndikatorId } from "@/lib/saeuren/indikatoren";
import { aequivalenz, BUERETTE, kurve, type Paarung } from "@/lib/saeuren/titration";

const B = 480, H = 226, L = 58, R = 12, O = 24, U = 40;
const px = (ml: number) => L + ((B - L - R) * ml) / BUERETTE;
const py = (ph: number) => O + ((H - O - U) * (14 - ph)) / 14;

export function Kurve({ x, ml, ph, ind, ganz = false, marken }: {
  x: Paarung; ml: number; ph: number; ind: IndikatorId;
  /** auch zeigen, was noch kommt */ ganz?: boolean;
  /** senkrechte Marken, z. B. Umschlagpunkte */
  marken?: { ml: number; text: string }[];
}) {
  const punkte = useMemo(() => kurve(x, BUERETTE, 0.1), [x]);
  const pfad = (liste: { ml: number; pH: number }[]) => liste.map((p, i) => `${i ? "L" : "M"}${px(p.ml).toFixed(1)} ${py(p.pH).toFixed(1)}`).join("");
  const bisher = [...punkte.filter(p => p.ml <= ml), { ml, pH: ph }];
  const i = INDIKATOREN[ind], umschlag = "pk" in i;
  const erreicht = aequivalenz(x).filter(e => ganz || ml >= e);
  return (
    <svg viewBox={`0 0 ${B} ${H}`} className="w-full" role="img" aria-label={`Titrationskurve: ${mlOhne(ml)} Milliliter zugegeben, pH ${ph.toFixed(1).replace(".", ",")}`}>
      {Array.from({ length: 56 }, (_, k) => k / 4).map(p => (
        <rect key={p} x={L - 14} y={py(p + 0.25)} width={10} height={(H - O - U) / 56 + 0.6} style={{ fill: css(farbe(ind, p + 0.12)) }} />
      ))}
      <rect x={L - 14} y={O} width={10} height={H - O - U} fill="none" style={{ stroke: "var(--border)" }} />
      {umschlag && <rect x={L} y={py(i.bis)} width={B - L - R} height={py(i.von) - py(i.bis)} style={{ fill: css(farbe(ind, i.bis)) }} opacity={0.2} />}
      <g style={{ stroke: "var(--border)" }} strokeWidth={1}>
        {[0, 2, 4, 6, 8, 10, 12, 14].map(p => <line key={p} x1={L} x2={B - R} y1={py(p)} y2={py(p)} opacity={0.7} />)}
        {[0, 10, 20, 30, 40, 50].map(m => <line key={m} x1={px(m)} x2={px(m)} y1={O} y2={H - U} opacity={0.7} />)}
      </g>
      <line x1={L} x2={B - R} y1={py(7)} y2={py(7)} style={{ stroke: "var(--text-muted)" }} strokeWidth={1.4} strokeDasharray="2 5" />
      <g fontSize={14} style={{ fill: "var(--text-muted)" }}>
        {[0, 2, 4, 6, 8, 10, 12, 14].map(p => <text key={p} x={L - 19} y={py(p)} textAnchor="end" dominantBaseline="central">{p}</text>)}
        {[0, 10, 20, 30, 40, 50].map(m => <text key={m} x={px(m)} y={H - U + 17} textAnchor="middle">{m}</text>)}
        <text x={B - R} y={H - 5} textAnchor="end">Zugabe in mL</text>
        <text x={L - 14} y={14} fontWeight={800} style={{ fill: "var(--text)" }}>pH</text>
        <text x={B - R - 4} y={py(7) - 8} textAnchor="end" fontSize={12}>neutral</text>
      </g>
      {ganz && <path d={pfad(punkte)} fill="none" style={{ stroke: "var(--text-muted)" }} strokeWidth={2} opacity={0.55} />}
      {erreicht.map(e => (
        <g key={e}>
          <line x1={px(e)} x2={px(e)} y1={O} y2={H - U} style={{ stroke: "var(--accent)" }} strokeWidth={1.6} strokeDasharray="6 4" />
          <text x={px(e) + 6} y={H - U - 8} fontSize={12.5} fontWeight={700} style={{ fill: "var(--text)" }}>aufgebraucht</text>
        </g>
      ))}
      {marken?.map(m => (
        <g key={m.text}>
          <line x1={px(m.ml)} x2={px(m.ml)} y1={O} y2={H - U} style={{ stroke: "var(--info)" }} strokeWidth={2} />
          <text x={px(m.ml) + (m.ml > 34 ? -6 : 6)} y={O + 12} textAnchor={m.ml > 34 ? "end" : "start"} fontSize={12.5} fontWeight={700} style={{ fill: "var(--text)" }}>{m.text}</text>
        </g>
      ))}
      <path d={pfad(bisher)} fill="none" style={{ stroke: "var(--accent)" }} strokeWidth={3.4} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={px(ml)} cy={py(ph)} r={6} style={{ fill: css(farbe(ind, ph)), stroke: "var(--text)" }} strokeWidth={2} />
    </svg>
  );
}
const mlOhne = (ml: number) => ml.toFixed(1).replace(".", ",");
