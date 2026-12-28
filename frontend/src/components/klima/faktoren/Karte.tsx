"use client";
/** Die Bühne: gemalte Reliefkarte, Windstriche, Linien und Ströme und die Wetterstation zum Schieben. */
import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { MONATE } from "@/lib/klima/diagramm";
import { jahreszeit, kuesten, regenzone, type Gebirge, type Punkt } from "@/lib/klima/kontinent";
import { flaeche, useTakt } from "../useTakt";
import { BILD_B, BILD_H, maleKarte, maleWinde, punktBei, xVon, yVon } from "./malen";
import { breiteText } from "./ort";

export type Ebenen = { breiten: boolean; winde: boolean; strom: boolean };
type Props = { g: Gebirge; p: Punkt; pin: Punkt | null; monat: number; ebenen: Ebenen; setze: (p: Punkt) => void };

/** Westküste ohne Buchten: Mittel über rund 12 Breitengrade */
const glatt = (b: number) => [-6, -4, -2, 0, 2, 4, 6].map(d => kuesten(b + d)?.[0] ?? kuesten(b)![0]).reduce((s, x) => s + x, 0) / 7;
/** Geschwungener Pfeil entlang der Westküste, ein Stück draußen im Meer */
function strom(von: number, bis: number) {
  const q = Array.from({ length: 7 }, (_, i) => {
    const b = von + ((bis - von) * i) / 6;
    return [xVon(glatt(b) - 420), yVon(b)];
  });
  const mitte = (i: number) => `${(q[i][0] + q[i + 1][0]) / 2} ${(q[i][1] + q[i + 1][1]) / 2}`;
  return `M${q[0].join(" ")} L${mitte(0)}${[1, 2, 3, 4].map(i => ` Q${q[i].join(" ")} ${mitte(i)}`).join("")} Q${q[5].join(" ")} ${q[6].join(" ")}`;
}

