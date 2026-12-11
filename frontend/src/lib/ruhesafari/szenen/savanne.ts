import type { Szene } from "../typen";
import { ausKreaturen } from "./ausKreaturen";

/**
 * Savanne (Blender-Render): Grasland mit Schirmakazien, links in der Mitte ein Wasserloch (Flusspferd),
 * vorn freier Boden. Große Tiere stehen weiter hinten, kleine vorn.
 * Die Tiere sind Bögen aus lib/pixel/kreaturen (scripts/ruhesafari/tiere_savanne.py).
 */
export const SAVANNE: Szene = ausKreaturen({
  id: "savanne",
  name: "Savanne",
  icon: "🦒",
  beschreibung: "Weites Grasland unter Akazien. Wer still ist, sieht bald die ersten Hälse über dem Gras.",
}, {
  zebra: { x: [0.3, 0.9], y: [0.8, 0.9] },
  erdmaennchen: { x: [0.08, 0.92], y: [0.88, 0.97] },
  strauss: { x: [0.35, 0.92], y: [0.78, 0.88] },
  giraffe: { x: [0.4, 0.9], y: [0.76, 0.82] },
  warzenschwein: { x: [0.08, 0.92], y: [0.86, 0.96] },
  elefant: { x: [0.36, 0.86], y: [0.76, 0.84] },
  nashorn: { x: [0.3, 0.88], y: [0.8, 0.9] },
  flusspferd: { x: [0.14, 0.27], y: [0.675, 0.69] },
  gepard: { x: [0.1, 0.9], y: [0.82, 0.94] },
  schuppentier: { x: [0.08, 0.92], y: [0.9, 0.97] },
});
