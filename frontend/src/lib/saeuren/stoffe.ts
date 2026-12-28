/** Säuren und Basen mit ihren Kennwerten (pKs bei 25 °C) und Ionen. */

export type StoffId =
  | "hcl" | "hno3" | "h2so4" | "h2so3" | "h2co3" | "h3po4" | "essig"
  | "naoh" | "koh" | "caoh2" | "nh3" | "nahco3";

export type Stoff = {
  id: StoffId;
  name: string;
  formel: string;
  art: "saeure" | "base";
  /** gibt praktisch alle Protonen ab bzw. zerfällt ganz in Ionen */
  stark: boolean;
  /** pKs je Protonenstufe; fehlt bei Metallhydroxiden */
  pks?: number[];
  /** Ladung der Form mit allen Protonen (0 bei Säuren, +1 beim Ammonium-Ion) */
  start: number;
  /** Formeln der Stufen, von allen Protonen bis zum Säurerest-Ion */
  stufen?: string[];
  kation?: { formel: string; name: string; ladung: number; leit: number };
  /** Hydroxid-Ionen je Einheit (Metallhydroxide) */
  oh?: number;
  /** Beweglichkeit des Säurerests je Ladung, S·cm²/mol */
  leit: number;
  /** Name der verdünnten Lösung, wie sie auf der Flasche steht */
  loesung: string;
};

const NA = { formel: "Na⁺", name: "Natrium-Ion", ladung: 1, leit: 50 };

export const STOFFE: Record<StoffId, Stoff> = {
  hcl: { id: "hcl", name: "Chlorwasserstoff", formel: "HCl", art: "saeure", stark: true, pks: [-6], start: 0, stufen: ["HCl", "Cl⁻"], leit: 76, loesung: "Salzsäure" },
  hno3: { id: "hno3", name: "Salpetersäure", formel: "HNO₃", art: "saeure", stark: true, pks: [-1.4], start: 0, stufen: ["HNO₃", "NO₃⁻"], leit: 71, loesung: "verdünnte Salpetersäure" },
  h2so4: { id: "h2so4", name: "Schwefelsäure", formel: "H₂SO₄", art: "saeure", stark: true, pks: [-3, 1.99], start: 0, stufen: ["H₂SO₄", "HSO₄⁻", "SO₄²⁻"], leit: 80, loesung: "verdünnte Schwefelsäure" },
  h2so3: { id: "h2so3", name: "Schweflige Säure", formel: "H₂SO₃", art: "saeure", stark: false, pks: [1.85, 7.2], start: 0, stufen: ["H₂SO₃", "HSO₃⁻", "SO₃²⁻"], leit: 72, loesung: "Schweflige Säure" },
  h2co3: { id: "h2co3", name: "Kohlensäure", formel: "H₂CO₃", art: "saeure", stark: false, pks: [6.35, 10.33], start: 0, stufen: ["H₂CO₃", "HCO₃⁻", "CO₃²⁻"], leit: 45, loesung: "Mineralwasser" },
  h3po4: { id: "h3po4", name: "Phosphorsäure", formel: "H₃PO₄", art: "saeure", stark: false, pks: [2.16, 7.21, 12.32], start: 0, stufen: ["H₃PO₄", "H₂PO₄⁻", "HPO₄²⁻", "PO₄³⁻"], leit: 57, loesung: "verdünnte Phosphorsäure" },
  essig: { id: "essig", name: "Ethansäure (Essigsäure)", formel: "CH₃COOH", art: "saeure", stark: false, pks: [4.76], start: 0, stufen: ["CH₃COOH", "CH₃COO⁻"], leit: 41, loesung: "Essigsäure-Lösung" },
  naoh: { id: "naoh", name: "Natriumhydroxid", formel: "NaOH", art: "base", stark: true, start: 0, kation: NA, oh: 1, leit: 0, loesung: "Natronlauge" },
  koh: { id: "koh", name: "Kaliumhydroxid", formel: "KOH", art: "base", stark: true, start: 0, kation: { formel: "K⁺", name: "Kalium-Ion", ladung: 1, leit: 74 }, oh: 1, leit: 0, loesung: "Kalilauge" },
  caoh2: { id: "caoh2", name: "Calciumhydroxid", formel: "Ca(OH)₂", art: "base", stark: true, start: 0, kation: { formel: "Ca²⁺", name: "Calcium-Ion", ladung: 2, leit: 119 }, oh: 2, leit: 0, loesung: "Kalkwasser" },
  nh3: { id: "nh3", name: "Ammoniak", formel: "NH₃", art: "base", stark: false, pks: [9.25], start: 1, stufen: ["NH₄⁺", "NH₃"], leit: 73, loesung: "Ammoniakwasser" },
  nahco3: { id: "nahco3", name: "Natriumhydrogencarbonat", formel: "NaHCO₃", art: "base", stark: false, pks: [6.35, 10.33], start: 0, stufen: ["H₂CO₃", "HCO₃⁻", "CO₃²⁻"], kation: NA, leit: 45, loesung: "Natron-Lösung" },
};

