"use client";
/** Teil A »Natürlich oder menschengemacht?«: erst beide Anteile schätzen, dann aufdecken, dann die Stoffe. */
import { useState } from "react";
import { useSimMelden } from "@/hooks/useSimStand";
import { z } from "@/lib/bausteine/zahlen";
import { dazu, type BlattProps } from "@/lib/klima/sitzung";

const NATUR = 33, MENSCH = 1.4;
export const STOFFE_ANTEIL: [name: string, prozent: number, farbe: string][] = [
  ["Wasserdampf", 50, "#3f8fd6"], ["Wolken", 25, "#b9c9da"], ["CO₂", 19, "#e0602f"], ["andere Gase", 7, "#8d6fc0"],
];
/** Höhe im Bild: 0 bis 50 Grad Zuwachs */
const UNTEN = 390, JE_GRAD = 7.2;
const y = (grad: number) => UNTEN - grad * JE_GRAD;
const zwischen = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Rundherum: links ein Vulkan (natürliche Gase), rechts eine Stadt mit Schornsteinen, vorn die vereiste Erde */
function Landschaft() {
  const rauch = (x: number, y0: number, farbe: string) => [0, 1, 2, 3].map(i => (
    <circle key={`${x}-${i}`} cx={x + i * i * 4} cy={y0 - i * 19} r={7 + i * 4} fill={farbe} fillOpacity={0.5 - i * 0.1} />
  ));
  return (
    <g>
      {Array.from({ length: 34 }, (_, i) => (
        <circle key={i} cx={-130 + ((i * 97) % 580)} cy={8 + ((i * 53) % 130)} r={i % 5 ? 0.9 : 1.6} fill="#ffffff" fillOpacity={0.7} />
      ))}
      <path d="M -140 440 V 356 L -118 330 L -82 296 L -62 296 L -26 332 L 8 372 L 40 440 Z" fill="#4c5f7c" />
      <path d="M -82 296 L -62 296 L -50 308 L -62 316 L -72 306 L -84 318 L -96 309 Z" fill="#e2542c" />
      {rauch(-72, 280, "#dfe8f2")}
      <path d="M 280 440 V 380 L 330 362 L 400 350 L 460 358 V 440 Z" fill="#5b6f8c" />
      <g fill="#33415a">
        <rect x={318} y={332} width={44} height={52} /><rect x={366} y={318} width={13} height={64} /><rect x={386} y={306} width={13} height={76} />
        <rect x={404} y={340} width={42} height={42} /><path d="M 318 332 L 332 320 V 332 L 346 320 V 332 L 362 320 V 334 H 318 Z" />
      </g>
      <g fill="#ffd36b">{[324, 336, 348].map(x => <rect key={x} x={x} y={348} width={7} height={8} />)}{[411, 425].map(x => <rect key={x} x={x} y={350} width={7} height={8} />)}</g>
      {rauch(372, 304, "#c9b3a4")}{rauch(392, 292, "#c9b3a4")}
      <path d="M -140 440 V 404 Q 160 366 460 404 V 440 Z" fill="#e8f4fb" />
      <path d="M -120 416 l 34 -7 M 20 402 l 42 -4 M 280 401 l 38 5 M 372 412 l 44 7" stroke="#a9cfe6" strokeWidth={2} strokeLinecap="round" fill="none" />
    </g>
  );
}

