/**
 * Spiel »Das blinde Becken«: Ein abgedecktes Becken mit 1000 Litern muss neutral genug werden, bevor der Schieber
 * zum Fluss aufgeht. Den pH-Wert sieht man nie, nur die Farbe der Indikatoren, die es in diesem Fall gibt.
 * Allein hat man alle Indikatoren des Falls, in der Klasse jede Person genau einen.
 */
import { rng } from "@/lib/bausteine/rng";
import type { IndikatorId } from "./indikatoren";
import { gib, pH, topf, type Topf } from "./loesung";
import type { StoffId } from "./stoffe";

export const LITER = 1000;
/** So sauer oder basisch darf das Wasser in den Fluss */
export const FENSTER: [number, number] = [6.5, 9];
/** Konzentration der Lösungen in den beiden Dosierpumpen, mol/L */
export const PUMPE = 1;

export type Fall = {
  id: string; titel: string; icon: string; text: string; hinweis: string;
  inhalt: { stoff: StoffId; c: number }[];
  indikatoren: IndikatorId[];
  /** wählbare Mengen in Litern */
  mengen: number[];
  /** So viele Blicke und Zugaben kosten nichts (Standard 2 und 3) */
  frei?: [number, number];
};

/** Leitungswasser puffert: Es enthält Hydrogencarbonat. */
const hart = { stoff: "nahco3" as const, c: 0.003 };

export const FAELLE: Fall[] = [
  { id: "metall", titel: "Unfall in der Metallwerkstatt", icon: "🔩", text: "Ein Kanister Salzsäure ist ausgelaufen und im Becken gelandet.",
    hinweis: "Schau zuerst mit allen drei Indikatoren. Zusammen verraten sie fast den ganzen Bereich.",
    inhalt: [{ stoff: "hcl", c: 0.009 }, hart], indikatoren: ["methyl", "btb", "phenol"], mengen: [5, 1, 0.1] },
  { id: "brauerei", titel: "Lauge aus der Brauerei", icon: "🍺", text: "Nach dem Reinigen der Kessel fließt Natronlauge ab.",
    hinweis: "Zwischen Methylorange und Phenolphthalein klafft eine Lücke. Aber blassrosa ist ein sehr genaues Zeichen.",
    inhalt: [{ stoff: "naoh", c: 0.007 }, hart], indikatoren: ["methyl", "phenol"], mengen: [5, 1, 0.1] },
  { id: "gurken", titel: "Die Gurkenfabrik", icon: "🥒", text: "Reste vom Einlegen: Das Becken ist voller Essigwasser.",
    hinweis: "Essigsäure gibt ihre Protonen nach und nach her. Der pH-Wert steigt lange nur langsam.",
    inhalt: [{ stoff: "essig", c: 0.014 }, hart], indikatoren: ["methyl", "lackmus", "phenol"], mengen: [5, 1, 0.1] },
  { id: "regen", titel: "Weiches Wasser", icon: "🌧️", text: "Säure in reinem Regenwasser. Hier puffert nichts.",
    hinweis: "Ohne Puffer springt der pH-Wert bei der kleinsten Menge. Geh früh auf kleine Portionen über.",
    inhalt: [{ stoff: "hno3", c: 0.0032 }, { stoff: "nahco3", c: 0.0002 }], indikatoren: ["methyl", "btb"], mengen: [1, 0.1, 0.02], frei: [8, 9] },
];

/** Überraschungsbecken: jede Zahl ein anderes, und immer lösbar (ein Indikator hat eine Farbe, die ganz im Fenster liegt). */
export function zufallsfall(saat: number): Fall {
  const r = rng(saat), stoffe: StoffId[] = ["hcl", "h2so4", "essig", "naoh", "nh3", "koh"];
  const stoff = stoffe[Math.floor(r() * stoffe.length)];
  const c = Math.round((0.004 + r() * 0.01) * 1e4) / 1e4;
  const nah: IndikatorId[] = ["btb", "phenol"], fern: IndikatorId[] = ["methyl", "phenol", "lackmus", "btb"];
  const a = nah[Math.floor(r() * nah.length)], rest = fern.filter(x => x !== a), b = rest[Math.floor(r() * rest.length)];
  return { id: `zufall-${saat}`, titel: "Überraschungsbecken", icon: "🎲", text: "Niemand weiß, was hier hineingelaufen ist. Vielleicht Säure, vielleicht Lauge.",
    hinweis: "Finde zuerst heraus, auf welcher Seite du stehst.",
    inhalt: [{ stoff, c }, hart], indikatoren: [a, b], mengen: [5, 1, 0.1] };
}

export const fallNach = (id: string): Fall => FAELLE.find(f => f.id === id) ?? zufallsfall(Number(/\d+/.exec(id)?.[0] ?? 1));

export type Dosis = { stoff: "hcl" | "naoh"; liter: number };

export function becken(fall: Fall, dosen: readonly Dosis[] = []): Topf {
  let t = topf(LITER * 1000);
  for (const i of fall.inhalt) t = { ...t, mmol: { ...t.mmol, [i.stoff]: (t.mmol[i.stoff] ?? 0) + i.c * LITER * 1000 } };
  for (const d of dosen) t = gib(t, d.liter * 1000, d.stoff, PUMPE);
  return t;
}
export const beckenPH = (fall: Fall, dosen: readonly Dosis[] = []) => pH(becken(fall, dosen));
export const imFenster = (ph: number) => ph >= FENSTER[0] && ph <= FENSTER[1];

/** Für die Auflösung: pH nach jeder Zugabe, dazwischen fein genug für eine glatte Kurve. */
export function weg(fall: Fall, dosen: readonly Dosis[]): number[] {
  return dosen.map((_, i) => beckenPH(fall, dosen.slice(0, i + 1)));
}

export type Bilanz = { blicke: number; dosen: number; fehlversuche: number };
export const punkte = (b: Bilanz, [blicke, dosen]: [number, number] = [2, 3]) =>
  Math.max(10, 100 - 2 * Math.max(0, b.blicke - blicke) - 3 * Math.max(0, b.dosen - dosen) - 20 * b.fehlversuche);
export const sterne = (p: number) => (p >= 70 ? 3 : p >= 45 ? 2 : 1);
