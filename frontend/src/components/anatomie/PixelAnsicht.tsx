"use client";
/**
 * Schichten-Betrachter der Sim »Anatomie«: ein Pixelbild auf dunkler Bühne, Teile antippen,
 * mit der Röntgenlinse eine Schicht tiefer schauen, Beschriftung in Spalten (breit) oder als
 * nummerierte Marken mit Legende (schmal). Maus, Finger und Tastatur.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { beschrifte, flecken, inLinse, nummern, sichtbar, treffer } from "@/lib/anatomie/bild";
import { name, teil, type Namen } from "@/lib/anatomie/teile";
import type { Klasse, PixelBild, TeilImBild } from "@/lib/anatomie/typen";
import { male } from "./Leinwand";
import { usePixelMass } from "./usePixelMass";
import { fadenkreuz, farbe, hervorgehoben, linseAuf } from "./zeichnen";

export type Schicht = {
  id: string; name: string; bild: PixelBild;
  /** Antippbar, aber hier ohne Beschriftung und nicht im Spiel gefragt (feste Liste, nicht bei jedem Rendern neu). */
  ohne?: string[];
};

const BREIT = 720, SPALTE = 150, LUECKE = 16, ZEILE = 32, RAND = 12;
/** So weit sitzt die Linse beim Ziehen über dem Finger (CSS-Pixel). */
const UEBER_FINGER = 34;
/** Höhe des Namensschilds (CSS-Pixel). */
const SCHILD = 20;
const DUNKEL = "rgba(15,23,42,0.75)";
const SCHRITTE: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Vergrößerung, bei der das Bild ungefähr ins Fenster passt, gerundet auf ganze Gerätepunkte. */
function fensterStufe(hoehe: number) {
  const dpr = window.devicePixelRatio || 1;
  return Math.min(4, Math.max(1, Math.round(((0.85 * window.innerHeight) / hoehe) * dpr)) / dpr);
}

/** Schiebt Marken, die sich überdecken, ein Stück auseinander. */
function auseinander(punkte: { x: number; y: number }[], abstand: number, breite: number, hoehe: number) {
  const p = punkte.map(q => ({ ...q }));
  for (let runde = 0; runde < 20; runde++) {
    for (let i = 0; i < p.length; i++) {
      for (let j = i + 1; j < p.length; j++) {
        const dx = p[j].x - p[i].x || 0.1, dy = p[j].y - p[i].y, d = Math.hypot(dx, dy);
        if (d >= abstand) continue;
        const s = (abstand - d) / 2 / d;
        p[i].x -= dx * s; p[i].y -= dy * s;
        p[j].x += dx * s; p[j].y += dy * s;
      }
    }
    for (const q of p) {
      q.x = Math.max(abstand / 2, Math.min(breite - abstand / 2, q.x));
      q.y = Math.max(abstand / 2, Math.min(hoehe - abstand / 2, q.y));
    }
  }
  return p;
}

