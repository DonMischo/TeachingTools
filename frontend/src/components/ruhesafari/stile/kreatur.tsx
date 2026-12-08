"use client";
/**
 * Fabelwesen-Bögen (lib/pixel/kreaturen) in der Ruhe-Safari: Abläufe für beide
 * Stile, ein bewegtes SVG-Bild und ein kleines Standbild für die Tiersammlung.
 * Zeilen eines Bogens: 0 ruhig, 1 bewegen, 2 Aktion, 3 ausruhen.
 */
import { useEffect, useState } from "react";
import { bildOrt, kreaturBild, kreaturMit, KREATUR_SEITE, ZEILEN_MS, type Kreatur } from "@/lib/pixel/kreaturen";
import { ablaufFuer, bildImAblauf, type Ablauf } from "./pixel/animiert";

const reihe = (z: number, ms: number, dy: (i: number) => number = () => 0): Ablauf => ({
  bilder: [0, 1, 2, 3].map(i => String(z * 4 + i)), ms: [ms, ms, ms, ms], dy: [0, 1, 2, 3].map(dy),
});

/** Abläufe unter den Namen, die ablaufFuer kennt: ankommen = bewegen, bleiben = ruhig, zwischendurch ausruhen, Flucht = bewegen schnell */
export function kreaturFigur(k: Kreatur) {
  const schweben = (i: number) => (k.fliegt ? [0, 2, 3, 2][i] : 0);
  return {
    fuss: k.fuss,
    mass: k.mass,
    fliegt: !!k.fliegt,
    buehne: k.buehne,
    buehneFuss: k.buehneFuss ?? k.fuss,
    animationen: {
      huepfen: reihe(1, ZEILEN_MS[1], schweben),
      sitzen: reihe(0, ZEILEN_MS[0], schweben),
      ruhen: reihe(3, ZEILEN_MS[3], schweben),
      fliegen: reihe(1, 80, schweben),
    } as Record<string, Ablauf>,
  };
}

export type KreaturFigur = ReturnType<typeof kreaturFigur>;

const FIGUREN = new Map<string, KreaturFigur | null>();
export function figurFuer(id: string): KreaturFigur | null {
  if (!FIGUREN.has(id)) {
    const k = kreaturMit(id);
    FIGUREN.set(id, k ? kreaturFigur(k) : null);
  }
  return FIGUREN.get(id)!;
}

/** Welches Bild (0–15) samt Versatz gerade dran ist. */
export function kreaturBildJetzt(f: KreaturFigur, alterMs: number, versatz: number, fliehend: boolean, fluchtMs: number, ruhig: boolean) {
  const { name, zeit } = ruhig ? { name: "sitzen", zeit: 0 } : ablaufFuer(f, alterMs, versatz, fliehend, fluchtMs);
  const { bild, dy } = bildImAblauf(f, name, zeit);
  return { k: Number(bild), dy };
}

/**
 * Wie viele Bildschirmpixel ein Bogenpixel bekommt, damit die Figur etwa hoch Bildschirmpixel misst.
 * Nie verkleinern (dafür gibt es kleine Bühnenbögen), vergrößern nur ganzzahlig und erst,
 * wenn es fast das Doppelte sein soll – sonst wäre ein Einhorn so groß wie der Drache.
 */
export function bogenPixel(f: KreaturFigur, hoch: number) {
  const p = hoch / f.mass;
  return p < 1.75 ? 1 : Math.round(p);
}

/** Bewegtes Fabelwesen im 100 × 100-Kasten des Vektor-Stils (Fußpunkt 50 | 100, Figur 100 hoch). */
export function KreaturSvg({ id, flucht }: { id: string; flucht?: boolean }) {
  const f = figurFuer(id);
  const [start] = useState(() => Date.now());
  const [jetzt, setJetzt] = useState(start);
  const [fluchtSeit, setFluchtSeit] = useState<number | null>(null);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setJetzt(Date.now()), 80);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (flucht && fluchtSeit == null) setFluchtSeit(Date.now()); }, [flucht, fluchtSeit]);
  if (!f) return null;
  const { k, dy } = kreaturBildJetzt(f, jetzt - start, start % 7919, !!flucht, fluchtSeit == null ? 0 : jetzt - fluchtSeit, false);
  const { x, y } = bildOrt(k);
  const s = 100 / f.mass;
  return (
    <svg x={50 - (KREATUR_SEITE / 2) * s} y={100 - (f.fuss + 1 + dy) * s} width={KREATUR_SEITE * s} height={KREATUR_SEITE * s} viewBox={`${x} ${y} ${KREATUR_SEITE} ${KREATUR_SEITE}`} overflow="hidden">
      <image href={kreaturBild(id)} width={KREATUR_SEITE * 4} height={KREATUR_SEITE * 4} style={{ imageRendering: "pixelated" }} />
    </svg>
  );
}

/** Standbild (erstes Bild) für die Tiersammlung, in beiden Stilen gleich. */
export function KreaturStandbild({ id, groesse }: { id: string; groesse: number }) {
  return (
    <span aria-hidden style={{
      display: "block", margin: "auto", width: groesse, height: groesse,
      backgroundImage: `url(${kreaturBild(id)})`, backgroundSize: "400% 400%", imageRendering: "pixelated",
    }} />
  );
}
