"use client";
/** Nach der Runde: die Bestände übereinander, das Netz mit echten Flüssen, die Energie je Stufe. Alles in den drei Druckfarben. */
import { useMemo, useState } from "react";
import { ART, ARTEN, STUFE, type Art, type Rueckblick as Daten, type Stufe } from "@/lib/satt/live";
import { FARBE, SCHRIFT } from "./stil";

const B = 1000, LINKS = 64, RECHTS = 150, REIHE = 150, LUFT = 34;
const STRICH = ["", "10 6", "3 6"];
const oben: Stufe[] = [3, 2, 1];
const vonStufe = (s: Stufe) => ARTEN.filter(a => ART[a].stufe === s);

/** Schriftzüge am Linienende so schieben, dass sie sich nicht überdecken. */
export function entzerre(ys: number[], abstand: number): number[] {
  const ordnung = ys.map((y, i) => [y, i]).sort((a, b) => a[0] - b[0]), aus = [...ys];
  let letzte = -Infinity;
  for (const [y, i] of ordnung) { letzte = Math.max(y, letzte + abstand); aus[i] = letzte; }
  return aus;
}

function Kurven({ d, jahr, setJahr, zwilling }: { d: Daten; jahr: number; setJahr: (j: number) => void; zwilling: readonly Art[] }) {
  const n = d.verlauf.length - 1, max = useMemo(() => Math.ceil(Math.max(150, ...[...d.verlauf, ...(d.ohne ?? [])].flatMap(v => Object.values(v))) / 50) * 50, [d]);
  const x = (j: number) => LINKS + (j * (B - LINKS - RECHTS)) / Math.max(1, n), y = (w: number, r: number) => r * (REIHE + LUFT) + 24 + REIHE - (w / max) * REIHE;
  const H = 3 * (REIHE + LUFT) + 24, zeige = (e: React.PointerEvent<SVGSVGElement>) => {
    const k = e.currentTarget.getBoundingClientRect(), px = ((e.clientX - k.left) / k.width) * B;
    setJahr(Math.min(n, Math.max(0, Math.round(((px - LINKS) / (B - LINKS - RECHTS)) * n))));
  };
  return (
    <svg viewBox={`0 0 ${B} ${H}`} className="w-full touch-none select-none" role="img" aria-label="Bestände aller Arten über die Jahre, oben Raubtiere, in der Mitte Pflanzenfresser, unten Pflanzen. Zahlen in der Tabelle darunter."
      onPointerDown={zeige} onPointerMove={e => { if (e.pointerType === "mouse" || e.buttons) zeige(e); }}>
      {d.duerre && n > d.duerre[0] && <rect x={x(d.duerre[0])} width={x(Math.min(n, d.duerre[1])) - x(d.duerre[0])} y="0" height={H - 24} fill={FARBE[3]} opacity=".1" />}
      {d.duerre && n > d.duerre[0] && <text x={x(d.duerre[0]) + 6} y="14" fontSize="14" fontWeight="700" fill="currentColor">Dürre</text>}
      {d.wende && !d.duerre && n > d.wende && <g><line x1={x(d.wende)} x2={x(d.wende)} y1="0" y2={H - 24} stroke="currentColor" strokeDasharray="2 5" /><text x={x(d.wende) + 6} y="14" fontSize="14" fontWeight="700" fill="currentColor">ab hier fehlt eine Art</text></g>}
      {oben.map((s, r) => {
        const arten = vonStufe(s), schrift = entzerre(arten.map(a => y(d.verlauf[jahr][a], r)), 19);
        return (
          <g key={s}>
            <text x={LINKS} y={r * (REIHE + LUFT) + 14} fontSize="16" fontWeight="900" fill={SCHRIFT[s]}>{STUFE[s]}</text>
            {[0, 100, max].map(w => <g key={w}><line x1={LINKS} x2={B - RECHTS} y1={y(w, r)} y2={y(w, r)} stroke="currentColor" opacity={w === 100 ? 0.28 : 0.14} /><text x={LINKS - 8} y={y(w, r) + 5} textAnchor="end" fontSize="13" fill="currentColor" opacity=".75">{w}</text></g>)}
            {d.ohne && d.wende !== null && arten.filter(a => zwilling.includes(a)).map(a => (
              <polyline key={`z${a}`} points={d.ohne!.map((v, j) => `${x(d.wende! + j)},${y(v[a], r)}`).join(" ")} fill="none" stroke={FARBE[s]} strokeWidth="9" opacity=".24" strokeLinejoin="round" />
            ))}
            {arten.map((a, k) => (
              <g key={a}>
                <polyline points={d.verlauf.map((v, j) => `${x(j)},${y(v[a], r)}`).join(" ")} fill="none" stroke={FARBE[s]} strokeWidth={k ? 2.6 : 3.4} strokeDasharray={STRICH[k]} strokeLinejoin="round" />
                <circle cx={x(jahr)} cy={y(d.verlauf[jahr][a], r)} r="5.5" fill={FARBE[s]} stroke="#f2e8d5" strokeWidth="2" />
                <line x1={B - RECHTS + 8} x2={B - RECHTS + 34} y1={schrift[k]} y2={schrift[k]} stroke={FARBE[s]} strokeWidth="3" strokeDasharray={STRICH[k]} />
                <text x={B - RECHTS + 40} y={schrift[k] + 5} fontSize="15" fontWeight="700" fill="currentColor">{ART[a].name} {d.verlauf[jahr][a]}</text>
              </g>
            ))}
          </g>
        );
      })}
      <line x1={x(jahr)} x2={x(jahr)} y1="18" y2={H - 24} stroke="currentColor" strokeWidth="1.5" opacity=".6" />
      {d.verlauf.map((_, j) => (n <= 20 || j % 5 === 0) && <text key={j} x={x(j)} y={H - 4} textAnchor="middle" fontSize="13" fontWeight={j === jahr ? 900 : 400} fill="currentColor">{j}</text>)}
    </svg>
  );
}

