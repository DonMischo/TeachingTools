"use client";
/** Zwei Töne: Der zweite lässt sich stufenlos verschieben. Die Kurve zeigt, wie stark sich die Teiltöne dabei reiben. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { FARBEN, faktor, INTERVALLE, intervallBei, kurve, schwebung, taeler, type Farbe } from "@/lib/musik/harmonie";
import { dauerton, type Dauerton } from "@/lib/musik/klang";
import { MitVerweisen } from "../Verweis";
import { useToene } from "../useToene";

const F0 = 262, BIS = 1300, B = 1000, H = 300, UNTEN = 262, OBEN = 24;
const x = (c: number) => (c / BIS) * B, y = (r: number) => UNTEN - r * (UNTEN - OBEN);

/** Eine Sekunde beider Grundtöne übereinander, stark verlangsamt gezeichnet; die Hülle ist echt. */
function Wellen({ stoesse }: { stoesse: number }) {
  const punkte = Array.from({ length: 501 }, (_, i) => {
    const t = i / 500, huelle = Math.abs(Math.cos(Math.PI * stoesse * t));
    return `${(t * 500).toFixed(1)} ${(40 - 34 * huelle * Math.sin(2 * Math.PI * 60 * t)).toFixed(1)}`;
  });
  return <svg viewBox="0 0 500 80" className="h-20 w-full text-accent" preserveAspectRatio="none" aria-hidden><path d={`M${punkte.join("L")}`} fill="none" stroke="currentColor" strokeWidth={1.4} vectorEffect="non-scaling-stroke" /></svg>;
}