export function Karte({ g, p, pin, monat, ebenen, setze }: Props) {
  const grund = useRef<HTMLCanvasElement>(null), luft = useRef<HTMLCanvasElement>(null), svg = useRef<SVGSVGElement>(null);
  const zeit = useRef(0), zieht = useRef(false), bilder = useRef(new Map<Gebirge, Uint8ClampedArray<ArrayBuffer>>());

  useEffect(() => {
    const k = grund.current?.getContext?.("2d");
    if (!k) return;
    // Erst die Seite zeigen, dann in Häppchen von höchstens 30 ms malen.
    const merke = bilder.current, fertig = merke.get(g), arbeit = fertig ? null : maleKarte(g);
    let id = 0;
    const weiter = () => {
      let bild = fertig;
      if (arbeit) {
        const bis = performance.now() + 30;
        let schritt = arbeit.next();
        while (!schritt.done && performance.now() < bis) schritt = arbeit.next();
        if (!schritt.done) { id = window.setTimeout(weiter, 0); return; }
        bild = schritt.value;
        merke.set(g, bild);
      }
      k.putImageData(new ImageData(bild!, BILD_B, BILD_H), 0, 0);
    };
    id = window.setTimeout(weiter, 0);
    return () => window.clearTimeout(id);
  }, [g]);

  const zeichne = () => {
    const f = flaeche(luft.current);
    if (!f) return;
    if (ebenen.winde) maleWinde(f.g, f.b, f.h, monat, zeit.current);
    else f.g.clearRect(0, 0, f.b, f.h);
  };
  useEffect(zeichne);
  const ruhig = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  useTakt(dt => { zeit.current += dt; zeichne(); }, ebenen.winde && !ruhig);

  const zeiger = (e: PointerEvent | MouseEvent) => {
    const r = svg.current!.getBoundingClientRect();
    if (!r.width || !r.height) return;
    setze(punktBei(((e.clientX - r.left) / r.width) * 900, ((e.clientY - r.top) / r.height) * 800));
  };
  const taste = (e: KeyboardEvent) => {
    const n = e.shiftKey ? 5 : 1;
    const d = ({ ArrowUp: [n, 0], ArrowDown: [-n, 0], ArrowLeft: [0, -100 * n], ArrowRight: [0, 100 * n] } as Record<string, number[]>)[e.key];
    if (!d) return;
    e.preventDefault();
    setze({ breite: p.breite + d[0], km: p.km + d[1] });
  };
  const sonne = yVon(23.4 * jahreszeit(monat)), x = xVon(p.km), y = yVon(p.breite);

  return (
    <div className="relative aspect-[9/8] w-full overflow-hidden rounded-xl" data-lexi="karte">
      <canvas ref={grund} width={BILD_B} height={BILD_H} className="absolute inset-0 size-full" aria-hidden="true" />
      <canvas ref={luft} className="absolute inset-0 size-full" aria-hidden="true" />
      <svg ref={svg} viewBox="0 0 900 800" className="absolute inset-0 size-full select-none" role="group" aria-label={`Karte eines erfundenen Kontinents, ${MONATE[monat]}`} onClick={zeiger}>
        <rect x="0" y={yVon(regenzone(monat) + 6)} width="900" height={yVon(-6) - yVon(6)} fill="#bfdbfe" opacity="0.2" pointerEvents="none" />
        {ebenen.breiten && (
          <g pointerEvents="none" fontSize="24" fontWeight="700" fill="#ffffff" stroke="#0f172a" strokeWidth="3" paintOrder="stroke">
            {([[0, "Äquator", ""], [23.4, "Wendekreis", "10 8"], [-23.4, "Wendekreis", "10 8"], [66.6, "Polarkreis", "3 7"]] as const).map(([b, name, strich]) => (
              <g key={b}>
                <line x1="0" x2="900" y1={yVon(b)} y2={yVon(b)} stroke="#ffffff" strokeWidth={b === 0 ? 2.5 : 1.6} strokeDasharray={strich} />
                <text x="892" y={yVon(b) - 6} textAnchor="end">{name}</text>
              </g>
            ))}
            {([[72, "Polarzone"], [45, "gemäßigte Zone"], [10, "Tropenzone"], [-42, "gemäßigte Zone"]] as const).map(([b, name]) => <text key={b} x="8" y={yVon(b)}>{name}</text>)}
          </g>
        )}
        {ebenen.strom && (
          <g pointerEvents="none" fill="none" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
            <defs>
              {([["kalt", "#38bdf8"], ["warm", "#ef4444"]] as const).map(([id, farbe]) => (
                <marker key={id} id={`klima-strom-${id}`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto"><path d="M0 0 10 5 0 10Z" fill={farbe} /></marker>
              ))}
            </defs>
            <path d={strom(31, 12)} stroke="#38bdf8" markerEnd="url(#klima-strom-kalt)" />
            <path d={strom(-31, -12)} stroke="#38bdf8" markerEnd="url(#klima-strom-kalt)" />
            <path d={strom(46, 64)} stroke="#ef4444" markerEnd="url(#klima-strom-warm)" />
          </g>
        )}
        <g pointerEvents="none" transform={`translate(700 ${sonne})`}>
          {Array.from({ length: 8 }, (_, i) => <line key={i} x1="0" y1="-19" x2="0" y2="-27" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" transform={`rotate(${i * 45})`} />)}
          <circle r="14" fill="#fde047" stroke="#f59e0b" strokeWidth="3" />
        </g>
        {pin && <g pointerEvents="none" transform={`translate(${xVon(pin.km)} ${yVon(pin.breite)})`}><line y2="-30" stroke="#0f172a" strokeWidth="4" /><path d="M0 -30 22 -23 0 -15Z" fill="#a21caf" stroke="#ffffff" strokeWidth="2" /></g>}
        <g transform={`translate(${x} ${y})`} tabIndex={0} role="button" className="cursor-grab touch-none outline-none [&:focus-visible>circle[data-ring]]:stroke-[#fde047]"
          aria-label={`Wetterstation, ${breiteText(p.breite)}. Ziehe sie oder schiebe sie mit den Pfeiltasten.`} onKeyDown={taste}
          onPointerDown={e => { e.stopPropagation(); zieht.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); }}
          onPointerMove={e => { if (zieht.current) zeiger(e); }} onPointerUp={() => { zieht.current = false; }} onPointerCancel={() => { zieht.current = false; }}>
          <circle r="56" fill="transparent" />
          <circle data-ring r="34" fill="#ffffff" fillOpacity="0.28" stroke="#ffffff" strokeWidth="3" />
          <ellipse cy="15" rx="24" ry="6" fill="#0f172a" opacity="0.35" />
          <path d="M-16 -4H8V14H-16Z" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
          <path d="M-21 -3 -4 -19 13 -3Z" fill="#dc2626" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
          <path d="M-8 14V3H0V14" fill="#92400e" />
          <path d="M18 15V-22M10 -22H26" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          <circle cx="10" cy="-22" r="4" fill="#fbbf24" /><circle cx="26" cy="-22" r="4" fill="#fbbf24" />
        </g>
      </svg>
    </div>
  );
}
