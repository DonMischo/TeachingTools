"use client";
/**
 * Vektor-Fassung der Tiere aus scripts/ruhesafari/tiere.py: dieselbe Figur wie im Pixel-Bogen
 * (gleiche Teile, gleiche Bewegung), aber als glatte Formen. Die Daten liegen je Tier in
 * public/pixel/kreaturen/vektor/<id>.json: Teile (Ellipse, Kapsel, Vieleck) mit vier Farbstufen
 * und je Bild (Zeile × 8 + Spalte) eine Matrix je Teil sowie die Einzelpixel (Augen, Funken).
 *
 * Der Look folgt den Pixel-Wesen: dunkler Umriss um die ganze Figur, Schattierung in klaren
 * Stufen mit Licht von oben links, eckige Augen mit Glanzpunkt.
 */
import { useEffect, useId, useMemo, useState } from "react";

interface Teil {
  /** Ellipse: cx, cy, rx, ry, Drehung */
  e?: number[];
  /** Kapsel: x1, y1, x2, y2, Radius */
  k?: number[];
  /** Vieleck: x, y, x, y, … */
  p?: number[];
  /** vier Farbstufen: Schatten, Halbschatten, Grund, Licht */
  f: string[];
  /** leuchtet (nur Grund und Licht) */
  l?: 1;
  /** ohne Innenkante (Muster) */
  o?: 1;
  /** flach beleuchtet */
  fl?: 1;
}

interface Bild {
  /** je Teil eine SVG-Matrix oder 0 (unbewegt) */
  m: (number[] | 0)[];
  /** Einzelpixel: x, y, Farbnummer, … */
  p: number[];
}

export interface VektorDaten {
  teile: Teil[];
  farben: string[];
  bilder: (Bild | null)[];
  umriss: string;
}

export const kreaturVektor = (id: string) => `/pixel/kreaturen/vektor/${id}.json`;

const FERTIG = new Map<string, VektorDaten>();
const LAEUFT = new Map<string, Promise<VektorDaten | null>>();

export function ladeVektor(id: string): Promise<VektorDaten | null> {
  const da = FERTIG.get(id);
  if (da) return Promise.resolve(da);
  let p = LAEUFT.get(id);
  if (!p) {
    p = typeof fetch === "undefined" ? Promise.resolve(null)
      : fetch(kreaturVektor(id)).then(r => (r.ok ? r.json() : null)).then((d: VektorDaten | null) => { if (d) FERTIG.set(id, d); return d; }).catch(() => null);
    LAEUFT.set(id, p);
  }
  return p;
}

/** Vektor-Daten eines Tiers; null, solange sie laden (oder wenn es keine gibt) */
export function useVektor(id: string | null): VektorDaten | null {
  const [daten, setDaten] = useState<VektorDaten | null>(() => (id ? FERTIG.get(id) ?? null : null));
  useEffect(() => {
    if (!id) return;
    let aktiv = true;
    ladeVektor(id).then(d => { if (aktiv) setDaten(d); });
    return () => { aktiv = false; };
  }, [id]);
  return id ? daten : null;
}

/** Umrissbreite in Bildeinheiten (64 je Figur), wie die Pixel-Kante */
const UMRISS = 0.9;

function kapsel([x1, y1, x2, y2, r]: number[]) {
  const l = Math.hypot(x2 - x1, y2 - y1);
  const [dx, dy] = l > 1e-6 ? [(x2 - x1) / l, (y2 - y1) / l] : [1, 0];
  const [nx, ny] = [-dy * r, dx * r];
  const z = (v: number) => Math.round(v * 100) / 100;
  return `M${z(x1 + nx)} ${z(y1 + ny)}L${z(x2 + nx)} ${z(y2 + ny)}A${r} ${r} 0 0 0 ${z(x2 - nx)} ${z(y2 - ny)}L${z(x1 - nx)} ${z(y1 - ny)}A${r} ${r} 0 0 0 ${z(x1 + nx)} ${z(y1 + ny)}Z`;
}

/** Form eines Teils als SVG-Element ohne Farbe; `eigen` ist seine eigene Drehung (Ellipse) */
function form(t: Teil): { art: "ellipse" | "path" | "polygon"; attr: Record<string, string | number>; eigen: string } {
  if (t.e) {
    const [cx, cy, rx, ry, rot] = t.e;
    return { art: "ellipse", attr: { cx, cy, rx, ry }, eigen: rot ? ` rotate(${rot} ${cx} ${cy})` : "" };
  }
  if (t.k) return { art: "path", attr: { d: kapsel(t.k) }, eigen: "" };
  return { art: "polygon", attr: { points: (t.p ?? []).join(" ") }, eigen: "" };
}

/** Farbstufen als harter Verlauf: Licht oben links, Schatten unten rechts */
function Verlauf({ id, t }: { id: string; t: Teil }) {
  const stufen: [number, string][] = t.l
    ? [[0, t.f[3]], [0.55, t.f[3]], [0.55, t.f[2]], [1, t.f[2]]]
    : [[0, t.f[3]], [0.26, t.f[3]], [0.26, t.f[2]], [0.66, t.f[2]], [0.66, t.f[1]], [0.88, t.f[1]], [0.88, t.f[0]], [1, t.f[0]]];
  return (
    <radialGradient id={id} cx="0.3" cy="0.24" r="0.95">
      {stufen.map(([o, f], i) => <stop key={i} offset={o} stopColor={f} />)}
    </radialGradient>
  );
}

/** Ein Bild der Figur in Bildeinheiten (64 × 64, wie der Pixel-Bogen) */
export function VektorFigur({ d, k }: { d: VektorDaten; k: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const formen = useMemo(() => d.teile.map(form), [d]);
  const bild = d.bilder[k] ?? d.bilder[0];
  if (!bild) return null;
  const lage = (i: number) => {
    const m = bild.m[i];
    const t = (m ? `matrix(${m.join(" ")})` : "") + formen[i].eigen;
    return t || undefined;
  };
  const punkte = [];
  for (let i = 0; i < bild.p.length; i += 3) {
    punkte.push(<rect key={i} x={bild.p[i]} y={bild.p[i + 1]} width="1.04" height="1.04" fill={d.farben[bild.p[i + 2]]} />);
  }
  return (
    <g>
      <defs>{d.teile.map((t, i) => (t.fl ? null : <Verlauf key={i} id={`${uid}v${i}`} t={t} />))}</defs>
      {/* Umriss: alle Teile dick in der Umrissfarbe, darüber die Flächen – bleibt nur der Rand der ganzen Figur */}
      <g fill={d.umriss} stroke={d.umriss} strokeWidth={2 * UMRISS} strokeLinejoin="round">
        {formen.map((f, i) => { const E = f.art; return <E key={i} {...f.attr} transform={lage(i)} />; })}
      </g>
      {formen.map((f, i) => {
        const E = f.art;
        const t = d.teile[i];
        return <E key={i} {...f.attr} transform={lage(i)} fill={t.fl ? t.f[2] : `url(#${uid}v${i})`}
          stroke={t.o ? "none" : t.f[0]} strokeWidth={t.o ? 0 : 0.35} strokeLinejoin="round" />;
      })}
      {punkte}
    </g>
  );
}
