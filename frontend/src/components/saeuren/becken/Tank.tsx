"use client";
/**
 * Das abgedeckte Becken im Schnitt: zwei Dosierpumpen, Rührwerk, Schieber und dahinter der Fluss.
 * Mit Deckel sieht man die Farbe nicht; `offenPH` färbt das Wasser wie Universalindikator.
 */
import { useState } from "react";
import type { Dosis } from "@/lib/saeuren/becken";
import { css, farbe } from "@/lib/saeuren/indikatoren";
import { LABOR, TEILCHEN } from "../stil";
import { useTakt } from "../useTakt";

export type Schieber = "zu" | "offen" | "abgewiesen";
const ROT = TEILCHEN.h3o.fuell, BLAU = TEILCHEN.oh.fuell;

function Pumpe({ x, titel, ton, dreht }: { x: number; titel: string; ton: string; dreht: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x={-34} y={96} width={68} height={86} rx={10} fill="url(#bt-stahl)" stroke="#0a131a" />
      <rect x={-28} y={102} width={56} height={22} rx={5} fill={ton} />
      <text y={120} textAnchor="middle" fontSize={19} fontWeight={800} fill="#0d1922">{titel}</text>
      <circle cy={152} r={20} fill="#0d1922" stroke={ton} strokeWidth={3} />
      <path d="M -13 0 H 13 M 0 -13 V 13" transform={`translate(0 152) rotate(${dreht})`} stroke="#dfeaf1" strokeWidth={4} strokeLinecap="round" />
    </g>
  );
}

