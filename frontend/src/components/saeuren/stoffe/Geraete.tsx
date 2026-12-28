"use client";
/** Kleine Geräte für »Was ist sauer?«: Indikatorflasche als Knopf, Pipette mit Tropfen. */
import { css, farbe, type Indikator } from "@/lib/saeuren/indikatoren";
import { Flasche, GlasDefs } from "../Glas";
import { LABOR } from "../stil";

export function IndikatorKnopf({ ind, an, gesperrt, klick }: { ind: Indikator; an?: boolean; gesperrt?: boolean; klick: () => void }) {
  return (
    <button type="button" onClick={klick} disabled={gesperrt} aria-pressed={an} aria-label={`${ind.name} eintropfen`}
      className="flex min-w-0 flex-col items-center rounded-lg p-1 transition hover:-translate-y-0.5 disabled:opacity-35 disabled:hover:translate-y-0"
      style={{ background: an ? LABOR.linie : "transparent", boxShadow: an ? `0 0 14px ${LABOR.akzent}` : undefined }}>
      <svg viewBox="0 0 50 70" className="h-16 w-full" aria-hidden>
        <GlasDefs />
        <Flasche x={6} y={4} b={38} h={62} fuell={0.7} farbe={ind.id === "phenol" ? "#e9f4fa" : css(farbe(ind.id, 7))} etikett={ind.kurz.slice(0, 3)} />
      </svg>
      <span className="w-full hyphens-auto break-words text-center text-[11px] leading-tight" style={{ color: LABOR.schrift }} lang="de">{ind.kurz}</span>
    </button>
  );
}

/** `t` von 0 bis 1: drei Tropfen fallen nacheinander von (x, y) bis `ziel`. */
export function Pipette({ x, y, ziel, t, farbe: ton }: { x: number; y: number; ziel: number; t: number; farbe: string }) {
  return (
    <g aria-hidden>
      <ellipse cx={x} cy={y - 48} rx={9} ry={11} fill="#d9574c" />
      <path d={`M ${x - 6} ${y - 40} h 12 v 24 l -4 16 h -4 l -4 -16 Z`} fill="rgb(255 255 255 / 0.55)" stroke="#5d7c8e" />
      <path d={`M ${x - 4} ${y - 24} h 8 v 8 l -3 12 h -2 l -3 -12 Z`} fill={ton} />
      {[0, 0.22, 0.44].map(start => {
        const s = (t - start) / 0.5;
        return s > 0 && s < 1 ? <path key={start} d={`M ${x} ${y + s * s * (ziel - y)} q 5 8 0 11 q -5 -3 0 -11 Z`} fill={ton} stroke="#31505f" strokeWidth={0.6} /> : null;
      })}
    </g>
  );
}
