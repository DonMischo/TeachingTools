import type { Szene } from "../typen";
import { ausKreaturen } from "./ausKreaturen";

/**
 * Korallenriff (Blender-Render): Blick unter Wasser. Fische, Qualle, Schildkröte und Rochen schweben
 * im freien Wasser, Seestern, Krebs, Oktopus und Muräne sitzen vorn auf dem Sand.
 * Die Tiere sind Bögen aus lib/pixel/kreaturen (scripts/ruhesafari/tiere_riff.py).
 */
export const RIFF: Szene = ausKreaturen({
  id: "riff",
  name: "Korallenriff",
  icon: "🐠",
  beschreibung: "Warmes, klares Wasser über bunten Korallen. Fische trauen sich nur heraus, wenn es ruhig bleibt.",
}, {
  clownfisch: { x: [0.08, 0.9], y: [0.5, 0.7] },
  doktorfisch: { x: [0.08, 0.9], y: [0.26, 0.52] },
  seestern: { x: [0.08, 0.92], y: [0.9, 0.97] },
  qualle: { x: [0.1, 0.9], y: [0.2, 0.44] },
  einsiedlerkrebs: { x: [0.08, 0.92], y: [0.9, 0.97] },
  schildkroete: { x: [0.1, 0.85], y: [0.3, 0.54] },
  oktopus: { x: [0.1, 0.9], y: [0.86, 0.95] },
  muraene: { x: [0.3, 0.7], y: [0.84, 0.9] },
  seepferdchen: { x: [0.1, 0.9], y: [0.44, 0.66] },
  mantarochen: { x: [0.15, 0.85], y: [0.18, 0.36] },
});