export function PixelAnsicht({ ebenen, namen, klasse, gewaehlt, onWahl, linse, linsenRadius = 36, ebene, onEbene, beschriftet: mitSchrift, hinweis, stumm, passend, ab = 0 }: {
  /** Von außen nach innen, alle gleich groß. */
  ebenen: Schicht[];
  namen: Namen;
  klasse: Klasse;
  gewaehlt: TeilImBild | null;
  onWahl: (t: TeilImBild | null) => void;
  linse: boolean;
  linsenRadius?: number;
  ebene: number;
  onEbene?: (i: number) => void;
  beschriftet: boolean;
  hinweis?: ReactNode;
  /** Verrät nichts (Spiel »Finde es!«): kein Namensschild, keine Ansage, keine Beschriftung. */
  stumm?: boolean;
  /** Hohe Bilder nur so groß, dass sie ungefähr ins Fenster passen. */
  passend?: boolean;
  /** Beschriftet werden nur Teile mit mindestens so vielen Bildpunkten. */
  ab?: number;
}) {
  const beschriftet = mitSchrift && !stumm;
  const { bild, ohne } = ebenen[ebene];
  const { breite, hoehe } = bild;
  // Breit: Spalten links und rechts vom Bild, sonst Marken und Legende darunter.
  const { ref, platz, cssBreite, stufe } = usePixelMass(breite, passend ? fensterStufe(hoehe) : 4, w => (w < BREIT ? 0 : 2 * (beschriftet ? SPALTE + LUECKE : RAND)));
  const cssHoehe = hoehe * stufe;

  const marken = useMemo(() => {
    const jeTeil = new Map<string, ReturnType<typeof flecken>[number]>();
    for (const f of flecken(bild)) {
      const id = bild.teile[f.nr - 1].teil;
      if (teil(id).klasse <= klasse && !ohne?.includes(id) && f.punkte >= ab && f.punkte > (jeTeil.get(id)?.punkte ?? 0)) jeTeil.set(id, f);
    }
    return [...jeTeil].map(([id, f]) => ({ id, x: f.ankerX + 0.5, y: f.ankerY + 0.5 }))
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map((m, i) => ({ ...m, nr: i + 1 }));
  }, [bild, klasse, ab, ohne]);
  const breit = beschriftet && platz >= BREIT && Math.ceil(marken.length / 2) * ZEILE <= cssHoehe;

  const canvas = useRef<HTMLCanvasElement>(null);
  const [ort, setOrt] = useState(() => ({ x: Math.round(breite / 2), y: Math.round(hoehe / 2) }));
  const [tasten, setTasten] = useState(false);
  const [schwebt, setSchwebt] = useState<{ x: number; y: number; text: string } | null>(null);
  const zeiger = useRef({ art: "mouse", unten: false, gezogen: false, x: 0, y: 0 });

  const lupe = linse ? { ...ort, r: linsenRadius } : null;

  useEffect(() => {
    const akzent = farbe(canvas.current ? getComputedStyle(canvas.current).getPropertyValue("--accent") : "");
    let farben = hervorgehoben(bild, gewaehlt, akzent);
    if (linse) {
      farben = farben.slice();
      const innen = ebenen[Math.min(ebene + 1, ebenen.length - 1)].bild;
      linseAuf(farben, hervorgehoben(innen, gewaehlt, akzent), breite, hoehe, { ...ort, r: linsenRadius });
    } else if (tasten) {
      farben = farben.slice();
      fadenkreuz(farben, breite, hoehe, ort.x, ort.y);
    }
    male(canvas.current, farben, breite, hoehe);
  }, [ebenen, ebene, bild, gewaehlt, linse, linsenRadius, ort, tasten, breite, hoehe]);

  /** Bildpunkt unter dem Zeiger; `hoeher` in CSS-Pixeln (Linse über dem Finger). */
  const punkt = (e: { clientX: number; clientY: number }, hoeher = 0) => {
    const r = canvas.current!.getBoundingClientRect();
    const klemme = (v: number, max: number) => Math.max(0, Math.min(max - 1, Math.floor(v)));
    return {
      x: klemme(((e.clientX - r.left) / r.width) * breite, breite),
      y: klemme(((e.clientY - hoeher - r.top) / r.height) * hoehe, hoehe),
      mass: r.width / breite,
    };
  };

  const teilAn = (x: number, y: number, l: typeof lupe, toleranz: number): TeilImBild | null => {
    const b = ebenen[sichtbar(ebenen.length, ebene, l, x, y)].bild;
    const id = treffer(b, x, y, toleranz);
    return id ? b.teile[id - 1] : null;
  };

  const runter = (e: PointerEvent) => {
    zeiger.current = { art: e.pointerType, unten: true, gezogen: false, x: e.clientX, y: e.clientY };
    setTasten(false);
    if (linse) e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const bewegt = (e: PointerEvent) => {
    const z = zeiger.current;
    if (z.unten && Math.hypot(e.clientX - z.x, e.clientY - z.y) > 8) z.gezogen = true;
    if (e.pointerType === "touch") {
      if (linse && z.gezogen && z.unten) {
        const p = punkt(e, UEBER_FINGER);
        setOrt({ x: p.x, y: p.y });
      }
      return;
    }
    const p = punkt(e);
    if (linse) setOrt({ x: p.x, y: p.y });
    const t = teilAn(p.x, p.y, linse ? { x: p.x, y: p.y, r: linsenRadius } : null, 1);
    setSchwebt(t ? { x: (p.x + 0.5) * stufe, y: (p.y + 0.5) * stufe, text: name(teil(t.teil), namen) } : null);
  };
  const hoch = () => { zeiger.current.unten = false; };

  const klick = (e: MouseEvent) => {
    const z = zeiger.current;
    if (z.gezogen) { z.gezogen = false; return; }
    const p = punkt(e);
    const finger = z.art === "touch";
    const toleranz = Math.max(2, Math.round((finger ? 14 : 4) / (p.mass || 1)));
    if (linse && finger) {
      // Auf die Linse getippt: was unter ihrer Mitte liegt. Daneben: die Linse springt dorthin.
      if (lupe && inLinse(lupe, p.x, p.y)) onWahl(teilAn(lupe.x, lupe.y, lupe, toleranz));
      else setOrt({ x: p.x, y: p.y });
      return;
    }
    setOrt({ x: p.x, y: p.y });
    onWahl(teilAn(p.x, p.y, linse ? { x: p.x, y: p.y, r: linsenRadius } : null, toleranz));
  };

  const taste = (e: KeyboardEvent) => {
    const s = SCHRITTE[e.key];
    if (s) {
      e.preventDefault();
      const weit = e.shiftKey ? 1 : 4;
      setTasten(true);
      setSchwebt(null);
      setOrt(o => ({
        x: Math.max(0, Math.min(breite - 1, o.x + s[0] * weit)),
        y: Math.max(0, Math.min(hoehe - 1, o.y + s[1] * weit)),
      }));
    } else if (e.key === "Enter") {
      e.preventDefault();
      onWahl(teilAn(ort.x, ort.y, lupe, 2));
    }
  };

  // Gehört das gewählte Teil nicht zur sichtbaren Schicht?
  const woanders = gewaehlt && !nummern(bild, gewaehlt.teil, gewaehlt.seite).length
    ? ebenen.findIndex(s => nummern(s.bild, gewaehlt.teil, gewaehlt.seite).length > 0)
    : -1;
  const ansage = gewaehlt
    ? `Gewählt: ${name(teil(gewaehlt.teil), namen)}${gewaehlt.seite ? `, ${gewaehlt.seite}` : ""}.`
      + (woanders >= 0 ? ` Zu sehen in der Schicht »${ebenen[woanders].name}«.` : "")
    : "";

  const links = SPALTE + LUECKE;
  const zeilen = breit
    ? beschrifte(marken.map(m => ({ nr: m.nr, x: m.x * stufe, y: m.y * stufe })), cssHoehe, ZEILE, cssBreite)
    : [];
  const runde = beschriftet && !breit
    ? auseinander(marken.map(m => ({ x: m.x * stufe, y: m.y * stufe })), 22, cssBreite, cssHoehe)
    : [];
  const gewaehltId = gewaehlt?.teil;

  /** Namensschild: neben dem Zeiger, mit Linse über dem Ring (oben ohne Platz: darunter). */
  const schildOrt = (p: { x: number; y: number }) => {
    if (!linse) return { left: p.x, top: p.y, transform: `translate(${p.x > cssBreite / 2 ? "-100%" : "0"}, -170%)` };
    const mitte = (ort.x + 0.5) * stufe;
    const oben = (ort.y - linsenRadius - 3) * stufe - 4;
    const passt = oben >= SCHILD;
    const quer = mitte < cssBreite / 4 ? "0" : mitte > (cssBreite * 3) / 4 ? "-100%" : "-50%";
    return {
      left: mitte, top: passt ? oben : (ort.y + linsenRadius + 4) * stufe + 4,
      transform: `translate(${quer}, ${passt ? "-100%" : "0"})`,
    };
  };

  return (
    <div ref={ref} className="w-full min-w-0 flex flex-col gap-2">
      <div className="rounded-2xl overflow-hidden flex justify-center" style={{
        background: "radial-gradient(ellipse at 50% 45%, rgba(255,255,255,0.07), rgba(0,0,0,0.35) 100%), #1b2233",
        // schmal ohne Rand: jeder Punkt Breite zählt
        padding: platz < BREIT ? 0 : `${RAND}px 0`,
      }}>
        <div className="relative" style={{ width: breit ? cssBreite + 2 * links : cssBreite, height: cssHoehe }}>
          <div role="application" tabIndex={0} onKeyDown={taste}
            aria-label="Bild zum Erkunden. Pfeiltasten bewegen die Linse oder das Fadenkreuz um 4 Punkte, mit Umschalttaste um 1. Eingabetaste wählt das Teil."
            className="absolute top-0" style={{ left: breit ? links : 0, width: cssBreite, height: cssHoehe }}>
            <canvas ref={canvas} width={breite} height={hoehe} className="block cursor-crosshair select-none"
              onPointerDown={runter} onPointerMove={bewegt} onPointerUp={hoch} onPointerCancel={hoch}
              onPointerLeave={() => setSchwebt(null)} onClick={klick}
              style={{ width: cssBreite, height: cssHoehe, imageRendering: "pixelated", touchAction: linse ? "none" : "manipulation" }} />
            {schwebt && !stumm && (
              <span aria-hidden data-testid="schild" className="absolute pointer-events-none whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-bold"
                style={{ background: "#f8fafc", color: "#0f172a", ...schildOrt(schwebt) }}>
                {schwebt.text}
              </span>
            )}
          </div>

          {breit && (
            <svg aria-hidden className="absolute inset-0 pointer-events-none" width="100%" height="100%">
              {zeilen.map(z => {
                const m = marken[z.nr - 1];
                const l = z.seite === "l";
                const von = l ? SPALTE : links + cssBreite + LUECKE;
                const kante = l ? links : links + cssBreite;
                const [x, y] = [links + m.x * stufe, m.y * stufe];
                const hell = m.id === gewaehltId ? "#fde68a" : "#e2e8f0";
                const punkte = `${von},${z.y} ${kante},${z.y} ${x},${y}`;
                return (
                  <g key={m.id}>
                    {/* dunkel unterlegt, sonst verschwindet die Linie auf hellem Gewebe */}
                    <polyline points={punkte} style={{ stroke: DUNKEL, strokeWidth: 3, fill: "none" }} />
                    <polyline points={punkte} style={{ stroke: hell, strokeWidth: 1, fill: "none" }} />
                    <circle cx={x} cy={y} r={3.25} style={{ fill: hell, stroke: DUNKEL, strokeWidth: 1.5 }} />
                  </g>
                );
              })}
            </svg>
          )}
          {zeilen.map(z => {
            const m = marken[z.nr - 1];
            const l = z.seite === "l";
            const an = m.id === gewaehltId;
            return (
              <button key={m.id} type="button" onClick={() => onWahl({ teil: m.id })} aria-pressed={an}
                className={`absolute -translate-y-1/2 rounded-md px-1.5 py-0.5 text-xs font-bold leading-tight ${l ? "text-right" : "text-left"}`}
                style={{
                  top: z.y, [l ? "left" : "right"]: 0, width: SPALTE,
                  background: an ? "#fde68a" : "transparent", color: an ? "#0f172a" : "#e2e8f0",
                }}>
                {name(teil(m.id), namen)}
              </button>
            );
          })}

          {runde.map((p, i) => {
            const an = marken[i].id === gewaehltId;
            return (
              <button key={marken[i].id} type="button" tabIndex={-1} aria-hidden onClick={() => onWahl({ teil: marken[i].id })}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full text-[11px] font-black leading-none"
                style={{ left: p.x, top: p.y, background: an ? "#fde68a" : "#f8fafc", color: "#0f172a", border: "1px solid #0f172a" }}>
                {marken[i].nr}
              </button>
            );
          })}
        </div>
      </div>

      {/* Schmal steht die Karte weit unter dem Bild, darum kommt die Erklärung gleich hier. */}
      {!stumm && (
        <p aria-live="polite" className="text-sm">
          {ansage}{gewaehlt && <span className="lg:hidden"> {teil(gewaehlt.teil).text}</span>}
        </p>
      )}
      {!stumm && woanders >= 0 && onEbene && (
        <button type="button" className="btn-secondary self-start" onClick={() => onEbene(woanders)}>
          Zur Schicht »{ebenen[woanders].name}«
        </button>
      )}
      {hinweis}

      {beschriftet && !breit && (
        <ol aria-label="Legende" className="flex flex-wrap gap-1">
          {marken.map(m => (
            <li key={m.id}>
              <button type="button" onClick={() => onWahl({ teil: m.id })} aria-pressed={m.id === gewaehltId}
                className={`chip ${m.id === gewaehltId ? "chip-on" : ""}`}>
                {m.nr} · {name(teil(m.id), namen)}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
