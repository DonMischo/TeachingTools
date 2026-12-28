"use client";
/** Metall in Salzsäure: Gasblasen, Auffangglas darüber, Knallgasprobe. */
import { Reagenzglas } from "../Glas";
import { Blasen, Buehne, Flamme, Schrift, Schwaden, Steuerung, phase, useVerlauf, type SzeneProps } from "./teile";

const METALLE: Record<string, { farbe: string; rand: string; blasen: number; tempo: number; schwindet: number }> = {
  mg: { farbe: "#d9e0e4", rand: "#7c8a93", blasen: 46, tempo: 1.7, schwindet: 1 },
  zn: { farbe: "#a9b7c2", rand: "#5d6f7b", blasen: 20, tempo: 0.9, schwindet: 0.3 },
  fe: { farbe: "#6f7378", rand: "#35383c", blasen: 8, tempo: 0.55, schwindet: 0.1 },
  cu: { farbe: "#d9824b", rand: "#8a4418", blasen: 0, tempo: 0, schwindet: 0 },
};

export default function Metall({ variante, bereit, onFertig }: SzeneProps) {
  const m = METALLE[variante];
  const v = useVerlauf(7, onFertig);
  const probe = useVerlauf(1.6);
  const faellt = phase(v.t, 0, 0.8);
  const laeuft = v.t > 0.8;
  const gas = m.blasen ? phase(v.t, 1.5, 7) : 0;
  const groesse = 1 - m.schwindet * phase(v.t, 1, 7);
  const knall = m.blasen > 0 && probe.t > 0.6;
  return (
    <div className="flex flex-col gap-2">
      <Buehne name="Ein Reagenzglas mit Salzsäure, darüber ein umgedrehtes Reagenzglas zum Auffangen von Gas">
        <rect x={84} y={60} width={7} height={172} rx={3} fill="#5d6b75" />
        <rect x={62} y={226} width={52} height={8} rx={3} fill="#3c4952" />
        <rect x={90} y={152} width={52} height={7} rx={3} fill="#77868f" />
        <Reagenzglas x={130} y={104} b={52} h={122} fuell={0.68} farbe="#cfe8f5" deckt={0.8}>
          {v.t > 0 && groesse > 0.02 && (
            <g transform={`translate(156 ${110 + faellt * faellt * 105}) scale(${groesse})`}>
              <path d="M -13 4 L -7 -8 L 6 -9 L 14 1 L 8 8 L -6 9 Z" fill={m.farbe} stroke={m.rand} strokeWidth={1.2} />
              <path d="M -7 -8 L 0 0 L 14 1" stroke="#fff" strokeOpacity={0.55} fill="none" />
            </g>
          )}
          {laeuft && <Blasen t={v.t} x={156} b={34} unten={214} oben={148} zahl={m.blasen} tempo={m.tempo} menge={variante === "mg" ? 1 - phase(v.t, 6.2, 7) * 0.7 : 1} />}
        </Reagenzglas>
        <g transform={`rotate(180 156 62)`}>
          <Reagenzglas x={130} y={22} b={52} h={80} fuell={0} farbe="#fff" />
        </g>
        <rect x={132} y={24} width={48} height={74 * gas} rx={18} fill="#8fd2ff" opacity={0.28 * gas} />
        <Schwaden t={v.t} x={156} y={100} breite={24} hoehe={60} menge={laeuft && !v.ende && m.blasen ? 0.8 : 0} zahl={Math.round(m.blasen / 3)} farbe="#4aa8e8" />
        <Schrift x={156} y={252} farbe="#dfeaf1">Salzsäure</Schrift>
        {probe.t > 0 && (
          <>
            <rect x={197} y={104} width={62} height={4} rx={2} fill="#c9a26b" transform="rotate(14 197 104)" />
            {!probe.ende && <Flamme t={probe.t} x={197} y={104} h={20} />}
            {knall && !probe.ende && <circle cx={172} cy={88} r={20 + phase(probe.t, 0.6, 1.2) * 34} fill="url(#sb-glut)" opacity={1 - phase(probe.t, 0.9, 1.6)} />}
            {knall && <text x={262} y={70} textAnchor="middle" fontSize={28} fontWeight={900} fill="#d9480f" stroke="#fff" strokeWidth={4} paintOrder="stroke">Plopp</text>}
            {!m.blasen && probe.ende && <Schrift x={266} y={70} groesse={13}>Kein Knall</Schrift>}
          </>
        )}
      </Buehne>
      <Steuerung v={v} bereit={bereit}>
        <button type="button" className="btn-secondary" disabled={!v.ende} onClick={probe.start}>🔥 Knallgasprobe</button>
      </Steuerung>
      <p role="status" className="text-sm text-muted">
        {probe.ende ? (m.blasen ? "Plopp! Das gesammelte Gas brennt mit einem kurzen Knall." : "Die Flamme brennt ruhig weiter. Es wurde kein brennbares Gas gesammelt.")
          : v.ende ? (m.blasen ? (variante === "mg" ? "Das Magnesium ist verschwunden, das Gas sitzt oben im Glas." : "Blasen steigen auf, das Gas sitzt oben im Glas.") : "Keine Blasen. Das Kupfer liegt unverändert unten.") : ""}
      </p>
    </div>
  );
}
