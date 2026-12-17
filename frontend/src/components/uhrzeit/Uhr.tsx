"use client";
/**
 * Die Analoguhr der Sim: ein SVG mit Himmel hinter dem Zifferblatt (Sonne, Mond, Sterne – so sieht man
 * auch, ob es Tag oder Nacht ist), farbigen Zeigern, ziehbaren Zeigerspitzen und einem Ring am Rand,
 * auf dem Tagesplan-Schritte als Farbbögen liegen (wie die Ringe im Dayroutinator).
 * Farben gehen über `style`, nicht über var() in Attributen (SVG versteht das nicht).
 */
import { useRef } from "react";
import { HILFEN_START, type Hilfen } from "@/lib/uhrzeit/stand";
import { himmelskoerper, minuteGezogen, norm, sprechen, stundeGezogen, teilVon, zeigerWinkel, type Sprechweise } from "@/lib/uhrzeit/zeit";

export { HILFEN_START as HILFEN_AUS, type Hilfen };

export type RingBlock = { von: number; bis: number; farbe: string; icon?: string; stark?: boolean; leise?: boolean };
/** Farbbögen am Rand: `spanne` Minuten ergeben einen Kreis (60 = eine Stunde, 720 = halber Tag), `von` ist der Beginn. */
export type Ring = { von: number; spanne: number; bloecke: RingBlock[] };

export const ZEIGER_STUNDE = "#dc2626";
export const ZEIGER_MINUTE = "#2563eb";

const pol = (r: number, grad: number): [number, number] => {
  const a = (grad * Math.PI) / 180;
  return [r * Math.sin(a), -r * Math.cos(a)];
};
const f = (n: number) => n.toFixed(2);

function bogen(r: number, von: number, bis: number): string {
  const sweep = Math.min(bis - von, 359.9);
  const [x0, y0] = pol(r, von), [x1, y1] = pol(r, von + sweep);
  return `M${f(x0)} ${f(y0)} A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${f(x1)} ${f(y1)}`;
}