function Netz({ d }: { d: Daten }) {
  const ort = (a: Art): [number, number] => { const s = ART[a].stufe, l = vonStufe(s), i = l.indexOf(a); return [s === 3 ? 170 + i * 260 : 90 + i * 210, { 3: 50, 2: 175, 1: 300 }[s]]; };
  const max = Math.max(1, ...d.fluss.map(f => (ART[f.nach].stufe === 2 ? f.menge : f.menge * 6)));
  return (
    <svg viewBox="0 0 600 345" className="w-full" role="img" aria-label={`Nahrungsnetz. ${d.fluss.map(f => `${ART[f.nach].name} frisst ${ART[f.von].name}: ${f.menge}`).join(", ")}`}>
      {d.fluss.map(f => {
        const [x1, y1] = ort(f.von), [x2, y2] = ort(f.nach), m = ART[f.nach].stufe === 2 ? f.menge : f.menge * 6, w = 2 + 15 * (m / max), dx = x2 - x1, dy = y2 - y1 + 44, l = Math.hypot(dx, dy);
        const [ex, ey] = [x2, y2 + 22], [sx, sy] = [x1, y1 - 22], [nx, ny] = [-dy / l, dx / l], [hx, hy] = [ex - (dx / l) * 14, ey - (dy / l) * 14];
        return <g key={f.von + f.nach} fill={FARBE[ART[f.von].stufe]} opacity=".85"><path d={`M${sx + nx * w / 2},${sy + ny * w / 2} L${hx + nx * w / 2},${hy + ny * w / 2} L${hx + nx * (w / 2 + 6)},${hy + ny * (w / 2 + 6)} L${ex},${ey} L${hx - nx * (w / 2 + 6)},${hy - ny * (w / 2 + 6)} L${hx - nx * w / 2},${hy - ny * w / 2} L${sx - nx * w / 2},${sy - ny * w / 2}Z`} /></g>;
      })}
      {ARTEN.map(a => { const [x, y] = ort(a); return <g key={a}><rect x={x - 62} y={y - 20} width="124" height="40" rx="5" fill={FARBE[ART[a].stufe]} /><text x={x} y={y + 6} textAnchor="middle" fontSize="18" fontWeight="800" fill="#f2e8d5">{ART[a].name}</text></g>; })}
    </svg>
  );
}

