"use client";
/**
 * Klimadiagramm nach Walter und Lieth: rote Linie = Temperatur, blaue Säulen = Niederschlag, 10 °C neben 20 mm.
 * Über 100 mm ist die Skala gestaucht (dunklere Säulen). Gelb unterlegt: trockene Monate.
 * Mit `stelle` wird es zum Zeichenbrett: Säulen und Punkte lassen sich ziehen (oder mit den Pfeiltasten stellen).
 */
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { achse, arid, hoeheP, MONATE, M_KURZ, mmZu, type Werte } from "@/lib/klima/diagramm";

export const ROT = "#dc2626", BLAU = "#2f6bd0", TROCKEN = "#eab308";
type Props = {
  werte: Werte; /** zweites Klima gestrichelt darüber */ vergleich?: Werte | null;
  titel?: string; /** hervorgehobener Monat (0–11) */ monat?: number | null; onMonat?: (m: number | null) => void;
  /** trockene Monate gelb unterlegen */ trocken?: boolean;
  /** Zeichenbrett: gibt den neuen Wert, auf ganze °C oder 2 mm gerundet */ stelle?: (art: "t" | "p", monat: number, wert: number) => void; art?: "t" | "p";
  /** feste Achse, damit sich beim Ziehen oder Vergleichen nichts verschiebt */ grenzen?: { unten: number; oben: number };
  className?: string;
};
/** Zahl zum Vorlesen: Komma und echtes Minus */
const lies = (x: number) => String(x).replace(".", ",").replace("-", "−");
const W = 480, HOCH = 320, L = 42, R = 44, O = 26, U = 34;

