"use client";
/** Schwefel brennt im Sauerstoff unter dem Abzug, dann wird mit Wasser und Indikator geschüttelt. */
import { css, farbe } from "@/lib/saeuren/indikatoren";
import { Buehne, Flamme, Schrift, Schwaden, Steuerung, phase, useVerlauf, type SzeneProps } from "./teile";

export default function Schwefel({ bereit, onFertig }: SzeneProps) {
  const v = useVerlauf(9, onFertig);
  const brennt = v.t > 0.3 && v.t < 4.5;
  const gas = phase(v.t, 0.6, 4.5) * (1 - 0.85 * phase(v.t, 6, 8.5));
  const schuettelt = v.t > 5 && v.t < 8 ? Math.sin(v.t * 16) * 6 : 0;
  const rot = phase(v.t, 5.2, 8.2);
  const gruen = css(farbe("universal", 7)), sauer = css(farbe("universal", 2));
  return (
    <div className="flex flex-col gap-2">
      <Buehne name="Unter dem Abzug brennt Schwefel in einem Standzylinder mit Wasser und Universalindikator am Boden">
        <path d="M 62 58 L 100 22 H 260 L 298 58 Z" fill="#cfdde6" stroke="#5d6b75" strokeWidth={1.5} />
        <path d="M 62 58 V 232 M 298 58 V 232" stroke="#5d6b75" strokeWidth={6} />
        <rect x={162} y={14} width={36} height={12} fill="#8d9ba5" />
        <Schrift x={180} y={47}>Abzug</Schrift>
        <g transform={`translate(${schuettelt} 0)`}>
          <defs>
            <linearGradient id="sb-umschlag" x1="0" x2="0" y1="0" y2="1">
              <stop offset={Math.max(0, rot * 1.3 - 0.3)} stopColor={sauer} />
              <stop offset={Math.min(1, rot * 1.3)} stopColor={gruen} />
            </linearGradient>
          </defs>
          <path d="M 134 188 H 226 V 222 Q 226 230 218 230 H 142 Q 134 230 134 222 Z" fill="url(#sb-umschlag)" opacity={0.92} />
          <ellipse cx={180} cy={188} rx={46} ry={5} fill="#fff" opacity={0.35} />
          <rect x={134} y={82} width={92} height={148} rx={8} fill="url(#sb-schein)" stroke="#a9c3d2" strokeWidth={1.8} />
          <rect x={136} y={86} width={88} height={102} fill="#ffe680" opacity={0.3 * gas} />
          <Schwaden t={v.t} x={180} y={176} breite={50} hoehe={66} menge={gas} zahl={14} />
          {v.t < 4.8 && (
            <>
              <path d="M 180 60 V 148" stroke="#6c7a84" strokeWidth={4} />
              <path d="M 166 148 Q 180 168 194 148 Z" fill="#8d9ba5" stroke="#4d5a63" />
              <ellipse cx={180} cy={150} rx={10} ry={4} fill="#f4d312" />
              {brennt && <Flamme t={v.t} x={180} y={149} h={34} blau />}
            </>
          )}
          <rect x={130} y={v.t < 4.8 ? 76 : 74} width={100} height={8} rx={3} fill="#c9d8e0" stroke="#7f98a6" />
        </g>
        <Schrift x={180} y={252} farbe="#dfeaf1">{v.t < 4.8 ? "Sauerstoff" : "Wasser mit Universalindikator"}</Schrift>
      </Buehne>
      <Steuerung v={v} bereit={bereit} />
      <p role="status" className="text-sm text-muted">
        {v.ende ? "Der Schwefel ist mit blauer Flamme verbrannt. Die Lösung ist von grün nach rot umgeschlagen." : brennt ? "Der Schwefel brennt mit blauer Flamme." : v.t >= 4.5 ? "Jetzt wird geschüttelt." : ""}
      </p>
    </div>
  );
}
