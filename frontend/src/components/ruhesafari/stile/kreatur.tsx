"use client";
/**
 * Fabelwesen-Bögen (lib/pixel/kreaturen) in der Ruhe-Safari: Abläufe für beide
 * Stile, ein bewegtes SVG-Bild und ein kleines Standbild für die Tiersammlung.
 * Zeilen eines Bogens: 0 ruhig, 1 bewegen, 2 Aktion, 3 ausruhen.
 */
import { useEffect, useRef, useState } from "react";
import { bildOrt, kreaturBild, kreaturMit, KREATUR_SEITE, ZEILEN_MS, type Kreatur } from "@/lib/pixel/kreaturen";
import { Wandel, ZEILE, type Stand } from "@/lib/ruhesafari/verhalten";
import type { Sichtung, Tier } from "@/lib/ruhesafari/typen";

export function kreaturFigur(k: Kreatur) {
  return {
    fuss: k.fuss,
    mass: k.mass,
    fliegt: !!k.fliegt,
    /** Figur schaut im Bogen nach links */
    links: !!k.links,
    buehne: k.buehne,
    buehneFuss: k.buehneFuss ?? k.fuss,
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

/** Dauer einer Aktionsfolge (Zeile 2 einmal durch) */
const SPEZIAL_MS = 4 * ZEILEN_MS[2];

/** Ablauf einer Sichtung: was das Wesen tut und wohin es läuft */
export const neuerWandel = (s: Sichtung, tier: Pick<Tier, "ort" | "groesse" | "ruhe">) =>
  new Wandel(s.nr, tier, s.x, SPEZIAL_MS, !s.gespiegelt);

/**
 * Welches Bild (0–15) samt Hüpfer dran ist: Zeile nach Tätigkeit (ruhig, laufen/fliegen,
 * Spezialaktion, ausruhen), auf der Flucht bewegen im Eiltempo, ohne Stand Bild 0.
 * Nur Bewegung läuft in Schleife (laufen, fliegen, Flucht, Schweben in der Luft); alles andere
 * spielt seine Zeile einmal und steht dann still bis zur nächsten Tätigkeit – wer ausruht,
 * bleibt im letzten Bild liegen.
 */
export function kreaturBildJetzt(f: KreaturFigur, stand: Stand | null, fliehend: boolean, fluchtMs: number) {
  const zeile = fliehend ? 1 : stand ? ZEILE[stand.tun] : 0;
  const ms = fliehend ? 80 : ZEILEN_MS[zeile];
  const zeit = fliehend ? fluchtMs : (stand?.zeit ?? 0);
  let i = 0;
  if (fliehend || stand) {
    const n = Math.floor(zeit / ms);
    const schleife = fliehend || stand!.tun === "laufen" || (stand!.tun === "ruhig" && f.fliegt);
    if (schleife || n < 4) i = n % 4;
    else if (stand!.tun === "ausruhen") i = 3;
    else return { k: 0, dy: 0 };
  }
  return { k: zeile * 4 + i, dy: f.fliegt ? [0, 2, 3, 2][i] : 0 };
}

/** Bogen spiegeln, damit die Figur nach rechts (bzw. links) schaut */
export const spiegeln = (f: KreaturFigur, rechts: boolean) => rechts === f.links;

/**
 * Wie viele Bildschirmpixel ein Bogenpixel bekommt, damit die Figur etwa hoch Bildschirmpixel misst.
 * Nie verkleinern (dafür gibt es kleine Bühnenbögen), vergrößern nur ganzzahlig und erst,
 * wenn es fast das Doppelte sein soll – sonst wäre ein Einhorn so groß wie der Drache.
 */
export function bogenPixel(f: KreaturFigur, hoch: number) {
  const p = hoch / f.mass;
  return p < 1.75 ? 1 : Math.round(p);
}

/**
 * Bewegtes Fabelwesen im 100 × 100-Kasten des Vektor-Stils (Fußpunkt 50 | 100, Figur 100 hoch).
 * Mit Sichtung und Tier läuft es herum; breite = Bühnenbreite in Kasteneinheiten.
 */
export function KreaturSvg({ id, flucht, s, tier, breite }: { id: string; flucht?: boolean; s?: Sichtung; tier?: Tier; breite?: number }) {
  const f = figurFuer(id);
  const [start] = useState(() => s?.seit ?? Date.now());
  const [jetzt, setJetzt] = useState(start);
  const [fluchtSeit, setFluchtSeit] = useState<number | null>(null);
  const [bewegt] = useState(() => !(typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  const wandel = useRef<Wandel | null>(null);
  useEffect(() => {
    if (!bewegt) return;
    const t = setInterval(() => setJetzt(Date.now()), 80);
    return () => clearInterval(t);
  }, [bewegt]);
  useEffect(() => { if (flucht && fluchtSeit == null) setFluchtSeit(Date.now()); }, [flucht, fluchtSeit]);
  if (!f) return null;
  if (!wandel.current && s && tier && bewegt) wandel.current = neuerWandel(s, tier);
  const stand = wandel.current && !flucht ? wandel.current.stand(Math.max(0, jetzt - start)) : null;
  const { k, dy } = kreaturBildJetzt(f, stand, !!flucht, fluchtSeit == null ? 0 : jetzt - fluchtSeit);
  const { x, y } = bildOrt(k);
  const g = 100 / f.mass;
  // der Kasten ist schon gespiegelt, wenn die Sichtung es ist: nur die Abweichung davon
  const rechts = stand?.rechts ?? !s?.gespiegelt;
  const extra = s ? spiegeln(f, rechts) !== !!s.gespiegelt : false;
  const ox = stand && breite ? stand.dx * breite * (s?.gespiegelt ? -1 : 1) : 0;
  const oy = stand && breite ? stand.dy * breite * (9 / 16) : 0;
  return (
    <g transform={`translate(${ox} ${oy})${extra ? " translate(100 0) scale(-1 1)" : ""}`}>
      <svg x={50 - (KREATUR_SEITE / 2) * g} y={100 - (f.fuss + 1 + dy) * g} width={KREATUR_SEITE * g} height={KREATUR_SEITE * g} viewBox={`${x} ${y} ${KREATUR_SEITE} ${KREATUR_SEITE}`} overflow="hidden">
        <image href={kreaturBild(id)} width={KREATUR_SEITE * 4} height={KREATUR_SEITE * 4} style={{ imageRendering: "pixelated" }} />
      </svg>
    </g>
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
