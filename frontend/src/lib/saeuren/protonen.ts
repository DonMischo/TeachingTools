/**
 * Blatt »Teilchen«: welche Paare sich ein Proton zuschieben, welcher Anteil hinübergeht und wie hell die
 * Lampe über einer Lösung leuchtet.
 */
import { leitfaehigkeit, topf } from "./loesung";
import type { StoffId } from "./stoffe";

export type MolId = "hcl" | "wasser" | "nh3" | "essig" | "nh4" | "oh" | "h3o";

export const MOLE: Record<MolId, {
  formel: string; name: string;
  /** Formel, nachdem ein Proton weg ist */ ab: string;
  /** Formel mit einem Proton mehr; fehlt, wenn keines mehr Platz hat */ auf?: string;
  /** pKs als Säure */ pks?: number;
}> = {
  hcl: { formel: "HCl", name: "Chlorwasserstoff", ab: "Cl⁻", pks: -6 },
  wasser: { formel: "H₂O", name: "Wasser", ab: "OH⁻", auf: "H₃O⁺", pks: 15.7 },
  nh3: { formel: "NH₃", name: "Ammoniak", ab: "NH₂⁻", auf: "NH₄⁺", pks: 35 },
  essig: { formel: "CH₃COOH", name: "Ethansäure", ab: "CH₃COO⁻", pks: 4.76 },
  nh4: { formel: "NH₄⁺", name: "Ammonium-Ion", ab: "NH₃", pks: 9.25 },
  oh: { formel: "OH⁻", name: "Hydroxid-Ion", ab: "O²⁻", auf: "H₂O" },
  h3o: { formel: "H₃O⁺", name: "Oxonium-Ion", ab: "H₂O", pks: -1.74 },
};

/** pKs der Säure, die entsteht, wenn dieses Teilchen ein Proton aufnimmt. */
const PKS_PARTNER: Partial<Record<MolId, number>> = { wasser: -1.74, nh3: 9.25, oh: 15.7 };

export type Paar = {
  id: string; titel: string; links: MolId; rechts: MolId;
  /** wer das Proton abgibt; »beide« bei zwei gleichen Molekülen */
  spender: "links" | "rechts" | "beide";
  merke: string;
  zeichen?: "rauch" | "papier";
};

export const PAARE: Paar[] = [
  { id: "salzsaeure", titel: "HCl + H₂O", links: "hcl", rechts: "wasser", spender: "links", merke: "So entsteht Salzsäure: Sie enthält Oxonium-Ionen und Chlorid-Ionen." },
  { id: "rauch", titel: "HCl + NH₃", links: "nh3", rechts: "hcl", spender: "rechts", zeichen: "rauch", merke: "Zwei Gase werden zu weißem Rauch: Das ist festes Ammoniumchlorid." },
  { id: "ammoniak", titel: "NH₃ + H₂O", links: "nh3", rechts: "wasser", spender: "rechts", merke: "Ammoniakwasser ist schwach basisch: Es entstehen nur wenige OH⁻-Ionen." },
  { id: "essig", titel: "CH₃COOH + H₂O", links: "essig", rechts: "wasser", spender: "links", merke: "Ethansäure ist eine schwache Säure: Die meisten Moleküle bleiben ganz." },
  { id: "essig-nh3", titel: "CH₃COOH + NH₃", links: "essig", rechts: "nh3", spender: "links", merke: "Mit Ammoniak als Partner gibt auch die schwache Säure ihr Proton her. Es entsteht Ammoniumethanoat." },
  { id: "nachweis", titel: "NH₄⁺ + OH⁻", links: "oh", rechts: "nh4", spender: "rechts", zeichen: "papier", merke: "Nachweis von Ammonium: Ammoniak entweicht und färbt feuchtes Indikatorpapier blau." },
  { id: "gleich", titel: "NH₄⁺ + NH₃", links: "nh4", rechts: "nh3", spender: "links", merke: "Vorher und nachher gibt es dieselben Teilchen. Das Proton springt ständig hin und her, bei der Hälfte der Paare sitzt es gerade drüben." },
  { id: "wasser", titel: "H₂O + H₂O", links: "wasser", rechts: "wasser", spender: "beide", merke: "Autoprotolyse: Auch reines Wasser enthält ein paar H₃O⁺- und OH⁻-Ionen." },
  { id: "neutral", titel: "H₃O⁺ + OH⁻", links: "h3o", rechts: "oh", spender: "links", merke: "Neutralisation: Aus H₃O⁺ und OH⁻ wird Wasser." },
];

export const spenderVon = (p: Paar): MolId => (p.spender === "rechts" ? p.rechts : p.links);
export const nehmerVon = (p: Paar): MolId => (p.spender === "rechts" ? p.links : p.rechts);

/** Anteil, der bei gleichen Mengen beider Stoffe das Proton abgegeben hat: x²/(1−x)² = K. */
export function anteil(p: Paar): number {
  const k = 10 ** (PKS_PARTNER[nehmerVon(p)]! - MOLE[spenderVon(p)].pks!);
  const w = Math.sqrt(k);
  return w / (1 + w);
}

export type Menge = "alle" | "einige" | "kaum";
export const MENGEN: { id: Menge; name: string }[] = [
  { id: "alle", name: "fast alle" }, { id: "einige", name: "einige" }, { id: "kaum", name: "kaum eines" },
];
export const mengeVon = (x: number): Menge => (x > 0.95 ? "alle" : x < 0.05 ? "kaum" : "einige");

export function anteilText(x: number): string {
  const n = Math.round(x * 20);
  if (x > 0.95) return `${n} von 20 Paaren: Das Proton geht praktisch immer hinüber.`;
  if (x >= 0.05) return `${n} von 20 Paaren haben das Proton weitergegeben.`;
  if (x > 1e-6) return "Unter 20 Paaren ist meist keines dabei. Erst unter Tausenden findet man welche, und sie geben das Proton bald zurück.";
  return "Praktisch keines: Erst unter vielen Millionen Paaren findet man eines.";
}

export type LoesId = Extract<StoffId, "hcl" | "h2so4" | "essig" | "naoh" | "caoh2" | "nh3"> | "nacl" | "zucker";
export type Helligkeit = "hell" | "schwach" | "aus";

/** Konzentration im Becherglas in mol/L (Kalkwasser ist bei 0,02 mol/L gesättigt). */
export const konzentration = (id: LoesId) => (id === "caoh2" ? 0.02 : 0.1);

/** mS/cm; Kochsalz und Zucker kennt die Stofftabelle nicht. */
export function leitwert(id: LoesId): number {
  if (id === "nacl") return konzentration(id) * (50 + 76);
  if (id === "zucker") return leitfaehigkeit(topf(100));
  return leitfaehigkeit(topf(100, id, konzentration(id)));
}

/** 0 … 1, Wurzel-Skala, damit auch schwache Säuren sichtbar glimmen. */
export function glut(k: number): number {
  const g = Math.sqrt(Math.min(1, k / 50));
  return g < 0.03 ? 0 : g;
}
export const helligkeit = (g: number): Helligkeit => (g >= 0.35 ? "hell" : g > 0 ? "schwach" : "aus");
