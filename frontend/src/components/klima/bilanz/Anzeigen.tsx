"use client";
/** Waage, Thermometer und Temperaturkurve neben der Bühne. */
import { z } from "@/lib/bausteine/zahlen";

export function Waage({ rein, raus }: { rein: number; raus: number }) {
  const winkel = -Math.max(-16, Math.min(16, (rein - raus) * 2));
  const schale = (seite: -1 | 1) => {
    const rad = (winkel * Math.PI) / 180;
    const x = 100 + seite * 72 * Math.cos(rad), y = 34 + seite * 72 * Math.sin(rad);
    return (
      <g>
        <path d={`M ${x} ${y} l -20 30 h 40 z`} fill="none" className="stroke-current" strokeWidth={1} />
        <path d={`M ${x - 24} ${y + 30} a 24 9 0 0 0 48 0 z`} fill={seite < 0 ? "#e8b923" : "#e0602f"} />
      </g>
    );
  };
  return (
    <figure className="flex flex-col items-center min-w-0 flex-1" data-lexi="waage">
      <svg viewBox="0 0 200 92" className="w-full max-w-44 text-muted" aria-hidden>
        <path d="M 100 34 L 88 88 H 112 Z" className="fill-current" opacity={0.55} />
        <line x1={28} y1={34} x2={172} y2={34} transform={`rotate(${winkel} 100 34)`} className="stroke-current" strokeWidth={4} strokeLinecap="round" />
        <circle cx={100} cy={34} r={5} className="fill-current" />
        {schale(-1)}
        {schale(1)}
      </svg>
      <figcaption className="font-black tabular-nums whitespace-nowrap">rein {z(rein, 0)} <span className="text-muted">|</span> raus {z(raus, 0)}</figcaption>
      <span className="text-xs text-muted">Watt je Quadratmeter</span>
    </figure>
  );
}

const TIEF = -60, HOCH = 80;
const hoehe = (t: number) => 100 - ((Math.max(TIEF, Math.min(HOCH, t)) - TIEF) / (HOCH - TIEF)) * 90;

export function Thermometer({ t, heute }: { t: number; heute: number }) {
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="0 0 34 124" className="h-28 text-muted" aria-hidden>
        <rect x={11} y={4} width={12} height={104} rx={6} fill="none" className="stroke-current" strokeWidth={1.5} />
        <rect x={14} y={hoehe(t)} width={6} height={108 - hoehe(t)} fill={t < 0 ? "#4a9be0" : "#e0482f"} />
        <circle cx={17} cy={111} r={10} fill={t < 0 ? "#4a9be0" : "#e0482f"} />
        <line x1={5} y1={hoehe(heute)} x2={29} y2={hoehe(heute)} className="stroke-current" strokeWidth={1.5} strokeDasharray="3 2" />
      </svg>
      <div>
        <p className="text-2xl font-black tabular-nums whitespace-nowrap" data-testid="temperatur">{z(t, 1)} °C</p>
        <p className="text-xs text-muted">┄ heute: {z(heute, 1)} °C</p>
      </div>
    </div>
  );
}

export function Kurve({ punkte, heute }: { punkte: [number, number][]; heute: number }) {
  const werte = [...punkte.map(p => p[1]), heute];
  const min = Math.min(...werte) - 2, max = Math.max(...werte) + 2;
  const von = punkte[0][0], bis = Math.max(von + 20, punkte[punkte.length - 1][0]);
  const x = (j: number) => 4 + ((j - von) / (bis - von)) * 292, y = (t: number) => 56 - ((t - min) / (max - min)) * 52;
  return (
    <figure>
      <figcaption className="flex justify-between text-xs text-muted">
        <span>Temperatur im Lauf der Zeit</span>
        <span className="tabular-nums">{z(bis === von + 20 ? punkte[punkte.length - 1][0] : bis, 0)} Jahre</span>
      </figcaption>
      <svg viewBox="0 0 300 60" className="w-full h-12 text-muted rounded-lg border border-line bg-surface" preserveAspectRatio="none" aria-hidden>
        <line x1={4} x2={296} y1={y(heute)} y2={y(heute)} className="stroke-current" strokeDasharray="3 3" opacity={0.6} />
        <polyline points={punkte.map(([j, t]) => `${x(j)},${y(t)}`).join(" ")} fill="none" stroke="#e0602f" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
      </svg>
    </figure>
  );
}