export function Klimadiagramm({ werte, vergleich, titel, monat = null, onMonat, trocken, stelle, art = "p", grenzen, className = "" }: Props) {
  const svg = useRef<SVGSVGElement>(null), zieht = useRef<number | null>(null);
  const { unten, oben } = grenzen ?? achse(werte, ...(vergleich ? [vergleich] : []));
  const sp = (W - L - R) / 12, y = (h: number) => O + ((oben - h) / (oben - unten)) * (HOCH - O - U), x = (m: number) => L + sp * (m + 0.5);
  const linie = (w: Werte) => w.t.map((t, m) => `${x(m)},${y(t)}`).join(" ");
  const striche = Array.from({ length: (oben - unten) / 10 + 1 }, (_, i) => unten + i * 10);
  const dicht = striche.length > 11 ? 20 : 10;
  const beschreibung = MONATE.map((n, m) => `${n}: ${lies(werte.t[m])} °C, ${lies(werte.p[m])} mm`).join("; ");

  const setze = (e: PointerEvent, m: number) => {
    const r = svg.current!.getBoundingClientRect(), h = oben - (((e.clientY - r.top) / r.height) * HOCH - O) / (HOCH - O - U) * (oben - unten);
    if (art === "t") stelle!("t", m, Math.round(Math.max(unten, Math.min(oben, h))));
    else stelle!("p", m, Math.max(0, Math.round(mmZu(Math.max(0, Math.min(oben, h))) / 2) * 2));
  };
  const taste = (e: KeyboardEvent, m: number) => {
    const d = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
    if (!stelle || !d) return;
    e.preventDefault();
    if (art === "t") stelle("t", m, werte.t[m] + d); else stelle("p", m, Math.max(0, werte.p[m] + 2 * d));
  };
  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${HOCH}`} role={stelle || onMonat ? "group" : "img"} aria-label={`${titel ? titel + ". " : ""}Klimadiagramm. ${stelle ? "" : beschreibung}`} className={`w-full select-none text-fg ${stelle ? "touch-none" : ""} ${className}`}>
      {titel && <text x={W / 2} y={14} textAnchor="middle" fontSize={13} fontWeight={800} fill="currentColor">{titel}</text>}
      {trocken && werte.t.map((_, m) => arid(werte, m) && <rect key={m} x={L + sp * m} y={O} width={sp} height={HOCH - O - U} fill={TROCKEN} opacity={0.22} data-testid={`trocken-${m}`} />)}
      {monat !== null && <rect x={L + sp * monat} y={O} width={sp} height={HOCH - O - U} fill="currentColor" opacity={0.1} />}
      {striche.map(h => (
        <g key={h}>
          <line x1={L} x2={W - R} y1={y(h)} y2={y(h)} stroke="currentColor" opacity={h === 0 ? 0.8 : 0.16} strokeWidth={h === 0 ? 1.4 : 1} />
          {(h % dicht === 0) && <text x={L - 6} y={y(h) + 4} textAnchor="end" fontSize={11} fontWeight={700} fill={ROT}>{h > 50 ? "" : String(h).replace("-", "−")}</text>}
          {h >= 0 && (h % dicht === 0) && <text x={W - R + 6} y={y(h) + 4} fontSize={11} fontWeight={700} fill={BLAU}>{mmZu(h)}</text>}
        </g>
      ))}
      <text x={L - 6} y={O - 10} textAnchor="end" fontSize={11} fontWeight={800} fill={ROT}>°C</text>
      <text x={W - R + 6} y={O - 10} fontSize={11} fontWeight={800} fill={BLAU}>mm</text>
      {werte.p.map((p, m) => (
        <g key={m}>
          <rect x={x(m) - sp * 0.36} width={sp * 0.72} y={y(Math.min(50, hoeheP(p)))} height={y(0) - y(Math.min(50, hoeheP(p)))} fill={BLAU} opacity={0.75} />
          {p > 100 && <rect x={x(m) - sp * 0.36} width={sp * 0.72} y={y(hoeheP(p))} height={y(50) - y(hoeheP(p))} fill="#1e3a8a" />}
          <text x={x(m)} y={HOCH - U + 16} textAnchor="middle" fontSize={11} fontWeight={700} fill="currentColor" opacity={0.8}>{M_KURZ[m]}</text>
        </g>
      ))}
      {vergleich && vergleich.p.map((p, m) => <rect key={m} x={x(m) - sp * 0.42} width={sp * 0.84} y={y(hoeheP(p))} height={Math.max(0, y(0) - y(hoeheP(p)))} fill="none" stroke="#0f766e" strokeWidth={1.6} strokeDasharray="4 3" />)}
      {vergleich && <polyline points={linie(vergleich)} fill="none" stroke="#a21caf" strokeWidth={2} strokeDasharray="6 4" />}
      <polyline points={linie(werte)} fill="none" stroke={ROT} strokeWidth={2.6} strokeLinejoin="round" />
      {werte.t.map((t, m) => <circle key={m} cx={x(m)} cy={y(t)} r={monat === m || (stelle && art === "t") ? 5 : 3} fill={ROT} stroke="var(--surface, #fff)" strokeWidth={stelle ? 1.5 : 0} />)}
      {(stelle || onMonat) && MONATE.map((n, m) => (
        <rect key={n} x={L + sp * m} y={O} width={sp} height={HOCH - O} fill="transparent" tabIndex={0} role={stelle ? "slider" : "button"}
          aria-label={stelle ? `${n}, ${art === "t" ? "Temperatur" : "Niederschlag"}` : `${n}: ${lies(werte.t[m])} °C, ${lies(werte.p[m])} mm`}
          {...(stelle ? { "aria-valuenow": art === "t" ? werte.t[m] : werte.p[m], "aria-valuemin": art === "t" ? unten : 0, "aria-valuemax": art === "t" ? oben : mmZu(oben) } : {})}
          className={`outline-none focus-visible:stroke-current ${stelle ? "cursor-ns-resize" : "cursor-pointer"}`}
          onPointerEnter={() => onMonat?.(m)} onPointerLeave={() => onMonat?.(null)} onFocus={() => onMonat?.(m)} onClick={() => onMonat?.(m)} onKeyDown={e => taste(e, m)}
          onPointerDown={e => { if (!stelle) return; e.currentTarget.setPointerCapture?.(e.pointerId); zieht.current = m; setze(e, m); }}
          onPointerMove={e => { if (stelle && zieht.current === m) setze(e, m); }} onPointerUp={() => { zieht.current = null; }} onPointerCancel={() => { zieht.current = null; }} />
      ))}
    </svg>
  );
}
