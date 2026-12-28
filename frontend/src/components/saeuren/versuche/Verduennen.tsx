"use client";
/** Schwefelsäure verdünnen: in der richtigen Reihenfolge wird es warm, in der falschen spritzt es. */
import { Becherglas } from "../Glas";
import { Blasen, Buehne, Schrift, Schwaden, Steuerung, Thermometer, phase, useVerlauf, type SzeneProps } from "./teile";

export default function Verduennen({ variante, bereit, onFertig }: SzeneProps) {
  const falsch = variante === "wasser";
  const v = useVerlauf(falsch ? 5 : 8, onFertig);
  const giesst = v.t > 0.4 && v.t < (falsch ? 1.6 : 6);
  const zu = phase(v.t, 0.4, falsch ? 1.6 : 6);
  const kippt = 70 * phase(v.t, 0, 0.5) * (1 - phase(v.t, falsch ? 1.8 : 6.2, falsch ? 2.4 : 6.8));
  const kocht = falsch && v.t > 1 && !v.ende;
  return (
    <div className="flex flex-col gap-2">
      <Buehne name="Ein Becherglas mit Thermometer, rechts eine Schutzscheibe; aus einem kleinen Glas wird eingegossen">
        <Becherglas x={104} y={136} b={96} h={94} fuell={(falsch ? 0.3 : 0.5) + 0.2 * zu} farbe={falsch ? "#ead9a0" : "#bfe2f4"} deckt={0.85}>
          {kocht && <Blasen t={v.t} x={152} b={74} unten={224} oben={180} zahl={34} tempo={2.2} />}
          {!falsch && giesst && (
            <g transform={`rotate(${Math.sin(v.t * 7) * 9} 150 90)`}>
              <rect x={147} y={92} width={5} height={130} rx={2.5} fill="#e8f3f9" stroke="#7f98a6" />
            </g>
          )}
        </Becherglas>
        <Thermometer x={184} y={84} h={136} warm={falsch ? phase(v.t, 0.8, 1.6) : 0.55 * zu} />
        {giesst && <path d={`M 106 94 Q 130 98 132 ${falsch ? 180 : 165}`} fill="none" stroke={falsch ? "#9fd3ee" : "#e3cf88"} strokeWidth={falsch ? 6 : 2.5} strokeLinecap="round" />}
        <g transform={`rotate(${kippt} 106 90)`}>
          <Becherglas x={58} y={88} b={48} h={54} fuell={0.75 * (1 - zu)} farbe={falsch ? "#bfe2f4" : "#ead9a0"} />
        </g>
        {falsch && (
          <>
            <Schwaden t={v.t} x={152} y={160} breite={70} hoehe={100} menge={phase(v.t, 1, 1.6) * (1 - 0.6 * phase(v.t, 3.5, 5))} zahl={14} />
            {Array.from({ length: 16 }, (_, i) => {
              const s = phase(v.t, 1.1 + (i % 6) * 0.22, 1.9 + (i % 6) * 0.22);
              if (s <= 0) return null;
              const ziel = 70 + ((i * 47) % 120);
              const x = 160 + (268 - 160) * s, y = 160 + (ziel - 160) * s - Math.sin(Math.PI * s) * (30 + (i % 4) * 12);
              return s < 1
                ? <circle key={i} cx={x} cy={y} r={2.5 + (i % 3)} fill="#d9b23c" />
                : <path key={i} d={`M ${268} ${ziel - 5 - (i % 3)} q 6 5 0 ${11 + (i % 4) * 2} q -5 -6 0 ${-11 - (i % 4) * 2} Z`} fill="#d9b23c" opacity={0.85} />;
            })}
          </>
        )}
        <rect x={266} y={52} width={14} height={180} rx={4} fill="#9fd0e8" opacity={0.35} stroke="#5d7c8e" />
        <path d="M 270 60 V 222" stroke="#fff" strokeWidth={2} opacity={0.7} />
        <rect x={252} y={226} width={42} height={7} rx={3} fill="#3c4952" />
        <Schrift x={152} y={252} farbe="#dfeaf1">{falsch ? "konzentrierte Säure" : "Wasser"}</Schrift>
        <Schrift x={273} y={252} farbe="#dfeaf1">Schutzscheibe</Schrift>
      </Buehne>
      <Steuerung v={v} bereit={bereit} />
      <p role="status" className="text-sm text-muted">
        {v.ende ? (falsch ? "Das Wasser ist sofort gesiedet, heiße Säure ist gegen die Schutzscheibe gespritzt." : "Die Temperatur ist mäßig gestiegen, nichts hat gespritzt.") : ""}
      </p>
    </div>
  );
}
