"use client";
/**
 * Eine Zelle auf dem Handy: ein Punkt, um ihn die Fäden (immer am selben Platz), unten die Funken.
 * Kurz tippen feuert, gedrückt halten hält still. Jedes Zeichen unterscheidet sich auch in der Form.
 */
import { useEffect, useRef, useState } from "react";
import type { MeineZelle } from "@/lib/nobody/live";
import { starteZellglut, type Zellglut } from "@/lib/nobody/zellglut";
import { FARBE } from "./stil";

/** Winkel der Fäden: gleichmäßig über dem Punkt */
const winkel = (n: number) => Array.from({ length: n }, (_, i) => -Math.PI / 2 + ((i - (n - 1) / 2) * Math.PI) / 3.2);

/** Ab so vielen Millisekunden ist es Halten statt Tippen. */
export const HALTEN_AB = 250;

export function Punkt({ zelle: z, name, tippen, halten }: {
  zelle: MeineZelle; name: string; tippen: () => void; halten: (an: boolean) => void;
}) {
  const uhr = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zustand = useRef<"los" | "unten" | "haelt">("los");
  const rufe = useRef({ tippen, halten });
  useEffect(() => { rufe.current = { tippen, halten }; });

  const leinwand = useRef<HTMLCanvasElement>(null);
  const glut = useRef<Zellglut | null>(null);
  const [glueht, setGlueht] = useState(false);
  useEffect(() => {
    const g = glut.current = leinwand.current && starteZellglut(leinwand.current);
    setGlueht(!!g);
    return () => { g?.beende(); glut.current = null; };
  }, []);
  useEffect(() => { glut.current?.setze(z, winkel(z.faeden.length)); }, [z, glueht]);

  const runter = () => {
    if (zustand.current !== "los") return;
    zustand.current = "unten";
    uhr.current = setTimeout(() => { zustand.current = "haelt"; rufe.current.halten(true); }, HALTEN_AB);
  };
  const hoch = (gilt: boolean) => {
    if (uhr.current) clearTimeout(uhr.current);
    if (zustand.current === "haelt") rufe.current.halten(false);
    else if (zustand.current === "unten" && gilt) rufe.current.tippen();
    zustand.current = "los";
  };
  useEffect(() => () => { if (uhr.current) clearTimeout(uhr.current); if (zustand.current === "haelt") rufe.current.halten(false); }, []);
  const taste = (e: React.KeyboardEvent, f: () => void) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) f(); } };

  const wach = z.faeden.some(f => f.an && !f.still);
  const zu = z.gesperrt || z.faeden.some(f => f.an && f.still);
  return (
    <button type="button" className="nb-punkt relative flex-1 min-w-0 min-h-0 flex items-center justify-center"
      aria-label={`${name}: ${zu ? "gesperrt" : z.pause ? "erschöpft" : wach ? "ein Signal ist da" : "ruhig"}, ${z.funken} Funken. Tippen feuert, Halten hält still.`}
      onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); runter(); }}
      onPointerUp={() => hoch(true)} onPointerCancel={() => hoch(false)}
      onKeyDown={e => taste(e, runter)} onKeyUp={e => taste(e, () => hoch(true))} onBlur={() => hoch(false)}
      onContextMenu={e => e.preventDefault()}>
      <span className="relative block w-full h-full max-w-[34rem] max-h-[34rem]" aria-hidden="true">
      <canvas ref={leinwand} className="absolute inset-0 w-full h-full object-contain" />
      <svg viewBox="0 0 200 200" className="relative w-full h-full">
        {z.faeden.map((f, i) => {
          const w = winkel(z.faeden.length)[i];
          const [c, s] = [Math.cos(w), Math.sin(w)];
          const farbe = f.an ? (f.still ? FARBE.still : FARBE.faden) : FARBE.matt;
          return (
            <g key={i} style={{ stroke: farbe, fill: farbe }}>
              <line x1={100 + 88 * c} y1={105 + 88 * s} x2={100 + 42 * c} y2={105 + 42 * s} strokeLinecap="round"
                opacity={glueht ? (f.an ? 0.55 : 0.4) : 1} strokeWidth={f.an ? 2 + 2.5 * f.hell : 2} strokeDasharray={f.an && f.still ? "3 7" : undefined} />
              <circle cx={100 + 88 * c} cy={105 + 88 * s} r={f.an ? 8 : 5} />
              {f.an && !f.still && (
                <circle className="nb-lauf" cx={100 + 42 * c} cy={105 + 42 * s} r="5"
                  style={{ "--vx": `${46 * c}px`, "--vy": `${46 * s}px` } as React.CSSProperties} />
              )}
            </g>
          );
        })}
        {!glueht && z.n > 0 && <circle key={z.n} className="nb-welle" cx="100" cy="105" r="34" fill="none" style={{ stroke: FARBE.faden }} strokeWidth="4" />}
        <circle className="nb-kern" cx="100" cy="105" r="30" strokeWidth="4"
          style={{ fillOpacity: glueht ? 0.25 : 1, fill: z.pause ? FARBE.matt : wach ? FARBE.faden : "#1f6f62", stroke: z.haelt ? FARBE.schrift : "transparent", transform: z.pause ? "scale(.7)" : "none" }} />
        {z.haelt && <g style={{ fill: FARBE.grund }}><rect x="89" y="93" width="8" height="24" rx="2" /><rect x="103" y="93" width="8" height="24" rx="2" /></g>}
        {zu && <circle className="nb-zu" cx="100" cy="105" r="37" fill="none" strokeWidth="6" strokeDasharray="14 6" style={{ stroke: FARBE.still }} />}
        {[0, 1, 2, 3, 4].map(i => (
          <rect key={i} x={70 + i * 13} y="164" width="8" height="8" rx="2" strokeWidth="1.5"
            style={{ stroke: FARBE.gold, fill: i < z.funken ? FARBE.gold : "transparent" }} />
        ))}
      </svg>
      </span>
    </button>
  );
}
