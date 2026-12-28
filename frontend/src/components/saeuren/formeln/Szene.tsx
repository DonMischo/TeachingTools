"use client";
/**
 * Die Bühne zum Ausgleichen: links die Säurereste mit ihren H⁺, rechts die Metall-Ionen mit ihren OH⁻.
 * Jedes Paar fliegt zusammen und tropft als Wasser ins Glas; bleibt nichts übrig, finden sich die Ionen zum Salz.
 * Nur Schmuck: Alle Aussagen stehen als Text daneben.
 */
import { useState } from "react";
import type { BaseF, SaeureF } from "@/lib/saeuren/formeln";
import { Becherglas, GlasDefs } from "../Glas";
import { LABOR, TEILCHEN, type TeilchenFarbe } from "../stil";
import { useTakt } from "../useTakt";

const FERTIG = 1.5;
const klemme = (x: number) => Math.max(0, Math.min(1, x));
const weich = (x: number) => { const t = klemme(x); return t * t * (3 - 2 * t); };
const zwischen = (a: number, b: number, t: number) => a + (b - a) * t;
const zeile = (i: number) => 36 + i * 42;

function Kugel({ x, y, r, art, text }: { x: number; y: number; r: number; art: TeilchenFarbe | "salz"; text: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill={`url(#fs-${art})`} />
      {text && <text textAnchor="middle" y={r * 0.3} fontSize={Math.min(r * 0.85, (r * 3.2) / text.length)} fontWeight={800}
        fill={art === "salz" ? "#1d2b33" : TEILCHEN[art].schrift}>{text}</text>}
    </g>
  );
}