export default function ZweiToene() {
  const melden = useSimMelden(), { an, spiele, aus } = useToene(), ton = useRef<Dauerton | null>(null);
  const [c, setC] = useState(702), [farbe, setFarbe] = useState<Farbe>("saite");
  const k = useMemo(() => kurve(farbe, F0, BIS), [farbe]), tal = useMemo(() => taeler(k), [k]);
  const f2 = F0 * faktor(c), hier = k[Math.min(k.length - 1, Math.round(c / 5))], stoesse = schwebung(F0, f2), { name, daneben } = intervallBei(c);
  useEffect(() => { ton.current?.setze([F0, f2]); }, [f2]);

  const klinge = (f: Farbe) => () => { ton.current = dauerton([F0, f2], f); return () => { ton.current?.stopp(); ton.current = null; }; };
  const los = () => { if (spiele("dauer", klinge(farbe))) melden.erkundet(`Zwei Töne: ${name}, ${FARBEN[farbe].name}`, "labor"); };
  const waehleFarbe = (f: Farbe) => { setFarbe(f); if (an) { aus(); setTimeout(() => spiele("dauer", klinge(f)), 0); } };
  const zieh = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.type === "pointermove" && !e.buttons) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture?.(e.pointerId);
    setC(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * BIS));
  };
  const urteil = hier.r < 0.18 ? "glatt" : hier.r < 0.45 ? "etwas rau" : "rau";

  return (
    <section className="flex flex-col gap-4" aria-label="Zwei Töne">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Klangfarbe">
        {(Object.keys(FARBEN) as Farbe[]).map(f => <button key={f} type="button" aria-pressed={farbe === f} onClick={() => waehleFarbe(f)} className={`chip min-h-10 ${farbe === f ? "chip-on" : ""}`}>{FARBEN[f].name}</button>)}
        <span className="text-sm text-muted">{FARBEN[farbe].text}</span>
      </div>

      <div className="card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" onClick={los} aria-pressed={!!an} className="btn-primary min-h-12 px-5 text-base">{an ? "Anhalten" : "Beide Töne anhören"}</button>
          <p className="text-2xl font-black tracking-tight" aria-live="polite">{name}{daneben !== 0 && <span className="text-base font-semibold text-muted"> {Math.abs(daneben)} Cent {daneben > 0 ? "höher" : "tiefer"}</span>}</p>
          <p className="text-sm text-muted tabular-nums">{F0} und {f2.toFixed(f2 - F0 < 20 ? 1 : 0).replace(".", ",")} Hertz, klingt {urteil}</p>
        </div>
        <svg viewBox={`0 0 ${B} ${H}`} className="w-full cursor-ew-resize touch-none select-none text-accent" onPointerDown={zieh} onPointerMove={zieh} aria-hidden>
          {INTERVALLE.map((n, i) => <g key={n}>
            <line x1={x(i * 100)} x2={x(i * 100)} y1={OBEN} y2={UNTEN} style={{ stroke: "var(--border)" }} />
            <text x={Math.max(5, x(i * 100))} y={H - 14} textAnchor="middle" fontSize={15} style={{ fill: "var(--text-muted)" }}>{i * 100}</text>
          </g>)}
          <path d={`M0 ${UNTEN}${k.map(p => `L${x(p.c).toFixed(1)} ${y(p.r).toFixed(1)}`).join("")}L${B} ${UNTEN}Z`} fill="currentColor" opacity={0.16} />
          <path d={`M${k.map(p => `${x(p.c).toFixed(1)} ${y(p.r).toFixed(1)}`).join("L")}`} fill="none" stroke="currentColor" strokeWidth={3} strokeLinejoin="round" />
          {tal.map(p => <circle key={p.c} cx={x(p.c)} cy={y(p.r)} r={5} stroke="currentColor" strokeWidth={2.5} style={{ fill: "var(--surface)" }} />)}
          <line x1={x(c)} x2={x(c)} y1={0} y2={UNTEN} strokeWidth={2} style={{ stroke: "var(--text)" }} />
          <circle cx={x(c)} cy={y(hier.r)} r={12} style={{ fill: "var(--text)" }} />
          <text x={8} y={18} fontSize={15} style={{ fill: "var(--text-muted)" }}>rau</text>
          <text x={8} y={UNTEN - 8} fontSize={15} style={{ fill: "var(--text-muted)" }}>glatt</text>
        </svg>
        <label className="flex flex-col gap-1 text-sm text-muted">Abstand in Cent (100 Cent sind eine Klaviertaste)
          <input type="range" min={0} max={BIS} value={c} onChange={e => setC(Number(e.target.value))} aria-valuetext={`${c} Cent, ${name}, ${urteil}`} className="h-11 w-full accent-(--accent)" />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Zu einem Intervall springen">
          {INTERVALLE.map((n, i) => <button key={n} type="button" aria-pressed={c === i * 100} onClick={() => setC(i * 100)} className={`chip min-h-9 ${c === i * 100 ? "chip-on" : ""}`}>{n}</button>)}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card flex flex-col gap-2 p-4">
          <h3 className="font-bold">Fast gleich: Die Töne schweben</h3>
          <p className="text-sm"><MitVerweisen text="Zwei beinahe gleiche Töne werden zusammen lauter und leiser. Das heißt [[schwebung|Schwebung]]." /></p>
          <div className="flex flex-wrap gap-1.5">{[1, 3, 7, 14].map(n => {
            const cent = Math.round(1200 * Math.log2((F0 + n) / F0));
            return <button key={n} type="button" aria-pressed={c === cent} onClick={() => { setC(cent); if (!an) los(); }} className={`chip min-h-10 ${c === cent ? "chip-on" : ""}`}>{n}-mal je Sekunde</button>;
          })}</div>
          {stoesse <= 20 ? <><Wellen stoesse={stoesse} /><p className="text-sm text-muted tabular-nums">Eine Sekunde: {stoesse.toFixed(1).replace(".", ",")} Stöße. Die schnellen Wellen sind zum Erkennen gedehnt.</p></>
            : <p className="text-sm text-muted">Ab ungefähr 20 Stößen je Sekunde hörst du kein Wabern mehr. Dann klingt es rau.</p>}
        </div>
        <div className="card flex flex-col gap-2 p-4">
          <h3 className="font-bold">Probier das aus</h3>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm marker:text-accent">
            <li>Zieh den Punkt in ein Tal der Kurve. Die Kreise markieren die glatten Stellen.</li>
            <li>Wechsle zum Metallstab. Die Täler wandern: Oktave und Quinte sind nicht mehr die glattesten Abstände.</li>
            <li><MitVerweisen text="Nimm das [[bonang|Bonang]]. Seine glatten Stellen passen nicht zum Klavier. Darum passt zu einem Gamelan auch eine andere Leiter." /></li>
          </ul>
          <p className="text-sm text-muted">Die Kurve ist gerechnet. Sie zeigt Rauheit im Ohr und nicht, ob dir der Klang gefällt.</p>
        </div>
      </div>
    </section>
  );
}
