"use client";
/**
 * Ein Jahr an einem Ort als Kurve: Tageslänge, Mittagshöhe oder Sonnenenergie,
 * immer nur eines davon (eine Achse). Antippen oder Ziehen wählt den Tag.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Knopfgruppe } from "../Bedienung";
import {
  MONATSANFAENGE, NEIGUNG_ERDE, datumsText, deklination, mittag, tagesenergie, tageslaenge,
} from "@/lib/sonnensystem/jahreszeiten";

/** Breite des Kastens in Pixeln, damit die Schrift im Diagramm auf jedem Gerät gleich groß bleibt. */
export function useBreite<T extends HTMLElement>(start = 640) {
  const ref = useRef<T>(null);
  const [breite, setBreite] = useState(start);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === "undefined") return;
    const o = new ResizeObserver(([e]) => { if (e.contentRect.width) setBreite(e.contentRect.width); });
    o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, breite] as const;
}

type Mass = "laenge" | "hoehe" | "energie";
const MASSE: Record<Mass, { name: string; einheit: string; max: number; schritt: number; wert: (breite: number, tag: number, neigung: number) => number }> = {
  laenge: { name: "Tageslänge", einheit: "h", max: 24, schritt: 6, wert: (b, t, n) => tageslaenge(b, deklination(t, n)) },
  hoehe: { name: "Mittagshöhe", einheit: "°", max: 90, schritt: 30, wert: (b, t, n) => mittag(b, deklination(t, n)).hoehe },
  energie: { name: "Energie", einheit: " kWh je m² und Tag", max: 14, schritt: 2, wert: tagesenergie },
};
const TAGE = Array.from({ length: 365 }, (_, i) => i + 1);
const HOCH = 260, LINKS = 30, RECHTS = 10, OBEN = 26, UNTEN = 22;
const zahl = (w: number) => w.toLocaleString("de-DE", { maximumFractionDigits: 1 }).replace("-", "−");

export function Tagesdiagramm({ breite, neigung, tag, onTag, name }: {
  breite: number; neigung: number; tag: number; onTag: (tag: number) => void; name: string;
}) {
  const [mass, setMass] = useState<Mass>("laenge");
  const [ref, w] = useBreite<HTMLDivElement>();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const m = MASSE[mass];
  const vergleich = Math.abs(neigung - NEIGUNG_ERDE) > 1;
  const werte = useMemo(() => TAGE.map(t => MASSE[mass].wert(breite, t, neigung)), [mass, breite, neigung]);
  const echt = useMemo(() => TAGE.map(t => MASSE[mass].wert(breite, t, NEIGUNG_ERDE)), [mass, breite]);

  const x = (t: number) => LINKS + ((t - 1) / 364) * (w - LINKS - RECHTS);
  const y = (v: number) => OBEN + (1 - v / m.max) * (HOCH - OBEN - UNTEN);
  const linie = (l: number[]) => l.map((v, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)} ${y(v).toFixed(1)}`).join("");

  const wert = werte[tag - 1];
  const text = `${datumsText(tag)}: ${zahl(wert)}${m.einheit}`;
  const setze = (t: number) => onTag(Math.max(1, Math.min(365, Math.round(t))));
  const zeige = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width) setze(1 + ((((e.clientX - r.left) / r.width) * w - LINKS) / (w - LINKS - RECHTS)) * 364);
  };
  const taste = (e: KeyboardEvent) => {
    const ziel = ({ ArrowLeft: tag - 1, ArrowDown: tag - 1, ArrowRight: tag + 1, ArrowUp: tag + 1, PageDown: tag - 30, PageUp: tag + 30, Home: 1, End: 365 } as Record<string, number>)[e.key];
    if (ziel === undefined) return;
    e.preventDefault();
    setze(ziel);
  };

  return (
    <div className="min-w-0">
      <Knopfgruppe werte={(Object.keys(MASSE) as Mass[]).map(k => ({ wert: k, name: MASSE[k].name }))} aktiv={mass} onWahl={setMass} />
      <p className="mt-2 text-xs text-slate-300">
        {m.name} in {name} <span className="text-slate-400">({mass === "laenge" ? "Stunden" : mass === "hoehe" ? "Grad" : "kWh je m² und Tag, ohne Luft und Wolken"})</span>
      </p>
      {vergleich && (
        <p className="flex flex-wrap gap-x-3 text-[11px] text-slate-300">
          <span><i className="inline-block w-4 border-t-2 border-sky-400 align-middle mr-1" />Achse {zahl(neigung)}° geneigt</span>
          <span><i className="inline-block w-4 border-t border-dashed border-slate-400 align-middle mr-1" />echte Erde (23,4°)</span>
        </p>
      )}
      <div ref={ref}>
        <svg
          viewBox={`0 0 ${w} ${HOCH}`} className="w-full cursor-crosshair select-none focus-visible:outline-2 focus-visible:outline-sky-300"
          style={{ touchAction: "none" }} role="slider" tabIndex={0} aria-label={`${m.name} übers Jahr, Tag wählen`}
          aria-valuemin={1} aria-valuemax={365} aria-valuenow={tag} aria-valuetext={text}
          onKeyDown={taste}
          onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); zeige(e); }}
          onPointerMove={e => { if (e.buttons) zeige(e); }}
        >
          <clipPath id={`t${id}`}><rect x={LINKS} y={OBEN - 2} width={w - LINKS - RECHTS} height={HOCH - OBEN - UNTEN + 4} /></clipPath>
          {Array.from({ length: m.max / m.schritt + 1 }, (_, i) => i * m.schritt).map(v => (
            <g key={v}>
              <line x1={LINKS} x2={w - RECHTS} y1={y(v)} y2={y(v)} stroke="#fff" strokeOpacity={v ? 0.08 : 0.25} />
              <text x={LINKS - 5} y={y(v) + 4} textAnchor="end" fontSize={11} fill="#94a3b8">{v}</text>
            </g>
          ))}
          {MONATSANFAENGE.map(mo => (
            <text key={mo.name} x={x(mo.tag + 14)} y={HOCH - 6} textAnchor="middle" fontSize={11} fill="#94a3b8">{mo.name.slice(0, w < 520 ? 1 : 3)}</text>
          ))}
          <g clipPath={`url(#t${id})`} fill="none" strokeLinejoin="round">
            {vergleich && <path d={linie(echt)} stroke="#94a3b8" strokeWidth={1.2} strokeDasharray="6 4" />}
            <path d={linie(werte)} stroke="#38bdf8" strokeWidth={2} />
          </g>
          <line x1={x(tag)} x2={x(tag)} y1={OBEN} y2={HOCH - UNTEN} stroke="#fcd34d" strokeOpacity={0.6} />
          <circle cx={x(tag)} cy={y(Math.max(0, Math.min(m.max, wert)))} r={5} fill="#fcd34d" stroke="#020617" strokeWidth={2} />
          {/* Am Rand kippt die Beschriftung nach innen, damit sie nicht abgeschnitten wird. */}
          <text x={x(tag)} y={14} textAnchor={x(tag) < 100 ? "start" : x(tag) > w - 100 ? "end" : "middle"} fontSize={12} fontWeight={800} fill="#f1f5f9">
            {datumsText(tag)}: {zahl(wert)}{mass === "energie" ? " kWh" : mass === "laenge" ? " h" : "°"}
          </text>
        </svg>
      </div>
    </div>
  );
}
