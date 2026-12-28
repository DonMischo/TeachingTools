/** Kleine gezeichnete Vorschau je Versuch für die Übersicht. */
import type { ReactNode } from "react";
import type { VersuchId } from "@/lib/saeuren/versuche";

const glas = (x: number, y: number, b: number, h: number, farbe: string) => (
  <g>
    <path d={`M ${x} ${y + h * 0.35} h ${b} V ${y + h - b / 2} a ${b / 2} ${b / 2} 0 0 1 ${-b} 0 Z`} fill={farbe} />
    <path d={`M ${x} ${y} V ${y + h - b / 2} a ${b / 2} ${b / 2} 0 0 0 ${b} 0 V ${y}`} fill="none" stroke="#a9c3d2" strokeWidth={1.8} />
    <path d={`M ${x + 3} ${y + 4} V ${y + h - b / 2}`} stroke="#fff" strokeWidth={2} opacity={0.6} />
  </g>
);
const punkte = (liste: [number, number, number][], farbe = "#fff") => liste.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={farbe} opacity={0.8} />);

const BILDER: Record<VersuchId, ReactNode> = {
  metall: <>{glas(46, 10, 28, 54, "#3b7fa3")}<path d="M 52 54 l 6 -6 l 9 3 l -3 7 Z" fill="#cdd6dc" />{punkte([[55, 42, 2], [64, 35, 3], [57, 29, 2.5]])}</>,
  kalk: <>{glas(20, 22, 30, 42, "#3b7fa3")}<path d="M 35 24 V 12 H 87 V 48" fill="none" stroke="#dfeef6" strokeWidth={3} />{glas(74, 20, 26, 44, "#eceade")}{punkte([[30, 52, 2], [40, 46, 2.5]])}</>,
  schwefel: <><rect x={38} y={12} width={44} height={54} rx={5} fill="none" stroke="#a9c3d2" strokeWidth={1.8} /><rect x={40} y={50} width={40} height={14} fill="#e2343a" /><circle cx={60} cy={32} r={14} fill="#4f8dff" opacity={0.3} /><path d="M 60 40 C 50 36 54 28 60 18 C 66 28 70 36 60 40 Z" fill="#4f8dff" /></>,
  lauge: <>{glas(36, 14, 48, 52, "#d6367f")}<path d="M 53 36 l 7 -6 l 9 4 l -4 8 Z" fill="#cdd6dc" />{punkte([[58, 26, 2], [66, 24, 3], [52, 46, 2.5]])}</>,
  verduennen: <>{glas(30, 28, 38, 38, "#d9b84a")}<path d="M 24 10 Q 46 12 48 36" fill="none" stroke="#9fd3ee" strokeWidth={3} />{punkte([[64, 26, 2.5], [76, 18, 2], [80, 34, 3]], "#e8c34a")}<rect x={88} y={10} width={7} height={56} rx={2} fill="#9fd0e8" opacity={0.6} /></>,
  rauch: <><path d="M 16 68 V 44 l 8 -8 v -8 h 10 v 8 l 8 8 v 24 Z" fill="#3fae8a" opacity={0.7} /><path d="M 78 68 V 44 l 8 -8 v -8 h 10 v 8 l 8 8 v 24 Z" fill="#7d93a3" opacity={0.8} />{punkte([[66, 24, 9], [74, 16, 7], [60, 16, 6], [68, 8, 5]])}</>,
  ammonium: <>{[24, 50, 76].map((x, i) => <g key={x}>{glas(x, 30, 18, 38, "#3b7fa3")}<rect x={x + 6} y={6} width={6} height={18} fill={i === 1 ? "#2a62a8" : "#e2ce2c"} /></g>)}</>,
};

export function Bildchen({ id }: { id: VersuchId }) {
  return (
    <svg viewBox="0 0 120 76" aria-hidden className="w-full max-w-48 rounded-lg self-center">
      <rect width={120} height={76} fill="#152633" />
      <circle cx={60} cy={30} r={44} fill="#2b4a5e" opacity={0.5} />
      <rect y={66} width={120} height={10} fill="#0a131a" />
      {BILDER[id]}
    </svg>
  );
}