export function Anteil({ aendere }: BlattProps) {
  const melden = useSimMelden();
  const [natur, setNatur] = useState(10);
  const [mensch, setMensch] = useState(5);
  const [offen, setOffen] = useState(false);
  const [stoff, setStoff] = useState<string | null>(null);
  const [zieht, setZieht] = useState<"natur" | "mensch" | null>(null);

  const grad = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return r.height ? (UNTEN - ((e.clientY - r.top) / r.height) * 440) / JE_GRAD : null;
  };
  const ziehe = (teil: "natur" | "mensch", g: number) => {
    if (teil === "natur") setNatur(Math.round(zwischen(g, 0, 45)));
    else setMensch(Math.round(zwischen(g - natur, 0, 10) * 10) / 10);
  };
  const decke = () => {
    const ok = Math.abs(natur - NATUR) <= 6 && Math.abs(mensch - MENSCH) <= 0.6;
    setOffen(true);
    melden.geloest("zukunft", ok, `Natürlich oder menschengemacht: ${z(natur, 0)} °C natürlich, ${z(mensch, 1)} °C durch Menschen`);
    aendere(alt => ({ ...alt, geloest: dazu(alt.geloest, "zukunft:anteil") }));
  };
  const griff = (teil: "natur" | "mensch", x: number, hoehe: number) => !offen && (
    <g className="cursor-grab" onPointerDown={e => { e.currentTarget.ownerSVGElement?.setPointerCapture?.(e.pointerId); setZieht(teil); }}>
      <circle cx={x} cy={y(hoehe)} r={20} fill="transparent" />
      <circle cx={x} cy={y(hoehe)} r={10} fill="#ffffff" stroke="#1b2a44" strokeWidth={3} />
    </g>
  );

  return (
    <section className="card grid items-start gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" data-lexi="anteil">
      <svg viewBox="-140 0 600 440" className={`block w-full max-h-130 rounded-xl select-none ${offen ? "" : "touch-none"}`} role="img"
        aria-label={offen ? "Temperatursäule: natürlich 33 Grad, durch Menschen 1,4 Grad" : `Temperatursäule mit deiner Schätzung: ${z(natur, 0)} Grad natürlich, ${z(mensch, 1)} Grad durch Menschen`}
        onPointerMove={e => { const g = zieht && grad(e); if (zieht && g !== null) ziehe(zieht, g); }}
        onPointerUp={() => setZieht(null)} onPointerCancel={() => setZieht(null)}>
        <defs>
          <linearGradient id="klima-himmel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b1432" /><stop offset="0.6" stopColor="#2c5f9e" /><stop offset="1" stopColor="#bfe0f5" />
          </linearGradient>
          <linearGradient id="klima-warm" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#4a9be0" /><stop offset="1" stopColor="#f3a43b" />
          </linearGradient>
        </defs>
        <rect x={-140} width={600} height={440} fill="url(#klima-himmel)" />
        <Landschaft />
        <rect x={70} y={y(50)} width={70} height={50 * JE_GRAD} rx={8} fill="rgb(255 255 255 / 0.1)" stroke="rgb(255 255 255 / 0.4)" />
        <rect x={70} y={y(natur)} width={70} height={natur * JE_GRAD} fill="url(#klima-warm)" />
        <rect x={70} y={y(natur + mensch)} width={70} height={mensch * JE_GRAD} fill="#d93a2b" />
        <g fill="#ffffff" fontSize={12} fontWeight={700}>
          <text x={105} y={24} textAnchor="middle">deine Schätzung</text>
          {offen && <text x={225} y={24} textAnchor="middle">gemessen</text>}
        </g>
        <text x={160} y={426} textAnchor="middle" fontSize={13} fontWeight={700} fill="#16324f">
          {offen ? "−18 °C ohne Treibhausgase" : "Erde ohne Treibhausgase"}
        </text>
        {offen && (
          <g>
            <rect x={190} y={y(NATUR)} width={70} height={NATUR * JE_GRAD} fill="url(#klima-warm)" />
            <rect x={190} y={y(NATUR + MENSCH)} width={70} height={MENSCH * JE_GRAD} fill="#d93a2b" />
            <g fill="#ffffff" fontSize={14} fontWeight={800} textAnchor="middle">
              <text x={225} y={y(NATUR / 2)}>+33 °C</text>
              <text x={225} y={y(NATUR / 2) + 18} fontSize={11}>natürlich</text>
              <text x={225} y={y(NATUR + MENSCH) - 22}>+1,4 °C</text>
              <text x={225} y={y(NATUR + MENSCH) - 8} fontSize={11}>durch Menschen</text>
              <text x={292} y={y(NATUR) + 5} fontSize={11}>+15 °C</text>
            </g>
          </g>
        )}
        {griff("natur", 70, natur)}
        {griff("mensch", 140, natur + mensch)}
      </svg>

      <div className="flex flex-col gap-3">
        <p className="text-sm">Ohne Treibhausgase wäre die Erde eisig. Gase in der Luft wärmen sie, und seit 1850 gibt der Mensch noch welche dazu. Schätze beides: Zieh an den weißen Griffen oder nimm die Regler.</p>
        <label className="text-sm">
          <span className="flex justify-between font-bold"><span>Natürliche Gase wärmen um</span><span className="tabular-nums">{z(natur, 0)} °C</span></span>
          <input type="range" aria-label="Schätzung natürlich" min={0} max={45} step={1} value={natur} disabled={offen} onChange={e => setNatur(Number(e.target.value))} className="accent-accent w-full" />
        </label>
        <label className="text-sm">
          <span className="flex justify-between font-bold"><span>Der Mensch hat seit 1850 dazugegeben</span><span className="tabular-nums">{z(mensch, 1)} °C</span></span>
          <input type="range" aria-label="Schätzung Mensch" min={0} max={10} step={0.1} value={mensch} disabled={offen} onChange={e => setMensch(Number(e.target.value))} className="accent-accent w-full" />
        </label>
        {!offen ? <button type="button" className="btn-primary self-start" onClick={decke}>Aufdecken</button> : (
          <>
            <p role="status" className="text-sm rounded-xl border border-line bg-surface p-3">
              Natürlich sind es rund <b>33 °C</b>, durch Menschen bisher rund <b>1,4 °C</b>. Du hattest {z(natur, 0)} °C und {z(mensch, 1)} °C.
              Der natürliche Treibhauseffekt macht die Erde bewohnbar. Der zusätzliche verschiebt das in nur 150 Jahren.
            </p>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold">Und wer macht den natürlichen Teil? Was hat den größten Anteil?</p>
              <div role="group" aria-label="Größter Anteil" className="flex flex-wrap gap-1.5">
                {["CO₂", "Methan", "Wasserdampf", "Ozon"].map(n => (
                  <button key={n} type="button" aria-pressed={stoff === n} disabled={stoff !== null} className={`chip ${stoff === n ? "chip-on" : ""}`} onClick={() => setStoff(n)}>{n}</button>
                ))}
              </div>
              {stoff && (
                <div className="flex flex-col gap-2">
                  <p className={`text-sm font-bold ${stoff === "Wasserdampf" ? "text-ok" : "text-warn"}`}>
                    {stoff === "Wasserdampf" ? "Richtig, der Wasserdampf." : "Es ist der Wasserdampf."}
                  </p>
                  <div className="flex h-6 overflow-hidden rounded-lg" aria-hidden>
                    {STOFFE_ANTEIL.map(([n, p, farbe]) => <span key={n} style={{ flexGrow: p, background: farbe }} />)}
                  </div>
                  <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                    {STOFFE_ANTEIL.map(([n, p, farbe]) => (
                      <li key={n} className="inline-flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full" style={{ background: farbe }} />{n} {p} %</li>
                    ))}
                  </ul>
                  <p className="text-sm">CO₂ ist in der Luft von <b>278</b> auf <b>427 ppm</b> gestiegen (ppm: Teilchen je Million Luftteilchen). Wird es wärmer, kommt auch mehr Wasserdampf dazu.</p>
                  <p className="text-xs text-muted">Anteile gerundet, nach Schmidt u. a. 2010.</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
