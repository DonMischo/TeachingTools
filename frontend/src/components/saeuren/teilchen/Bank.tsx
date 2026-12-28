"use client";
/** Labortisch mit Becherglas, zwei Kohle-Elektroden, Batterie und Glühlampe. */
import { useId } from "react";
import { Becherglas, Flasche, GlasDefs, Labortisch } from "../Glas";
import { LABOR } from "../stil";

export function Bank({ glut, an, formel, drin }: {
  /** Helligkeit der Lampe 0 … 1 */ glut: number;
  an: boolean; formel: string;
  /** Stoff ist schon im Wasser */ drin: boolean;
}) {
  const id = useId();
  const g = an ? glut : 0;
  const draht = { fill: "none", stroke: "#c8743a", strokeWidth: 2.5, strokeLinejoin: "round" as const };
  const text = !an ? "Spannung aus, die Lampe ist dunkel" : g >= 0.35 ? "Die Lampe leuchtet hell" : g > 0 ? "Die Lampe leuchtet schwach" : "Die Lampe bleibt dunkel";
  return (
    <svg viewBox="0 0 360 260" role="img" aria-label={`Versuchsaufbau: ${text}`} className="block w-full rounded-2xl">
      <GlasDefs />
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor="#fff6c9" stopOpacity="1" />
          <stop offset="0.35" stopColor="#ffd45a" stopOpacity="0.65" />
          <stop offset="1" stopColor="#ffb320" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Labortisch b={360} h={260} tisch={228} platte={{ x: 10, y: 92 }} />
      {g > 0 && <circle cx={180} cy={42} r={24 + 62 * g} fill={`url(#${id})`} opacity={0.35 + 0.65 * g} />}
      <path d="M 135 120 V 42 H 164" {...draht} />
      <path d="M 196 42 H 252" {...draht} />
      <path d="M 302 42 H 320 V 82 H 225 V 120" {...draht} />
      <rect x={252} y={30} width={50} height={24} rx={4} fill="#2d3d49" stroke="#8fa6b5" />
      <rect x={252} y={30} width={16} height={24} rx={4} fill="#c8743a" />
      <text x={260} y={47} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff">+</text>
      <text x={291} y={47} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fff">−</text>
      <circle cx={180} cy={38} r={17} fill={g > 0 ? "#fff0a8" : "#dbe6ec"} fillOpacity={g > 0 ? 0.45 + 0.55 * g : 0.6} stroke={LABOR.metall} strokeWidth={1.5} />
      <path d="M 172 50 L 175 36 L 178 43 L 181 33 L 184 43 L 187 36 L 188 50" fill="none" stroke={g > 0 ? "#e0730a" : "#5b6a74"} strokeWidth={1.6} />
      <rect x={170} y={52} width={20} height={10} rx={2} fill={LABOR.metall} />
      <Becherglas x={95} y={108} b={170} h={118} fuell={0.78} farbe="#bfe4f5" deckt={0.6}>
        <rect x={129} y={116} width={12} height={94} rx={3} fill="#2b3238" />
        <rect x={219} y={116} width={12} height={94} rx={3} fill="#2b3238" />
        {g > 0.1 && [135, 225].flatMap(x => [0, 1, 2, 3].map(i => (
          <circle key={`${x}-${i}`} cx={x + (i % 2 ? 9 : -9)} cy={205} r={2.2} fill="#fff" opacity={0.85}>
            <animate attributeName="cy" from="205" to="140" dur={`${(2 - g).toFixed(2)}s`} begin={`${i * 0.35}s`} repeatCount="indefinite" />
          </circle>
        )))}
      </Becherglas>
      <text x={135} y={103} textAnchor="end" dx={-8} fontSize={12} fontWeight={800} fill="#1d2b33">Pluspol</text>
      <text x={233} y={103} fontSize={12} fontWeight={800} fill="#1d2b33">Minuspol</text>
      <Flasche x={20} y={140} b={58} h={86} fuell={drin ? 0.25 : 0.8} farbe="#e8e2ff" etikett={formel} />
    </svg>
  );
}
