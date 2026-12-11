"use client";
/**
 * Fabelwesen-Bögen (lib/pixel/kreaturen) in der Ruhe-Safari: Abläufe für beide
 * Stile, ein bewegtes SVG-Bild und ein kleines Standbild für die Tiersammlung.
 * Zeilen eines Bogens (je acht Bilder): 0 ruhig, 1 bewegen, 2 Aktion, 3 ausruhen, 4 zweite Bewegung.
 */
import { useEffect, useRef, useState } from "react";
import { bildOrt, ERSTES_BILD_GROESSE, kreaturBild, kreaturMit, KREATUR_SEITE, KREATUR_SPALTEN, KREATUR_ZEILEN, ZEILEN_MS, type Kreatur } from "@/lib/pixel/kreaturen";
import { Wandel, ZEILE, type Stand } from "@/lib/ruhesafari/verhalten";
import type { Sichtung, Tier } from "@/lib/ruhesafari/typen";
import { useVektor, VektorFigur } from "./vektor";

export function kreaturFigur(k: Kreatur) {
  return {
    fuss: k.fuss,
    mass: k.mass,
    fliegt: !!k.fliegt,
    /** Figur schaut im Bogen nach links */
    links: !!k.links,
    buehne: k.buehne,
    buehneFuss: k.buehneFuss ?? k.fuss,
    /** Seitenlänge eines Bilds im Bühnenbogen */
    buehneSeite: k.buehneSeite ?? KREATUR_SEITE,
    /** hat den Ablauf »ausruhen« */
    ruht: !!k.ruht,
    /** zweite Bewegung (Zeile 4): fliegen oder rennen */
    zweit: k.zweit ?? null,
    /** die Bewegung in Zeile 1 ist ein Flug vom Boden aus */
    flug: !!k.flug,
    /** hat eine Vektor-Fassung (stile/vektor.tsx) */
    vektor: !!k.vektor,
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

const S = KREATUR_SPALTEN;
/** Dauer einer Aktionsfolge (Zeile 2 einmal durch) */
const SPEZIAL_MS = S * ZEILEN_MS[2];
/** Beim Verweilen wechseln die letzten beiden Ruhebilder gemächlich */
const VERWEIL_MS = 4 * ZEILEN_MS[3];
/** Aufstehen: die Bilder vor dem Verweilen rückwärts, etwas flotter */
const AUF_MS = 0.7 * ZEILEN_MS[3];
/** Schwebende wippen mit der Bildfolge */
const WIPPEN = [0, 1, 2, 3, 3, 2, 1, 0];

/** Ablauf einer Sichtung: was das Wesen tut und wohin es läuft (f: was sein Bogen hergibt) */
export const neuerWandel = (s: Sichtung, tier: Pick<Tier, "ort" | "groesse" | "ruhe">, f?: KreaturFigur | null) =>
  new Wandel(s.nr, tier, s.x, SPEZIAL_MS, !s.gespiegelt, {
    ruht: f?.ruht ?? false, zweit: f?.zweit ?? null, flug: f?.flug ?? false,
    takt: { laufen: S * ZEILEN_MS[1], eilen: S * ZEILEN_MS[4] },
  });

/**
 * Welches Bild (Zeile × 8 + Spalte) samt Wippen dran ist. Ruhe und Bewegung laufen in Schleife.
 * Die Spezialaktion spielt einmal und geht dann in die Ruhe über (ihr letztes Bild führt dorthin).
 * Wer ausruht, spielt seine Zeile einmal, verweilt in den letzten beiden Bildern und steht kurz
 * vor dem Ende rückwärts wieder auf. Auf der Flucht läuft die schnellste Bewegung im Eiltempo;
 * ohne Stand (reduzierte Bewegung) das Ruhebild.
 */
export function kreaturBildJetzt(f: KreaturFigur, stand: Stand | null, fliehend: boolean, fluchtMs: number) {
  let zeile = 0;
  let i = 0;
  if (fliehend) {
    zeile = f.zweit ? ZEILE.eilen : ZEILE.laufen;
    i = Math.floor(fluchtMs / (0.75 * ZEILEN_MS[zeile])) % S;
  } else if (stand) {
    const tun = (stand.tun === "ausruhen" && !f.ruht) || (stand.tun === "eilen" && !f.zweit) ? "ruhig" : stand.tun;
    zeile = ZEILE[tun];
    const n = Math.floor(stand.zeit / ZEILEN_MS[zeile]);
    if (tun === "spezial" && n >= S) {
      zeile = 0;
      i = Math.floor((stand.zeit - SPEZIAL_MS) / ZEILEN_MS[0]) % S;
    } else if (tun === "ausruhen") {
      const rest = (stand.dauer ?? Infinity) - stand.zeit;
      if (n < S) i = n;
      else if (rest < (S - 2) * AUF_MS) i = Math.max(0, Math.min(S - 3, Math.floor(rest / AUF_MS)));
      else i = S - 2 + (Math.floor((stand.zeit - S * ZEILEN_MS[zeile]) / VERWEIL_MS) % 2);
    } else i = n % S;
  }
  return { k: zeile * S + i, dy: f.fliegt ? WIPPEN[i] : 0 };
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
 * Tiere mit Vektor-Fassung werden als glatte Formen gezeichnet (bis die Daten da sind: der Bogen),
 * alle anderen als Ausschnitt ihres Pixel-Bogens.
 */
export function KreaturSvg({ id, flucht, s, tier, breite }: { id: string; flucht?: boolean; s?: Sichtung; tier?: Tier; breite?: number }) {
  const f = figurFuer(id);
  const [start] = useState(() => s?.seit ?? Date.now());
  const [jetzt, setJetzt] = useState(start);
  const [fluchtSeit, setFluchtSeit] = useState<number | null>(null);
  const [bewegt] = useState(() => !(typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  const wandel = useRef<Wandel | null>(null);
  const vektor = useVektor(f?.vektor ? id : null);
  useEffect(() => {
    if (!bewegt) return;
    const t = setInterval(() => setJetzt(Date.now()), 80);
    return () => clearInterval(t);
  }, [bewegt]);
  useEffect(() => { if (flucht && fluchtSeit == null) setFluchtSeit(Date.now()); }, [flucht, fluchtSeit]);
  if (!f) return null;
  if (!wandel.current && s && tier && bewegt) wandel.current = neuerWandel(s, tier, f);
  const stand = wandel.current && !flucht ? wandel.current.stand(Math.max(0, jetzt - start)) : null;
  const { k, dy } = kreaturBildJetzt(f, stand, !!flucht, fluchtSeit == null ? 0 : jetzt - fluchtSeit);
  const { x, y } = bildOrt(k);
  const g = 100 / f.mass;
  // der Kasten ist schon gespiegelt, wenn die Sichtung es ist: nur die Abweichung davon
  const rechts = stand?.rechts ?? !s?.gespiegelt;
  const extra = s ? spiegeln(f, rechts) !== !!s.gespiegelt : false;
  const ox = stand && breite ? stand.dx * breite * (s?.gespiegelt ? -1 : 1) : 0;
  const oy = stand && breite ? stand.dy * breite * (9 / 16) : 0;
  // wer fliegen kann, flieht nach oben (die Flucht zur Seite macht der Vektor-Stil selbst)
  const fp = flucht && fluchtSeit != null && (f.zweit === "fliegen" || f.flug) ? (jetzt - fluchtSeit) / 1800 : 0;
  return (
    <g transform={`translate(${ox} ${oy - fp * fp * 120})${extra ? " translate(100 0) scale(-1 1)" : ""}`}>
      {vektor ? (
        <g transform={`translate(${50 - (KREATUR_SEITE / 2) * g} ${100 - (f.fuss + 1 + dy) * g}) scale(${g})`}>
          <VektorFigur d={vektor} k={k} />
        </g>
      ) : (
        <svg x={50 - (KREATUR_SEITE / 2) * g} y={100 - (f.fuss + 1 + dy) * g} width={KREATUR_SEITE * g} height={KREATUR_SEITE * g} viewBox={`${x} ${y} ${KREATUR_SEITE} ${KREATUR_SEITE}`} overflow="hidden">
          <image href={kreaturBild(id)} width={KREATUR_SEITE * KREATUR_SPALTEN} height={KREATUR_SEITE * KREATUR_ZEILEN.length} style={{ imageRendering: "pixelated" }} />
        </svg>
      )}
    </g>
  );
}

/** Standbild (erstes Bild) für die Tiersammlung, in beiden Stilen gleich. */
export function KreaturStandbild({ id, groesse }: { id: string; groesse: number }) {
  return (
    <span aria-hidden style={{
      display: "block", margin: "auto", width: groesse, height: groesse,
      backgroundImage: `url(${kreaturBild(id)})`, backgroundSize: ERSTES_BILD_GROESSE, imageRendering: "pixelated",
    }} />
  );
}
