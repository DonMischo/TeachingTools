"use client";
/** Calcium oder Branntkalk in Wasser: Die Lösung wird trüb und basisch. */
import { css, farbe, farbName, type IndikatorId } from "@/lib/saeuren/indikatoren";
import { Becherglas } from "../Glas";
import { Blasen, Buehne, Schrift, Schwaden, Steuerung, Thermometer, phase, useVerlauf, type SzeneProps } from "./teile";

export default function Lauge({ variante, auswahl, bereit, onFertig }: SzeneProps) {
  const v = useVerlauf(8, onFertig);
  const kalk = variante === "cao";
  const ind = auswahl as IndikatorId;
  const um = phase(v.t, 1.4, 6);
  const start = ind === "phenol" ? "#d8ecf6" : css(farbe(ind, 7));
  const ziel = css(farbe(ind, 12.4));
  const trueb = phase(v.t, 3, 7.5);
  // sinkt, sprudelt am Boden und wird von den Blasen nach oben getragen
  const y = 80 + 136 * phase(v.t, 0, 1.1) - 100 * phase(v.t, 2.2, 4.2) + (v.t > 4.2 ? Math.sin(v.t * 5) * 2 : 0);
  const rest = 1 - 0.55 * phase(v.t, 1.5, 8);
  return (
    <div className="flex flex-col gap-2">
      <Buehne name="Ein Becherglas mit Wasser und Indikator, hinein kommt der Calciumstoff">
        <Becherglas x={110} y={88} b={140} h={142} fuell={0.78} farbe={start} deckt={ind === "phenol" ? 0.7 : 0.85}>
          <defs>
            <linearGradient id="sb-lauge" x1="0" x2="0" y1="0" y2="1">
              <stop offset={Math.max(0, um * 1.3 - 0.3)} stopColor={ziel} stopOpacity={0.92} />
              <stop offset={Math.min(1, um * 1.3)} stopColor={ziel} stopOpacity={0} />
            </linearGradient>
          </defs>
          {um > 0 && <path d="M 112 118 H 248 V 222 Q 248 228 240 228 H 120 Q 112 228 112 222 Z" fill="url(#sb-lauge)" />}
          <path d="M 112 118 H 248 V 222 Q 248 228 240 228 H 120 Q 112 228 112 222 Z" fill="#fff" opacity={0.45 * trueb} />
          {kalk ? (
            v.t > 0 && Array.from({ length: 24 }, (_, i) => {
              const s = phase(v.t, i * 0.03, 1 + i * 0.05);
              return <circle key={i} cx={158 + ((i * 29) % 44)} cy={70 + s * (150 + (i % 5) * 2)} r={2.5 + (i % 3)} fill="#f6f4ec" stroke="#a9a596" strokeWidth={0.6} />;
            })
          ) : (
            v.t > 0 && (
              <g transform={`translate(180 ${y}) scale(${rest})`}>
                <path d="M -12 3 L -8 -8 L 5 -10 L 13 -1 L 7 9 L -7 8 Z" fill="#c3ccd1" stroke="#5f6d76" />
              </g>
            )
          )}
          {!kalk && v.t > 1 && <Blasen t={v.t} x={180} b={46} unten={y - 4} oben={120} zahl={28} tempo={1.2} />}
        </Becherglas>
        {kalk && (
          <>
            <Thermometer x={226} y={50} h={164} warm={phase(v.t, 0.8, 6)} />
            <Schwaden t={v.t} x={170} y={108} breite={80} hoehe={76} menge={phase(v.t, 2, 4) * 0.7} zahl={11} />
          </>
        )}
        <Schrift x={180} y={252} farbe="#dfeaf1">{kalk ? "Calciumoxid und Wasser" : "Calcium und Wasser"}</Schrift>
      </Buehne>
      <Steuerung v={v} bereit={bereit} />
      <p role="status" className="text-sm text-muted">
        {v.ende ? `${kalk ? "Das Thermometer ist stark gestiegen." : "Das Stück ist gesunken, hat gesprudelt und ist aufgestiegen."} Die Lösung ist trüb und jetzt ${farbName(ind, 12.4)}: basisch.` : ""}
      </p>
    </div>
  );
}
