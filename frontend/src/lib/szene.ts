/**
 * Szene statt Bild: Caputh-Fragen und TaskCrawler-Aufgaben beschreiben, was zu
 * sehen ist, und TT zeichnet es mit den Bausteinen der Simulationen
 * (Prüfung auf dem Server: api/szene.py).
 *
 * - `skizze`: Geometrie-Skizze wie in Geometrie, Dreiecke, Vierecke, Kreis, Körper
 * - `graph`: Funktionsgraphen im Koordinatensystem wie in der Sim Funktionen
 * - `kueste`: Querschnitt aus der Sim Küstendynamik; Klickziele sind ihre
 *   Fachbegriffe (kliff, kehle, plattform, strand, duene, watt …)
 *
 * Teile mit `id` sind Klickziele. Tragen die Antworten einer Auswahlfrage je
 * ein `ziel`, antworten die Lernenden mit einem Klick in die Szene.
 */
import type { Skizze } from "@/lib/geometrie/skizze";

export type GraphTerm = { term: string; id?: string; text?: string; farbe?: string };
export type GraphPunkt = { x: number; y: number; id?: string; text?: string };

export type Szene =
  | { art: "skizze"; skizze: Skizze }
  | { art: "graph"; terme: GraphTerm[]; punkte?: GraphPunkt[]; x?: [number, number]; y?: [number, number] }
  /** `ziele`: welche Fachbegriffe anklickbar sind; `beschriften`: Schilder zeigen (verrät die Lösung!) */
  /** `ganz`: Steilküste ganz zeigen statt nur den Kliffuß (für Abbruchkante und Schichten) */
  | { art: "kueste"; kueste: KuestenTyp; ziele?: string[]; beschriften?: boolean; ganz?: boolean };

export type KuestenTyp = "kreide" | "moen" | "mergel" | "sand" | "flach" | "marsch";

/** Alle Klickziele der Szene, in der Reihenfolge, in der sie vorkommen. */
export function zielIds(s: Szene | null | undefined): string[] {
  if (!s) return [];
  const ids: string[] = [];
  const nimm = (e: { id?: string }) => { if (e.id && !ids.includes(e.id)) ids.push(e.id); };
  if (s.art === "kueste") return [...(s.ziele ?? [])];
  if (s.art === "skizze") {
    const k = s.skizze ?? {};
    for (const liste of [k.strecken, k.marken, k.flaechen, k.kreise, k.winkel, k.boegen, k.zuege]) (liste ?? []).forEach(nimm);
  } else {
    (s.terme ?? []).forEach(nimm);
    (s.punkte ?? []).forEach(nimm);
  }
  return ids;
}

/** Wird per Klick geantwortet? Dann trägt jede Antwort ein Ziel. */
export function perKlick(answers: { ziel?: string | null }[] | undefined): boolean {
  return !!answers?.length && answers.every(a => !!a.ziel);
}

/** Vorlagen für den Editor: ein Klick, eine fertige Szene. */
export const SZENEN_VORLAGEN: { name: string; szene: Szene }[] = [
  {
    name: "Parallele Geraden",
    szene: { art: "skizze", skizze: { strecken: [
      { a: { x: 0, y: 0 }, b: { x: 8, y: 0 }, ende: "gerade", text: "g", id: "g" },
      { a: { x: 0, y: 2 }, b: { x: 8, y: 2 }, ende: "gerade", text: "h", id: "h" },
      { a: { x: 0, y: 4.5 }, b: { x: 8, y: 2.8 }, ende: "gerade", text: "k", id: "k" },
    ] } },
  },
  {
    name: "Strecke, Strahl, Gerade",
    szene: { art: "skizze", skizze: {
      strecken: [
        { a: { x: 0, y: 0 }, b: { x: 6, y: 0 }, id: "strecke" },
        { a: { x: 0, y: 2 }, b: { x: 6, y: 2 }, ende: "strahl", id: "strahl" },
        { a: { x: 0, y: 4 }, b: { x: 6, y: 4 }, ende: "gerade", id: "gerade" },
      ],
      marken: [{ p: { x: 0, y: 0 }, text: "A" }, { p: { x: 6, y: 0 }, text: "B" }, { p: { x: 0, y: 2 }, text: "C" }],
    } },
  },
  {
    name: "Dreieck mit Winkeln",
    szene: { art: "skizze", skizze: {
      flaechen: [{ pts: [{ x: 0, y: 4 }, { x: 7, y: 4 }, { x: 2, y: 0 }] }],
      marken: [{ p: { x: 0, y: 4 }, text: "A" }, { p: { x: 7, y: 4 }, text: "B" }, { p: { x: 2, y: 0 }, text: "C" }],
      winkel: [
        { p: { x: 0, y: 4 }, von: { x: 7, y: 4 }, bis: { x: 2, y: 0 }, text: "α", id: "alpha" },
        { p: { x: 7, y: 4 }, von: { x: 2, y: 0 }, bis: { x: 0, y: 4 }, text: "β", id: "beta" },
        { p: { x: 2, y: 0 }, von: { x: 0, y: 4 }, bis: { x: 7, y: 4 }, text: "γ", id: "gamma" },
      ],
    } },
  },
  {
    name: "Kreis mit Radius und Sehne",
    szene: { art: "skizze", skizze: {
      kreise: [{ m: { x: 0, y: 0 }, r: 3, deckkraft: 0.06 }],
      strecken: [
        { a: { x: 0, y: 0 }, b: { x: 3, y: 0 }, text: "r", id: "radius" },
        { a: { x: -2.4, y: -1.8 }, b: { x: 2.4, y: -1.8 }, id: "sehne" },
        { a: { x: -3, y: 2.2 }, b: { x: 3, y: 2.2 }, ende: "gerade", id: "passante" },
      ],
      marken: [{ p: { x: 0, y: 0 }, text: "M" }],
    } },
  },
  {
    name: "Steilküste: Kliff, Hohlkehle, Plattform",
    szene: { art: "kueste", kueste: "kreide", ziele: ["kliff", "kehle", "plattform", "halde"] },
  },
  {
    name: "Flachküste: Strand, Düne, Riff",
    szene: { art: "kueste", kueste: "flach", ziele: ["strand", "duene", "riff", "brecher"] },
  },
  {
    name: "Zwei Graphen",
    szene: { art: "graph", x: [-4, 4], y: [-3, 6], terme: [
      { term: "x^2 - 1", text: "f", id: "f" },
      { term: "2*x + 1", text: "g", id: "g" },
    ] },
  },
];
