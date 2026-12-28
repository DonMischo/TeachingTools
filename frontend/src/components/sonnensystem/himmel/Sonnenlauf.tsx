"use client";
/**
 * Die Himmelskuppel über einem Ort: die Tagesbahn der Sonne, der Schatten eines
 * Menschen. Ein fester Blick für alle Orte: nach Nordnordwesten, von schräg oben.
 */
import { useId } from "react";
import { NEIGUNG_ERDE, mittag, sonnenstand, tageslaenge } from "@/lib/sonnensystem/jahreszeiten";

const GRAD = Math.PI / 180;
const R = 150;
const BLICK = -30 * GRAD, KIPPUNG = 28 * GRAD;

/** Ost, Nord, Höhe (Kuppelradius = 1) → Bildschirm. */
function p(o: number, n: number, h = 0): [number, number] {
  const rechts = o * Math.cos(BLICK) - n * Math.sin(BLICK), vorn = o * Math.sin(BLICK) + n * Math.cos(BLICK);
  return [R * rechts, -R * (vorn * Math.sin(KIPPUNG) + h * Math.cos(KIPPUNG))];
}
const xy = (o: number, n: number, h = 0) => p(o, n, h).map(v => v.toFixed(1)).join(" ");

function amHimmel(breite: number, dekl: number, stunde: number) {
  const { hoehe, azimut } = sonnenstand(breite, dekl, stunde);
  const flach = Math.cos(hoehe * GRAD);
  return { hoehe, o: flach * Math.sin(azimut * GRAD), n: flach * Math.cos(azimut * GRAD), h: Math.sin(hoehe * GRAD) };
}

/** Tagesbahn als zwei Pfade: über und unter dem Horizont. */
function bahn(breite: number, dekl: number): [string, string] {
  let oben = "", unten = "", vor = amHimmel(breite, dekl, 0);
  for (let i = 1; i <= 96; i++) {
    const s = amHimmel(breite, dekl, i / 4);
    const stueck = `M${xy(vor.o, vor.n, vor.h)}L${xy(s.o, s.n, s.h)}`;
    if (vor.hoehe + s.hoehe >= 0) oben += stueck; else unten += stueck;
    vor = s;
  }
  return [oben, unten];
}

