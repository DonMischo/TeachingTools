/**
 * Licht in der Nacht: Die Fackel (einmal gefertigt, bleibt für immer) leuchtet rund um die Figur, und manche Wesen geben von sich aus Licht.
 * Reine Rechnung; die Ansichten (Welt.tsx, szene.ts) zeichnen das Licht.
 */
import type { Stand } from "./stand";

/** Die Fackel gehört in die Tasche und ist nicht ausgeschaltet */
export const FACKEL = "fackel";
export const fackelAn = (s: Pick<Stand, "tasche" | "fackelAus">): boolean => s.tasche.includes(FACKEL) && !s.fackelAus;
/** So weit leuchtet die Fackel (in Feldern) */
export const FACKEL_REICHWEITE = 3.6;

/** Wesen, die leuchten (Kennung → Farbe RGB, Reichweite in Feldern): Sie erhellen ihre Umgebung, solange man sie sieht */
export const LEUCHTEND: Record<string, { farbe: [number, number, number]; reichweite: number }> = {
  "will-o-the-wisp": { farbe: [170, 255, 200], reichweite: 3.4 },
  luz_mala: { farbe: [255, 226, 140], reichweite: 3 },
  "luz-mala": { farbe: [255, 226, 140], reichweite: 3 },
  fairy: { farbe: [255, 214, 250], reichweite: 2.8 },
  pixie: { farbe: [190, 255, 220], reichweite: 2.6 },
  peri: { farbe: [255, 190, 230], reichweite: 2.8 },
  "tylwyth-teg": { farbe: [200, 230, 255], reichweite: 3 },
  "nature-spirit": { farbe: [190, 255, 170], reichweite: 3.2 },
  "bang-fai-phaya-nak": { farbe: [255, 120, 120], reichweite: 3.6 },
  "kitsune-fox-form": { farbe: [255, 170, 120], reichweite: 3 },
};
export const leuchtet = (kennung: string) => LEUCHTEND[kennung];

/**
 * Finstere Gebiete: In den Höhlen ist es immer stockdunkel, auch am Tag. Ohne Fackel sieht man dort nichts; Licht geben nur die Fackel,
 * leuchtende Wesen und der Teleportstein. Die Ansichten zeichnen dafür volle Nacht und eine fast schwarze Dunkelheit (Welt.tsx, szene.ts).
 */
export const FINSTER = new Set(["caves", "underworld"]);
export const istFinster = (region: string | undefined): boolean => !!region && FINSTER.has(region);
