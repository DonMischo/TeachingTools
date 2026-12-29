/** Fünf Zeichen für »Was schwingt?«: echte Schwingungsbilder statt Farben. Zeichnen in currentColor. */
import type { Klasse } from "@/lib/musik/typen";

/** Chladni-Figur einer quadratischen Platte: Linien, auf denen der Sand liegen bleibt (marching squares). */
function chladni(n: number, m: number, k = 26): string {
  const f = (i: number, j: number) => {
    const x = i / k, y = j / k, c = Math.cos, p = Math.PI;
    return c(n * p * x) * c(m * p * y) - 0.35 * c(m * p * x) * c(n * p * y);
  };
  const s = (v: number) => (4 + (v / k) * 40).toFixed(1);
  let d = "";
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
    const e = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)];
    const kante: [number, number][] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], p: string[] = [];
    for (let q = 0; q < 4; q++) {
      const a = e[q], b = e[(q + 1) % 4];
      if (a > 0 === b > 0) continue;
      const t = a / (a - b), [x1, y1] = kante[q], [x2, y2] = kante[(q + 1) % 4];
      p.push(`${s(x1 + (x2 - x1) * t)} ${s(y1 + (y2 - y1) * t)}`);
    }
    for (let q = 0; q + 1 < p.length; q += 2) d += `M${p[q]}L${p[q + 1]}`;
  }
  return d;
}
const CHLADNI = chladni(2, 5);

const welle = (ampl: number, baeuche: number) =>
  "M" + Array.from({ length: 41 }, (_, i) => `${(4 + i).toFixed(1)} ${(24 + ampl * Math.sin((i / 40) * Math.PI * baeuche)).toFixed(1)}`).join("L");
/** Luftteilchen in einer Röhre: dicht und dünn im Wechsel */
const DICHTE = Array.from({ length: 19 }, (_, i) => 5 + i * 2.11 + 1.5 * Math.sin((i / 18) * Math.PI * 4));

export function Schwingung({ klasse, className = "h-10 w-10" }: { klasse: Klasse; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {klasse === "idio" && <><rect x={4} y={4} width={40} height={40} rx={2} opacity={0.45} /><path d={CHLADNI} /></>}
      {klasse === "membrano" && <>
        <circle cx={24} cy={24} r={20} />
        <path d="M24 4A20 20 0 0 1 24 44Z M24 13A11 11 0 0 0 24 35Z" fill="currentColor" stroke="none" opacity={0.28} />
        <circle cx={24} cy={24} r={11} strokeDasharray="2.5 3" />
        <path d="M24 4V44" strokeDasharray="2.5 3" />
      </>}
      {klasse === "chordo" && <>
        {[14, 9.5, 4.5].map((a, i) => <g key={a} opacity={[1, 0.5, 0.25][i]}><path d={welle(a, 3)} /><path d={welle(-a, 3)} /></g>)}
        <circle cx={4} cy={24} r={1.8} fill="currentColor" /><circle cx={44} cy={24} r={1.8} fill="currentColor" />
      </>}
      {klasse === "aero" && <>
        <path d="M3 12H45M3 36H45" />
        {DICHTE.map(x => <path key={x} d={`M${x.toFixed(1)} 16V32`} strokeWidth={1.2} />)}
      </>}
      {klasse === "elektro" && <>
        <path d="M4 24H44M14 6V42M24 6V42M34 6V42" opacity={0.25} strokeWidth={1} />
        <path d="M4 34L14 14V34L24 14V34L34 14V34L44 14" />
      </>}
    </svg>
  );
}