function Fisch({ x, y, ton, nach }: { x: number; y: number; ton: string; nach: 1 | -1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${nach} 1)`}>
      <path d="M -12 0 Q 0 -9 13 0 Q 0 9 -12 0 L -20 -7 V 7 Z" fill={ton} />
      <circle cx={6} cy={-2} r={1.8} fill="#0d1922" />
    </g>
  );
}

export function Tank({ dosen, deckel, offenPH, letzteDosis, schieber = "zu", versuch = 0 }: {
  dosen: readonly Dosis[]; deckel: boolean; offenPH: number | null; letzteDosis: Dosis | null; schieber?: Schieber;
  /** zählt Fehlversuche, damit der Schieber jedes Mal neu zuckt */ versuch?: number;
}) {
  const schluessel = `${dosen.length}|${schieber}|${versuch}`;
  const [uhr, setUhr] = useState({ schluessel: "", t: 0 });
  const t = uhr.schluessel === schluessel ? uhr.t : 0;
  useTakt(dt => setUhr(u => ({ schluessel, t: (u.schluessel === schluessel ? u.t : 0) + dt })),
    uhr.schluessel !== schluessel || uhr.t < 2.5 || schieber !== "zu");

  const fliesst = letzteDosis && t < 2 ? letzteDosis.stoff : null;
  const auf = schieber === "offen" ? Math.min(1, t) : 0;
  // Abgewiesen: Der Schieber hebt kurz an und fällt wieder zu
  const hub = schieber === "abgewiesen" ? Math.sin(Math.min(1, t / 0.8) * Math.PI) * 0.6 : auf;
  const zuletzt = dosen.length * 7;
  const spiegel = 190 - Math.min(14, dosen.reduce((a, d) => a + d.liter, 0) * 0.5);
  const inhalt = offenPH === null ? "#5d7380" : css(farbe("universal", offenPH));
  const welle = fliesst ? Math.sin(t * 14) * 3 * (1 - t / 2) : 0;
  const ruehr = fliesst ? Math.cos(t * 16) : 1;
  const beschreibung = `Becken mit 1000 Litern, ${deckel ? "abgedeckt" : "offen"}, Schieber ${schieber === "offen" ? "offen, Wasser läuft in den Fluss" : "geschlossen"}`;

  return (
    <svg viewBox="0 0 600 340" role="img" aria-label={beschreibung} className="block max-h-[52dvh] w-full rounded-xl" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="bt-himmel" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={LABOR.wand} /><stop offset="1" stopColor="#1f3a4d" /></linearGradient>
        <linearGradient id="bt-stahl" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#4a5b66" /><stop offset="0.3" stopColor="#b8c6cf" /><stop offset="0.55" stopColor={LABOR.metall} /><stop offset="1" stopColor="#3b4a54" />
        </linearGradient>
        <linearGradient id="bt-fluss" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#3f9fc4" /><stop offset="1" stopColor="#0d3b58" /></linearGradient>
        <radialGradient id="bt-licht"><stop offset="0" stopColor={LABOR.akzent} stopOpacity={0.55} /><stop offset="1" stopColor={LABOR.akzent} stopOpacity={0} /></radialGradient>
      </defs>
      <rect width={600} height={340} fill="url(#bt-himmel)" />
      {/* Werkhalle und Lampe */}
      <path d="M 0 96 H 40 V 58 L 72 76 V 58 L 104 76 V 96 H 150 V 340 H 0 Z" fill="#12222e" />
      <circle cx={540} cy={38} r={60} fill="url(#bt-licht)" />
      <path d="M 528 30 h 24 l 6 10 h -36 Z" fill="#8d9ba5" />

      {/* Fluss mit Ufer */}
      <rect x={462} y={232} width={138} height={108} fill="url(#bt-fluss)" />
      <path d={`M 462 232 q 17 ${-4 - Math.sin(t * 3) * 2} 35 0 t 35 0 t 35 0 t 33 0`} fill="none" stroke="#bfe9ff" strokeWidth={2} />
      {[478, 492, 574, 588].map((x, i) => (
        <path key={x} d={`M ${x} 340 q ${(i % 2 ? 9 : -9) + Math.sin(t * 2 + i) * 4} -22 0 ${-44 - i * 5}`} fill="none" stroke="#3fbf7f" strokeWidth={4} strokeLinecap="round" />
      ))}
      {schieber === "abgewiesen" ? (
        <><Fisch x={548 + Math.min(34, t * 30)} y={270} ton="#ffb454" nach={1} /><Fisch x={536 + Math.min(40, t * 36)} y={305} ton="#ff7b6b" nach={1} /></>
      ) : (
        <>
          <Fisch x={530 + Math.sin(t * 2) * 30 * auf} y={268 + Math.sin(t * 4) * 6 * auf} ton="#ffb454" nach={auf && Math.cos(t * 2) >= 0 ? 1 : -1} />
          <Fisch x={545 + Math.sin(t * 1.6 + 2) * 36 * auf} y={305 + Math.cos(t * 3) * 5 * auf} ton="#ff7b6b" nach={auf && Math.cos(t * 1.6 + 2) >= 0 ? 1 : -1} />
        </>
      )}

      {/* Rohre von den Pumpen */}
      {([["hcl", "M 74 96 V 66 H 190 V 112", ROT], ["naoh", "M 450 96 V 66 H 336 V 112", BLAU]] as const).map(([stoff, d, ton]) => (
        <g key={stoff} fill="none" strokeLinejoin="round">
          <path d={d} stroke="#6f828e" strokeWidth={13} />
          <path d={d} stroke="#0d1922" strokeWidth={7} />
          {fliesst === stoff && <path d={d} stroke={ton} strokeWidth={6} strokeDasharray="12 7" strokeDashoffset={-t * 90} />}
        </g>
      ))}

      {/* Becken im Schnitt */}
      <rect x={140} y={110} width={246} height={196} rx={14} fill="#0d1922" />
      <path d={`M 146 ${spiegel} q 30 ${welle} 58 0 t 58 0 t 58 0 t 60 0 V 292 q 0 8 -8 8 H 154 q -8 0 -8 -8 Z`} fill={inhalt} opacity={0.92} />
      {fliesst && <path d={`M ${fliesst === "hcl" ? 190 : 336} 112 V ${spiegel}`} stroke={fliesst === "hcl" ? ROT : BLAU} strokeWidth={5} strokeDasharray="10 5" strokeDashoffset={-t * 90} />}
      {fliesst && Array.from({ length: 12 }, (_, i) => {
        const p = (t * 0.9 + i * 0.137 + zuletzt * 0.01) % 1;
        return <circle key={i} cx={162 + ((i * 61) % 205) + Math.sin(t * 6 + i) * 4} cy={292 - p * (292 - spiegel)} r={2 + (i % 3)} fill="#ffffff" opacity={0.55 * (1 - t / 2)} />;
      })}
      <path d="M 263 92 V 274" stroke="#b8c6cf" strokeWidth={5} />
      <ellipse cx={263} cy={274} rx={Math.max(5, Math.abs(ruehr) * 34)} ry={7} fill="url(#bt-stahl)" />
      <rect x={245} y={76} width={36} height={22} rx={5} fill="url(#bt-stahl)" stroke="#0a131a" />
      <rect x={140} y={110} width={246} height={196} rx={14} fill="none" stroke="url(#bt-stahl)" strokeWidth={11} />
      {deckel ? (
        <g>
          {[0, 1, 2, 3, 4].map(i => <ellipse key={i} cx={174 + i * 44} cy={142 + (i % 2) * 9} rx={40} ry={17} fill="#c6d4dc" opacity={0.2} />)}
          <rect x={130} y={100} width={266} height={20} rx={8} fill="url(#bt-stahl)" stroke="#0a131a" />
          {[150, 176, 350, 376].map(x => <circle key={x} cx={x} cy={110} r={3} fill="#2c3b45" />)}
        </g>
      ) : <rect x={130} y={38} width={266} height={16} rx={7} fill="url(#bt-stahl)" transform="rotate(-9 130 46)" />}
      <text x={205} y={250} textAnchor="middle" fontSize={19} fontWeight={800} fill="#ffffff" opacity={0.75}>1000 L</text>
      <path d="M 158 312 v 28 M 368 312 v 28" stroke="#4a5b66" strokeWidth={14} />

      {/* Auslauf mit Schieber */}
      <path d="M 390 280 H 468" stroke="#6f828e" strokeWidth={20} />
      <path d="M 390 280 H 468" stroke="#0d1922" strokeWidth={12} />
      {auf > 0 && <path d={`M 390 280 H 468 q 16 2 18 ${34}`} fill="none" stroke={inhalt} strokeWidth={10} strokeDasharray="14 5" strokeDashoffset={-t * 80} />}
      <rect x={414} y={246 - hub * 24} width={14} height={44} rx={3} fill="url(#bt-stahl)" stroke="#0a131a" />
      <path d={`M 421 ${246 - hub * 24} V ${226 - hub * 24}`} stroke="#b8c6cf" strokeWidth={4} />
      <ellipse cx={421} cy={224 - hub * 24} rx={16} ry={5} fill="none" stroke={LABOR.akzent} strokeWidth={4} />
      <circle cx={444} cy={252} r={16} fill={schieber === "offen" ? "#5fd39a" : ROT} opacity={0.3} />
      <circle cx={444} cy={252} r={7} fill={schieber === "offen" ? "#5fd39a" : ROT} />

      <Pumpe x={74} titel="Säure" ton={ROT} dreht={fliesst === "hcl" ? t * 540 : 45} />
      <Pumpe x={450} titel="Lauge" ton={BLAU} dreht={fliesst === "naoh" ? t * 540 : 45} />
    </svg>
  );
}