function Energie({ z }: { z: Daten["zuwachs"] }) {
  const anteil = (i: number) => (z[0] ? (100 * z[i]) / z[0] : 0), zahl = (p: number) => p.toLocaleString("de-DE", { maximumFractionDigits: p < 10 ? 1 : 0 });
  return (
    <div className="flex flex-col gap-3">
      {oben.map(s => (
        <div key={s} className="flex flex-col items-center gap-1">
          <div style={{ width: `${Math.max(0.6, anteil(s - 1))}%`, height: 34, background: FARBE[s] }} />
          <span className="text-sm"><b>{STUFE[s]}</b> {zahl(anteil(s - 1))}</span>
        </div>
      ))}
      <p className="text-sm">So viel ist auf jeder Stufe gewachsen, wenn man den Zuwachs der Pflanzen auf 100 setzt. Der Rest ging als Bewegung, Wärme und Kot verloren oder wurde nie gefressen.</p>
    </div>
  );
}

export function Rueckblick({ d, jahr, setJahr, raus }: { d: Daten; jahr: number; setJahr: (j: number) => void; raus: Art | null }) {
  const [alle, setAlle] = useState(false);
  const n = d.verlauf.length - 1, wetten = Object.entries(d.wetten).sort((a, b) => b[1] - a[1]) as [Art, number][];
  return (
    <div className="st-papier rounded-2xl p-5 flex flex-col gap-6">
      {d.antwort && (
        <div className="flex flex-col gap-2">
          <h2 className="st-holz text-3xl" style={{ color: SCHRIFT[ART[d.antwort].stufe] }}>Am stärksten traf es {ART[d.antwort].wen}.</h2>
          <p>{raus ? `Nach Jahr ${d.wende} fehlte ${ART[raus].mit}. ` : `Die Dürre begann nach Jahr ${d.wende}. `}{wetten.length ? `Getippt wurde: ${wetten.map(([a, k]) => `${ART[a].name} ${k}×`).join(", ")}.` : "Niemand hat getippt."}</p>
          <p className="text-sm">So wurde verglichen: Der Computer hat einen Zwillingswald weitergerechnet, mit euren Entscheidungen, aber {raus ? `mit ${ART[raus].name}` : "ohne Dürre"}. Seine Bestände sind die hellen, breiten Linien. Wo beide auseinandergehen, lag es vor allem am Eingriff.</p>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <h2 className="st-holz text-2xl">Wer war wann satt?</h2>
        <p className="text-sm">100 ist der Bestand am Anfang. Zieht über die Kurven, dann wird oben das passende Jahr gedruckt. Wann hatten die Pflanzenfresser ihren Höchststand, und wann die Raubtiere?</p>
        <label className="flex items-center gap-3 font-bold"><span className="whitespace-nowrap tabular-nums">Jahr {jahr}</span>
          <input type="range" className="st-regler" min={0} max={n} value={jahr} onChange={e => setJahr(+e.target.value)} data-lexi="aus" /></label>
        <div className="overflow-x-auto"><div className="min-w-[640px]"><Kurven d={d} jahr={jahr} setJahr={setJahr} zwilling={alle ? ARTEN : d.antwort ? [d.antwort] : []} /></div></div>
        {d.ohne && <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={alle} onChange={e => setAlle(e.target.checked)} data-lexi="aus" />Zwillingswald für alle Arten zeigen</label>}
        <details><summary className="cursor-pointer text-sm font-bold">Als Tabelle</summary>
          <div className="overflow-x-auto"><table className="text-sm tabular-nums mt-2"><thead><tr><th className="pr-3 text-left">Jahr</th>{ARTEN.map(a => <th key={a} className="px-2 text-right">{ART[a].name}</th>)}</tr></thead>
            <tbody>{d.verlauf.map((v, j) => <tr key={j}><td className="pr-3">{j}</td>{ARTEN.map(a => <td key={a} className="px-2 text-right">{v[a]}</td>)}</tr>)}</tbody></table></div>
        </details>
      </div>
      <div className="grid md:grid-cols-2 gap-8">
        <div className="flex flex-col gap-2"><h2 className="st-holz text-2xl">Wer hat wen gefressen?</h2><Netz d={d} /><p className="text-sm">Je dicker der Pfeil, desto mehr wurde gefressen. Die Pfeile zu den Raubtieren sind sechsfach verbreitert, sonst wären sie kaum zu sehen.</p></div>
        <div className="flex flex-col gap-2"><h2 className="st-holz text-2xl">Wo blieb die Energie?</h2><Energie z={d.zuwachs} /></div>
      </div>
    </div>
  );
}
