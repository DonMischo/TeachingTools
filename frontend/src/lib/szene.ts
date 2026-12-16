/**
 * Szene statt Bild: Caputh-Fragen und TaskCrawler-Aufgaben beschreiben, was zu
 * sehen ist, und TT zeichnet es mit den Bausteinen der Simulationen
 * (Prüfung auf dem Server: api/szene.py).
 *
 * - `skizze`: Geometrie-Skizze wie in Geometrie, Dreiecke, Vierecke, Kreis, Körper
 * - `graph`: Funktionsgraphen im Koordinatensystem wie in der Sim Funktionen
 * - `kueste`: Querschnitt aus der Sim Küstendynamik; Klickziele sind ihre
 *   Fachbegriffe (kliff, kehle, plattform, strand, duene, watt …)
 * - `pse`: Periodensystem (Klickziele: Elementsymbole)
 * - `diagramm`: Säulen, Balken, Linie, Kreis, Klimadiagramm (wie »Daten und Stochastik«)
 * - `pc`: Bauteile eines Geräts aus der PC-Werkstatt
 * - `vulkan`: schematischer Querschnitt mit den Begriffen der Sim Vulkane
 * - `bild`: hochgeladenes Bild mit Klickflächen (für alles ohne Sim)
 *
 * Teile mit `id` sind Klickziele. Tragen die Antworten einer Auswahlfrage je
 * ein `ziel`, antworten die Lernenden mit einem Klick in die Szene.
 */
import type { Skizze } from "@/lib/bausteine/geometrie/skizze";
import type { DiagrammTyp, DiagrammWert } from "@/components/szene/DiagrammSzene";
import type { BildFlaeche } from "@/components/szene/BildSzene";

export type { DiagrammTyp, DiagrammWert, BildFlaeche };

export type GraphTerm = { term: string; id?: string; text?: string; farbe?: string };
export type GraphPunkt = { x: number; y: number; id?: string; text?: string };

export type Szene =
  | { art: "skizze"; skizze: Skizze }
  | { art: "graph"; terme: GraphTerm[]; punkte?: GraphPunkt[]; x?: [number, number]; y?: [number, number] }
  /** `ziele`: welche Fachbegriffe anklickbar sind; `beschriften`: Schilder zeigen (verrät die Lösung!) */
  /** `ganz`: Steilküste ganz zeigen statt nur den Kliffuß (für Abbruchkante und Schichten) */
  | { art: "kueste"; kueste: KuestenTyp; ziele?: string[]; beschriften?: boolean; ganz?: boolean }
  /** `ziele`: Elementsymbole; `markiert`: vorgegeben hervorgehoben; `ohneSymbole`: leere Felder */
  | { art: "pse"; ausschnitt?: "haupt" | "ganz"; ziele?: string[]; markiert?: string[]; farben?: boolean; ohneSymbole?: boolean }
  | { art: "diagramm"; typ: DiagrammTyp; werte: DiagrammWert[]; titel?: string; einheit?: string; einheit2?: string }
  /** `geraet`: pc | pc386 | pi | handy; `ziele`: Teile-ids aus lib/pcbau/geraete */
  | { art: "pc"; geraet: string; schicht?: number; ziele?: string[]; namen?: boolean }
  | { art: "vulkan"; typ: "schicht" | "schild"; ziele?: string[]; beschriften?: boolean }
  /** `src`: Adresse des hochgeladenen Bildes; Flächen in Prozent des Bildes */
  | { art: "bild"; src: string; alt?: string; flaechen: BildFlaeche[] };

export type KuestenTyp = "kreide" | "moen" | "mergel" | "sand" | "flach" | "marsch";

/** Alle Klickziele der Szene, in der Reihenfolge, in der sie vorkommen. */
export function zielIds(s: Szene | null | undefined): string[] {
  if (!s) return [];
  const ids: string[] = [];
  const nimm = (e: { id?: string }) => { if (e.id && !ids.includes(e.id)) ids.push(e.id); };
  if (s.art === "kueste" || s.art === "pse" || s.art === "pc" || s.art === "vulkan") return [...(s.ziele ?? [])];
  if (s.art === "diagramm") { (s.werte ?? []).forEach(nimm); return ids; }
  if (s.art === "bild") { (s.flaechen ?? []).forEach(nimm); return ids; }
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
    name: "Periodensystem: Halogene finden",
    szene: { art: "pse", ausschnitt: "haupt", ziele: ["Cl", "O", "Na", "Ne"] },
  },
  {
    name: "Säulendiagramm: Lieblingsfächer",
    szene: { art: "diagramm", typ: "saeulen", titel: "Lieblingsfächer der Klasse", einheit: "Stimmen", werte: [
      { name: "Mathe", wert: 7, id: "mathe" }, { name: "Deutsch", wert: 4, id: "deutsch" },
      { name: "Sport", wert: 9, id: "sport" }, { name: "Kunst", wert: 5, id: "kunst" },
    ] },
  },
  {
    name: "Klimadiagramm (Beispielwerte)",
    szene: { art: "diagramm", typ: "klima", titel: "Klimadiagramm (Beispiel)", einheit: "°C", einheit2: "mm", werte: [
      ["J", 0, 30], ["F", 1, 28], ["M", 4, 35], ["A", 8, 42], ["M", 13, 58], ["J", 16, 66],
      ["J", 18, 62], ["A", 17, 58], ["S", 14, 44], ["O", 9, 38], ["N", 4, 40], ["D", 1, 36],
    ].map(([name, wert, wert2], i) => ({ name: name as string, wert: wert as number, wert2: wert2 as number, id: `m${i + 1}` })) },
  },
  {
    name: "PC: Bauteile finden",
    szene: { art: "pc", geraet: "pc", ziele: ["cpu", "ram", "gpu", "psu"] },
  },
  {
    name: "Schichtvulkan im Querschnitt",
    szene: { art: "vulkan", typ: "schicht", ziele: ["magmakammer", "schlot", "krater", "nebenkrater"] },
  },
  {
    name: "Zwei Graphen",
    szene: { art: "graph", x: [-4, 4], y: [-3, 6], terme: [
      { term: "x^2 - 1", text: "f", id: "f" },
      { term: "2*x + 1", text: "g", id: "g" },
    ] },
  },
];