export function Sonnenlauf({ breite, dekl, stunde, name }: { breite: number; dekl: number; stunde: number; name: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const s = amHimmel(breite, dekl, stunde);
  const [oben, unten] = bahn(breite, dekl);
  const m = mittag(breite, dekl), laenge = tageslaenge(breite, dekl);
  const [sx, sy] = p(s.o, s.n, s.h);
  const flach = Math.hypot(s.o, s.n) || 1;
  // Person 0,16 hoch; bei tiefer Sonne wird der Schatten gekappt.
  const schatten = s.hoehe > 0 ? Math.min(0.65, 0.16 / Math.tan(s.hoehe * GRAD)) : 0;
  const tag = Math.max(0, Math.min(1, (s.hoehe + 6) / 18));
  const [hx, hy] = p(-0.38, 0.2);

  const satz = m.hoehe <= 0 ? "Auch mittags bleibt die Sonne unter dem Horizont."
    : m.richtung === "senkrecht" ? "Mittags steht die Sonne fast senkrecht über dir."
      : `Mittags steht die Sonne ${Math.round(m.hoehe)}° hoch im ${m.richtung}.`;

  return (
    <figure className="m-0 min-w-0">
      <svg viewBox="-180 -165 360 265" className="w-full max-w-md mx-auto" role="img" aria-label={`Sonnenlauf in ${name}`}>
        <defs>
          <radialGradient id={`h${id}`} cy="1" r="1">
            <stop offset="0" stopColor="#38bdf8" stopOpacity={0.08 + 0.3 * tag} />
            <stop offset="1" stopColor="#1e3a8a" stopOpacity={0.06 + 0.12 * tag} />
          </radialGradient>
          <radialGradient id={`w${id}`}>
            <stop offset="0" stopColor="#4ade80" />
            <stop offset="1" stopColor="#14532d" />
          </radialGradient>
          <radialGradient id={`s${id}`}>
            <stop offset="0.2" stopColor="#fde68a" />
            <stop offset="1" stopColor="#f59e0b" stopOpacity={0} />
          </radialGradient>
        </defs>
        <path d={`M${-R} 0A${R} ${R} 0 0 1 ${R} 0Z`} fill={`url(#h${id})`} />
        <ellipse rx={R} ry={R * Math.sin(KIPPUNG)} fill={`url(#w${id})`} />
        <ellipse rx={R} ry={R * Math.sin(KIPPUNG)} fill="#020617" opacity={0.55 * (1 - tag)} />
        <path d={`M${-R} 0A${R} ${R} 0 0 1 ${R} 0`} fill="none" stroke="#bae6fd" strokeOpacity={0.35} />

        {[-NEIGUNG_ERDE, 0, NEIGUNG_ERDE].map(d => (
          <path key={d} d={bahn(breite, d)[0]} fill="none" stroke="#fde68a" strokeOpacity={0.25} strokeWidth={1} />
        ))}
        <path d={unten} fill="none" stroke="#cbd5e1" strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="1 5" strokeLinecap="round" />

        {([["N", 0, 1], ["O", 1, 0], ["S", 0, -1], ["W", -1, 0]] as const).map(([b, o, n]) => {
          const [x, y] = p(o * 0.86, n * 0.86);
          return <text key={b} x={x} y={y + 4} textAnchor="middle" fontSize={13} fontWeight={900} fill="#f1f5f9">{b}</text>;
        })}

        {schatten > 0 && (
          <path d={`M0 0L${xy((-s.o / flach) * schatten, (-s.n / flach) * schatten)}`} stroke="#052e16" strokeWidth={6} strokeLinecap="round" opacity={0.8} />
        )}
        <g transform={`translate(${hx} ${hy})`}>
          <path d="M-16 0V-17L0 -22L16 -17V0L0 4Z" fill="#fde7c3" />
          <path d="M0 4V-22L16 -17V0Z" fill="#d6b48a" />
          <path d="M-20 -15L-4 -34L6 -22L0 -20L-4 -25L-17 -13Z" fill="#b91c1c" />
          <path d="M-4 -34L10 -31L20 -16L6 -22Z" fill="#ef4444" />
          <rect x={-11} y={-11} width={7} height={7} rx={1} fill={tag < 0.5 ? "#fde047" : "#7dd3fc"} />
        </g>
        <g fill="#f8fafc">
          <path d="M-5 -13Q0 -18 5 -13L4 -6H2L2 1H.5L0 -5L-.5 1H-2V-6H-4Z" />
          <circle cy={-20} r={3.8} />
        </g>

        <path d={oben} fill="none" stroke="#fbbf24" strokeWidth={2.5} strokeLinecap="round" />
        {s.hoehe > 0 ? (
          <>
            <circle cx={sx} cy={sy} r={20} fill={`url(#s${id})`} />
            <circle cx={sx} cy={sy} r={8} fill="#fef08a" />
          </>
        ) : <circle cx={sx} cy={sy} r={6} fill="#475569" stroke="#cbd5e1" />}
      </svg>
      <figcaption className="text-xs text-slate-300 text-center">
        <p><b className="text-slate-100">{name}:</b> {satz}</p>
        {laenge >= 24 && <p className="font-bold text-amber-300">Die Sonne geht heute nicht unter.</p>}
        {laenge <= 0 && <p className="font-bold text-sky-300">Die Sonne geht heute nicht auf.</p>}
        <p className="text-slate-400">Gelb: die Bahn an diesem Tag. Blass: 21. Juni, 21. Dezember und Tagundnachtgleiche.</p>
      </figcaption>
    </figure>
  );
}