/**
 * Flüssigkeiten aus dem Alltag für »Was ist sauer?«. Der pH ist ein typischer Wert: Je nach Sorte schwankt er
 * um einige Zehntel. `leitet`: 0 gar nicht, 1 schwach, 2 gut (nur zum Vergleichen).
 */
export type Alltag = { id: string; name: string; icon: string; pH: number; leitet: 0 | 1 | 2; farbe: string; gefahr?: string; warum: string };

export const ALLTAG: Alltag[] = [
  { id: "batterie", name: "Batteriesäure", icon: "🔋", pH: 0.3, leitet: 2, farbe: "#eef3f6", gefahr: "stark ätzend", warum: "Schwefelsäure im Autoakku. Nie öffnen!" },
  { id: "magen", name: "Magensaft", icon: "🫃", pH: 1.5, leitet: 2, farbe: "#f3efd2", warum: "Salzsäure hilft beim Verdauen und tötet Keime. Eine Schleimschicht schützt den Magen." },
  { id: "zitrone", name: "Zitronensaft", icon: "🍋", pH: 2.3, leitet: 1, farbe: "#f6efb0", warum: "Sauer durch Citronensäure." },
  { id: "essig", name: "Essig", icon: "🥗", pH: 2.4, leitet: 1, farbe: "#f7f1dc", warum: "Fünf Prozent Ethansäure. Sie löst Kalk aus dem Wasserkocher." },
  { id: "cola", name: "Cola", icon: "🥤", pH: 2.5, leitet: 1, farbe: "#6b3a1c", warum: "Fast so sauer wie Zitronensaft. Der Zucker überdeckt es." },
  { id: "saft", name: "Orangensaft", icon: "🍊", pH: 3.5, leitet: 1, farbe: "#f5b52e", warum: "Citronensäure, aber weniger als in der Zitrone." },
  { id: "kaffee", name: "Kaffee", icon: "☕", pH: 5, leitet: 1, farbe: "#4b2a17", warum: "Beim Rösten entstehen schwache Säuren." },
  { id: "regen", name: "Regen", icon: "🌧️", pH: 5.6, leitet: 0, farbe: "#eaf4fa", warum: "Auch sauberer Regen ist leicht sauer: In ihm löst sich Kohlenstoffdioxid aus der Luft." },
  { id: "milch", name: "Milch", icon: "🥛", pH: 6.6, leitet: 1, farbe: "#fbfaf4", warum: "Fast neutral. Wird sie sauer, haben Bakterien Milchsäure gebildet." },
  { id: "wasser", name: "Reines Wasser", icon: "💧", pH: 7, leitet: 0, farbe: "#eaf6fd", warum: "Genau so viele Wasserstoff-Ionen wie Hydroxid-Ionen: neutral." },
  { id: "blut", name: "Blut", icon: "🩸", pH: 7.4, leitet: 2, farbe: "#b3202c", warum: "Der Körper hält 7,35 bis 7,45 ganz genau ein. Schon kleine Abweichungen sind gefährlich." },
  { id: "meer", name: "Meerwasser", icon: "🌊", pH: 8.1, leitet: 2, farbe: "#dcf0f2", warum: "Leicht basisch. Weil das Meer Kohlenstoffdioxid aufnimmt, sinkt der Wert langsam." },
  { id: "natron", name: "Natron-Lösung", icon: "🧁", pH: 8.3, leitet: 2, farbe: "#f1f5f6", warum: "Natriumhydrogencarbonat aus dem Backpulver." },
  { id: "seife", name: "Seifenlauge", icon: "🧼", pH: 9.5, leitet: 1, farbe: "#e8eef7", warum: "Basisch, deshalb brennt sie in den Augen und trocknet die Haut aus." },
  { id: "ammoniak", name: "Ammoniak-Reiniger", icon: "🪟", pH: 11.5, leitet: 1, farbe: "#eef4f1", gefahr: "reizend", warum: "Ammoniak nimmt dem Wasser Protonen weg, übrig bleiben Hydroxid-Ionen." },
  { id: "rohr", name: "Rohrreiniger", icon: "🚰", pH: 13.5, leitet: 2, farbe: "#eef1ee", gefahr: "stark ätzend", warum: "Natriumhydroxid zersetzt Haare und Fett und genauso die Haut." },
];

export const sauerOderBasisch = (ph: number) => (Math.abs(ph - 7) < 0.05 ? "neutral" : ph < 7 ? "sauer" : "basisch");
