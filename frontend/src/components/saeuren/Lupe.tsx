"use client";
/** Runder oder eckiger Blick auf die Teilchen einer `Teilchenwelt`: Ionen mit Ladung, Blitz bei jeder Reaktion. */
import { useRef } from "react";
import { radius, type Teil, type Teilchenwelt } from "@/lib/saeuren/teilchenwelt";
import { TEILCHEN, type TeilchenFarbe } from "./stil";
import { flaeche, useTakt } from "./useTakt";

export const teilFarbe = (t: Pick<Teil, "art" | "ladung">): TeilchenFarbe =>
  t.art === "ion" || (t.art === "molekuel" && t.ladung !== 0) ? (t.ladung > 0 ? "plus" : "minus") : t.art;

/** Eine Teilchenkugel mit Glanz und Beschriftung; auch für andere Blätter. */
export function kugel(g: CanvasRenderingContext2D, x: number, y: number, r: number, farbe: TeilchenFarbe, text: string, deckt = 1) {
  const f = TEILCHEN[farbe];
  g.globalAlpha = deckt;
  const v = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  v.addColorStop(0, "#ffffff"); v.addColorStop(0.28, f.fuell); v.addColorStop(1, f.rand);
  g.fillStyle = v;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  if (text && r > 7) {
    let s = r * 0.86;
    g.font = `800 ${s}px system-ui, sans-serif`;
    const b = g.measureText(text).width, platz = r * 1.72;
    if (b > platz) { s *= platz / b; g.font = `800 ${s}px system-ui, sans-serif`; }
    if (s >= 5.5) {
      g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = Math.max(1.5, s * 0.24); g.strokeStyle = "rgb(255 255 255 / 0.72)"; g.lineJoin = "round";
      g.strokeText(text, x, y + s * 0.04);
      g.fillStyle = f.schrift;
      g.fillText(text, x, y + s * 0.04);
    }
  }
  g.globalAlpha = 1;
}

export function zeichneWelt(g: CanvasRenderingContext2D, welt: Teilchenwelt, b: number, h: number, zeit: number, ton?: string) {
  const grund = g.createLinearGradient(0, 0, 0, h);
  grund.addColorStop(0, "#0c2a3b"); grund.addColorStop(1, "#071a26");
  g.fillStyle = grund; g.fillRect(0, 0, b, h);
  if (ton) { g.globalAlpha = 0.2; g.fillStyle = ton; g.fillRect(0, 0, b, h); g.globalAlpha = 1; }
  // Wasser nur angedeutet: ruhige, blasse Moleküle aus einem festen Muster
  g.fillStyle = "rgb(150 215 240 / 0.13)";
  for (let i = 0; i < 90; i++) {
    const x = (((i * 0.61803) % 1) + 0.012 * Math.sin(zeit * 0.7 + i)) * b, y = (((i * 0.75488) % 1) + 0.014 * Math.cos(zeit * 0.6 + i * 2)) * h, r = b * 0.013, w = i + zeit * 0.25;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + r * Math.cos(w), y + r * Math.sin(w), r * 0.6, 0, 7); g.arc(x + r * Math.cos(w + 1.82), y + r * Math.sin(w + 1.82), r * 0.6, 0, 7); g.fill();
  }
  for (const s of welt.blitze) {
    const t = s.alter / 0.7, r = b * (0.03 + 0.09 * t);
    const v = g.createRadialGradient(s.x * b, s.y * b, 0, s.x * b, s.y * b, r);
    v.addColorStop(0, `rgb(255 250 210 / ${0.9 * (1 - t)})`); v.addColorStop(1, "rgb(255 220 120 / 0)");
    g.fillStyle = v; g.beginPath(); g.arc(s.x * b, s.y * b, r, 0, 7); g.fill();
  }
  // Zuschauer zuerst, die Hauptrollen obenauf
  const rang = (t: Teil) => (t.art === "ion" ? 0 : t.art === "wasser" ? 1 : t.art === "molekuel" ? 2 : 3);
  for (const t of [...welt.teile].sort((x, y) => rang(x) - rang(y))) {
    kugel(g, t.x * b, t.y * b, radius(t) * b, teilFarbe(t), t.text, t.rest === Infinity ? 1 : Math.min(1, t.rest));
  }
}

export function Lupe({ welt, feld = 0, tempo = 1, ton, name, className = "", vorBild }: {
  welt: Teilchenwelt;
  /** Spannung zwischen den Seiten (Leitfähigkeit) */
  feld?: number; tempo?: number;
  /** Farbe der Lösung als Hauch im Hintergrund */
  ton?: string;
  /** Beschreibung für Vorleseprogramme */
  name: string;
  className?: string;
  /** vor jedem Schritt, z. B. um Teilchen nachzulegen */
  vorBild?: (dt: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const zeit = useRef(0);
  useTakt(dt => {
    const s = dt * tempo;
    zeit.current += s;
    vorBild?.(s);
    if (s > 0) welt.schritt(s, feld);
    const f = flaeche(ref.current);
    if (f) zeichneWelt(f.g, welt, f.b, f.h, zeit.current, ton);
  });
  return <canvas ref={ref} role="img" aria-label={name} className={`block w-full ${className}`} style={{ aspectRatio: `1 / ${welt.hoehe}` }} />;
}

/** Legende zu den Farben, nur für die Sorten, die vorkommen. */
export function Legende({ arten }: { arten: TeilchenFarbe[] }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
      {arten.map(a => (
        <li key={a} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-3 rounded-full" style={{ background: TEILCHEN[a].fuell, boxShadow: `inset 0 0 0 1px ${TEILCHEN[a].rand}` }} />
          {TEILCHEN[a].name}
        </li>
      ))}
    </ul>
  );
}