export default function Uhr({
  minuten, onAendern, onLoslassen, raster = 1, hilfen = HILFEN_START, ring, weise = "nach", himmel = true, klein = false, label,
}: {
  minuten: number;
  /** ohne: die Uhr zeigt nur an */
  onAendern?: (m: number) => void;
  /** der Zeiger wurde losgelassen (einmal je Ziehen, nicht bei jeder Bewegung) */
  onLoslassen?: () => void;
  /** Minutenzeiger rastet auf diese Schrittweite ein (5 = Fünferschritte) */
  raster?: number;
  hilfen?: Hilfen;
  ring?: Ring;
  weise?: Sprechweise;
  himmel?: boolean;
  klein?: boolean;
  label?: string;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const t = norm(minuten);
  const w = zeigerWinkel(t);
  const teil = teilVon(t);
  const farbStunde = hilfen.farbig ? ZEIGER_STUNDE : "#111827";
  const farbMinute = hilfen.farbig ? ZEIGER_MINUTE : "#111827";

  // Zeigerwinkel aus der Mausposition: Mittelpunkt des SVG als Bezug
  const winkelAus = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    return ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
  };
  const ziehen = (welcher: "stunde" | "minute") => ({
    onPointerDown: (e: React.PointerEvent) => { (e.target as Element).setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => {
      if (!(e.target as Element).hasPointerCapture(e.pointerId) || !onAendern) return;
      const g = winkelAus(e);
      onAendern(welcher === "minute" ? minuteGezogen(t, g, raster) : stundeGezogen(t, g));
    },
    onPointerUp: (e: React.PointerEvent) => {
      const war = (e.target as Element).hasPointerCapture(e.pointerId);
      (e.target as Element).releasePointerCapture(e.pointerId);
      if (war) onLoslassen?.();
    },
  });

  const zahlen = Array.from({ length: 12 }, (_, i) => i + 1);
  const spanne = ring?.spanne ?? 60;
  return (
    <svg ref={svg} viewBox="-130 -130 260 260" role="img" aria-label={label ?? `Uhr: ${sprechen(t, weise)}`}
      className={`touch-none select-none ${klein ? "w-32 h-32" : "w-full max-w-[26rem] aspect-square"}`}>
      <defs>
        <linearGradient id={`himmel-${teil.id}${klein ? "k" : ""}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: teil.oben }} />
          <stop offset="1" style={{ stopColor: teil.unten }} />
        </linearGradient>
      </defs>

      {/* Ring für den Tagesplan */}
      {ring && (
        <g>
          <circle r={113} fill="none" style={{ stroke: "#e5e7eb", strokeWidth: 15 }} />
          {ring.bloecke.map((b, i) => {
            const g0 = ((b.von - ring.von) / spanne) * 360, g1 = ((b.bis - ring.von) / spanne) * 360;
            if (g1 <= 0 || g0 >= 360) return null;
            const a = Math.max(0, g0), z = Math.min(360, g1);
            const [ix, iy] = pol(113, (a + z) / 2);
            return (
              <g key={i}>
                <path d={bogen(113, a, z)} fill="none" style={{ stroke: b.farbe, strokeWidth: b.stark ? 17 : 15, opacity: b.leise ? 0.3 : b.stark ? 1 : 0.85 }} />
                {b.icon && z - a >= 14 && <text x={ix} y={iy} textAnchor="middle" dominantBaseline="central" fontSize="11">{b.icon}</text>}
              </g>
            );
          })}
        </g>
      )}

      {/* Zifferblatt mit Himmel */}
      <circle r={100} style={{ fill: himmel ? `url(#himmel-${teil.id}${klein ? "k" : ""})` : "#ffffff", stroke: "#1f2937", strokeWidth: 3 }} />
      {himmel && teil.sterne && [[-55, -62], [-20, -80], [40, -70], [70, -35], [-72, -20], [60, -78]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.6} style={{ fill: "#fef9c3" }} />
      ))}
      {himmel && <text x={0} y={34} textAnchor="middle" dominantBaseline="central" fontSize="20" opacity="0.85">{himmelskoerper(t)}</text>}

      {/* Striche */}
      {Array.from({ length: 60 }, (_, i) => {
        const gross = i % 5 === 0;
        const [x0, y0] = pol(gross ? 88 : 93, i * 6), [x1, y1] = pol(97, i * 6);
        return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} style={{ stroke: "#1f2937", strokeWidth: gross ? 3 : 1, strokeLinecap: "round" }} />;
      })}

      {/* Stundenzahlen */}
      {zahlen.map(n => {
        const [x, y] = pol(70, n * 30);
        return <text key={n} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="22" fontWeight="800"
          style={{ fill: hilfen.farbig ? ZEIGER_STUNDE : "#111827" }}>{n}</text>;
      })}
      {hilfen.zahlen24 && zahlen.map(n => {
        const [x, y] = pol(46, n * 30);
        return <text key={n} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="700"
          style={{ fill: "#6b7280" }}>{n + 12 === 24 ? 24 : n + 12}</text>;
      })}
      {hilfen.minutenzahlen && zahlen.map(n => {
        const [x, y] = pol(82, n * 30);
        return <text key={n} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="9" fontWeight="700"
          style={{ fill: ZEIGER_MINUTE }}>{n * 5}</text>;
      })}

      {/* Zeiger: der Stundenzeiger ist kurz und dick, der Minutenzeiger lang und dünn */}
      <line x1={0} y1={0} {...lin(pol(48, w.stunde))} style={{ stroke: farbStunde, strokeWidth: 9, strokeLinecap: "round" }} />
      <line x1={0} y1={0} {...lin(pol(80, w.minute))} style={{ stroke: farbMinute, strokeWidth: 5, strokeLinecap: "round" }} />
      <circle r={6} style={{ fill: "#111827" }} />

      {onAendern && (
        <>
          <circle {...pos(pol(80, w.minute))} r={17} style={{ fill: farbMinute, opacity: 0.18, cursor: "grab" }} {...ziehen("minute")} />
          <circle {...pos(pol(48, w.stunde))} r={17} style={{ fill: farbStunde, opacity: 0.18, cursor: "grab" }} {...ziehen("stunde")} />
        </>
      )}
    </svg>
  );
}

const lin = ([x, y]: [number, number]) => ({ x2: x, y2: y });
const pos = ([x, y]: [number, number]) => ({ cx: x, cy: y });