export function Szene({ s, b, saeuren, basen, gemischt, faellt, label }: {
  s: SaeureF; b: BaseF; saeuren: number; basen: number;
  /** zusammengegossen: Erst dann reagieren H⁺ und OH⁻ */ gemischt: boolean;
  faellt: boolean; label: string;
}) {
  const h = saeuren * s.h, oh = basen * b.oh, wasser = gemischt ? Math.min(h, oh) : 0;
  const glatt = wasser > 0 && h === oh;
  const [uhr, setUhr] = useState<{ paare: number[]; salz: number }>({ paare: [], salz: 0 });
  const paare = Array.from({ length: wasser }, (_, i) => uhr.paare[i] ?? -i * 0.08);
  const laeuft = uhr.paare.length !== wasser || paare.some(a => a < FERTIG) || (glatt ? uhr.salz < 1.2 : uhr.salz > 0);
  useTakt(dt => setUhr(u => ({
    paare: Array.from({ length: wasser }, (_, i) => Math.min(FERTIG, (u.paare[i] ?? -i * 0.08) + dt)),
    salz: glatt ? Math.min(1.2, u.salz + (u.paare.length === wasser && u.paare.every(a => a > 0.8) ? dt : 0)) : 0,
  })), laeuft);

  const salz = glatt ? weich(uhr.salz / 1.2) : 0;
  const angekommen = paare.filter(a => a >= FERTIG - 0.1).length;
  const spiegel = 392 - 14 - Math.min(60, angekommen * 3.6);

  // Ionen zusammengestellt: abwechselnd Säurerest und Metall
  const ionen: { art: TeilchenFarbe; text: string; x: number; y: number; platz: number }[] = [
    ...Array.from({ length: saeuren }, (_, i) => ({ art: "minus" as const, text: s.restFormel, x: 62, y: zeile(i), platz: 0 })),
    ...Array.from({ length: basen }, (_, i) => ({ art: "plus" as const, text: b.ion, x: 358, y: zeile(i), platz: 0 })),
  ];
  const reihenfolge = [...ionen.keys()].sort((i, j) => {
    const rang = (k: number) => (k < saeuren ? (k + 0.1) / saeuren : (k - saeuren + 0.5) / basen);
    return rang(i) - rang(j);
  });
  reihenfolge.forEach((i, platz) => { ionen[i].platz = platz; });
  const spalten = faellt ? 6 : Math.min(4, Math.ceil(Math.sqrt(ionen.length * 1.4)));
  const weite = faellt ? 28 : 40;
  const ziel = (platz: number) => {
    const reihen = Math.ceil(ionen.length / spalten), sp = platz % spalten, re = Math.floor(platz / spalten);
    return { x: 210 + (sp - (spalten - 1) / 2) * weite, y: faellt ? 376 - (reihen - 1 - re) * 24 : 140 + (re - (reihen - 1) / 2) * weite };
  };

  return (
    <svg viewBox="0 0 420 410" role="img" aria-label={label} className="mx-auto block max-h-[64dvh] w-full rounded-xl">
      <GlasDefs />
      <defs>
        {(["h3o", "oh", "minus", "plus", "wasser"] as const).map(a => (
          <radialGradient key={a} id={`fs-${a}`} cx="0.35" cy="0.3" r="0.75">
            <stop offset="0" stopColor="#fff" /><stop offset="0.3" stopColor={TEILCHEN[a].fuell} /><stop offset="1" stopColor={TEILCHEN[a].rand} />
          </radialGradient>
        ))}
        <radialGradient id="fs-salz" cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" /><stop offset="0.7" stopColor="#eef2f4" /><stop offset="1" stopColor="#9fb0ba" />
        </radialGradient>
        <radialGradient id="fs-blitz">
          <stop offset="0" stopColor="#fffbe0" /><stop offset="1" stopColor="#ffd978" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="fs-grund" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={LABOR.wandHell} /><stop offset="1" stopColor={LABOR.wand} />
        </linearGradient>
      </defs>
      <rect x={-420} width={1260} height={410} fill="url(#fs-grund)" />
      <text x={16} y={14} fontSize={11} fontWeight={800} fill={LABOR.leise}>Säure</text>
      <text x={404} y={14} fontSize={11} fontWeight={800} textAnchor="end" fill={LABOR.leise}>Lauge</text>

      <Becherglas x={106} y={300} b={208} h={98} fuell={(394 - spiegel) / 88} farbe="#4fb8e8" deckt={0.4} />
      <text x={210} y={282} textAnchor="middle" fontSize={13} fontWeight={800} fill={LABOR.schrift}>{angekommen ? `${angekommen} H₂O` : "Wasser"}</text>

      {ionen.map((ion, i) => {
        const z = ziel(ion.platz);
        return <Kugel key={`${ion.art}-${i}`} x={zwischen(ion.x, z.x, salz)} y={zwischen(ion.y, z.y, salz)} r={zwischen(18, faellt ? 14 : 19, salz)}
          art={faellt && salz > 0.7 ? "salz" : ion.art} text={ion.text} />;
      })}

      {/* Gebundene und freie H⁺ und OH⁻ */}
      {([["h3o", h, s.h, 89, 19, "H⁺"], ["oh", oh, b.oh, 331, -19, "OH⁻"]] as const).map(([art, n, je, start, schritt, text]) =>
        Array.from({ length: n }, (_, k) => {
          const x = start + (k % je) * schritt, y = zeile(Math.floor(k / je)), frei = k >= wasser;
          if (!frei) return <circle key={`${art}-${k}`} cx={x} cy={y} r={8} fill="none" stroke={LABOR.linie} strokeDasharray="2 3" />;
          return (
            <g key={`${art}-${k}`}>
              <circle cx={x} cy={y} r={15} fill={TEILCHEN[art].fuell} opacity={0.3} />
              <Kugel x={x} y={y} r={9} art={art} text={text} />
            </g>
          );
        }))}

      {paare.map((alter, k) => {
        if (alter >= FERTIG) return null;
        const a = { x: 89 + (k % s.h) * 19, y: zeile(Math.floor(k / s.h)) }, o = { x: 331 - (k % b.oh) * 19, y: zeile(Math.floor(k / b.oh)) };
        const m = { x: 210, y: (a.y + o.y) / 2 };
        if (alter < 0.6) {
          const t = weich(alter / 0.6);
          return (
            <g key={k}>
              <Kugel x={zwischen(a.x, m.x - 6, t)} y={zwischen(a.y, m.y, t)} r={9} art="h3o" text="H⁺" />
              <Kugel x={zwischen(o.x, m.x + 6, t)} y={zwischen(o.y, m.y, t)} r={9} art="oh" text="OH⁻" />
            </g>
          );
        }
        const fall = klemme((alter - 0.75) / 0.75);
        return (
          <g key={k}>
            {alter < 0.9 && <circle cx={m.x} cy={m.y} r={12 + 60 * (alter - 0.6)} fill="url(#fs-blitz)" />}
            <Kugel x={m.x} y={zwischen(m.y, spiegel, fall * fall)} r={10} art="wasser" text="H₂O" />
          </g>
        );
      })}
    </svg>
  );
}
