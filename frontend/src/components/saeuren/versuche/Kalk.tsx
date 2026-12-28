"use client";
/** Kalk in Säure: Das Gas läuft durch einen Schlauch in Kalkwasser, das milchig wird. */
import { Becherglas, Reagenzglas } from "../Glas";
import { Blasen, Buehne, Schrift, Steuerung, phase, useVerlauf, type SzeneProps } from "./teile";

function Stueck({ art, k }: { art: string; k: number }) {
  return (
    <g transform={`translate(95 204) scale(${k})`}>
      {art === "ei" ? (
        <path d="M -20 -4 Q -14 16 2 15 Q 18 13 22 -6 L 13 -1 L 8 -9 L 1 0 L -7 -8 L -12 0 Z" fill="#f3d9b6" stroke="#a8814f" />
      ) : art === "kreide" ? (
        <g transform="rotate(-14)"><rect x={-22} y={-6} width={44} height={13} rx={5} fill="#fbfbf6" stroke="#9b9b92" /></g>
      ) : (
        <>
          <path d="M -20 6 L -12 -10 L 7 -13 L 21 0 L 12 12 L -8 13 Z" fill="#e9e6e0" stroke="#8d877c" />
          <path d="M -12 -10 Q -2 0 6 -3 T 16 9" stroke="#a9a196" fill="none" />
        </>
      )}
    </g>
  );
}

export default function Kalk({ variante, auswahl, bereit, onFertig }: SzeneProps) {
  const schwach = variante === "essig";
  const v = useVerlauf(8, onFertig);
  const sprudelt = phase(v.t, 0.6, 1.4);
  const trueb = phase(v.t, 2.2, 7.5);
  return (
    <div className="flex flex-col gap-2">
      <Buehne name="Ein Kolben mit Säure und Kalk, ein Schlauch führt in ein Reagenzglas mit Kalkwasser">
        <Becherglas x={52} y={120} b={86} h={112} fuell={0.6} farbe={schwach ? "#f1ecd0" : "#cfe8f5"} deckt={0.8}>
          <Stueck art={auswahl} k={1 - 0.45 * phase(v.t, 1, 8)} />
          <Blasen t={v.t} x={95} b={46} unten={200} oben={170} zahl={schwach ? 14 : 32} tempo={schwach ? 0.8 : 1.4} menge={sprudelt} />
        </Becherglas>
        <path d="M 62 112 H 128 L 122 124 H 68 Z" fill="#8a5a3c" stroke="#4e2f1c" />
        <path d="M 95 118 V 70 Q 95 52 113 52 H 236 Q 254 52 254 70 V 205" fill="none" stroke="#5d7c8e" strokeWidth={7} strokeLinecap="round" />
        <path d="M 95 118 V 70 Q 95 52 113 52 H 236 Q 254 52 254 70 V 205" fill="none" stroke="#dfeef6" strokeWidth={4} strokeLinecap="round" />
        {sprudelt > 0 && !v.ende && <path d="M 95 118 V 70 Q 95 52 113 52 H 236 Q 254 52 254 70 V 205" fill="none" stroke="#7fb8d8" strokeWidth={3} strokeDasharray="2 16" strokeDashoffset={-v.t * 40} strokeLinecap="round" />}
        <Reagenzglas x={226} y={104} b={56} h={122} fuell={0.72} farbe="#dceef8" deckt={0.6}>
          <defs>
            <linearGradient id="sb-milch" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#fdfdf8" stopOpacity={0.95} />
              <stop offset="1" stopColor="#e9e8df" stopOpacity={1} />
            </linearGradient>
          </defs>
          <path d="M 228 139 H 280 V 198 A 26 26 0 0 1 228 198 Z" fill="url(#sb-milch)" opacity={trueb} />
          <path d="M 254 70 V 205" stroke="#8fa9b8" strokeWidth={5} opacity={0.75} />
          <Blasen t={v.t} x={254} b={22} unten={208} oben={142} zahl={schwach ? 8 : 16} menge={sprudelt * phase(v.t, 1.4, 2)} />
        </Reagenzglas>
        <Schrift x={95} y={252} farbe="#dfeaf1">{schwach ? "Essigsäure" : "Salzsäure"}</Schrift>
        <Schrift x={254} y={252} farbe="#dfeaf1">{trueb > 0.6 ? "Kalkwasser, trüb" : "Kalkwasser, klar"}</Schrift>
      </Buehne>
      <Steuerung v={v} bereit={bereit} />
      <p role="status" className="text-sm text-muted">{v.ende ? "Der Kalk sprudelt, und das Kalkwasser ist milchig weiß geworden." : ""}</p>
    </div>
  );
}
