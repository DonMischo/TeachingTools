import type { Szene } from "../typen";
import { ausKreaturen } from "./ausKreaturen";

/** Wasserlinie des offenen Meers (Anteil der Bildhöhe) */
const WASSER_ARKTIS = 0.648;

/**
 * Arktis (Blender-Render): vorn Schnee, dahinter offenes Wasser mit Schollen (der Narwal), hinten Eisberge;
 * nachts Polarlicht. Robbe und Walross liegen an der Eiskante.
 * Die Tiere sind Bögen aus lib/pixel/kreaturen (scripts/ruhesafari/tiere_arktis.py).
 */
export const ARKTIS: Szene = ausKreaturen({
  id: "arktis",
  name: "Arktis",
  icon: "🐻‍❄️",
  beschreibung: "Packeis und Schnee bis zum Horizont. In der Stille wagen sich die Tiere des Nordens hervor.",
}, {
  schneehase: { x: [0.08, 0.92], y: [0.84, 0.96] },
  polarfuchs: { x: [0.08, 0.92], y: [0.82, 0.95] },
  robbe: { x: [0.1, 0.9], y: [0.745, 0.78] },
  rentier: { x: [0.1, 0.88], y: [0.8, 0.88] },
  lemming: { x: [0.08, 0.92], y: [0.88, 0.97] },
  walross: { x: [0.1, 0.88], y: [0.75, 0.79] },
  eisbaer: { x: [0.1, 0.88], y: [0.8, 0.9] },
  moschusochse: { x: [0.1, 0.88], y: [0.8, 0.88] },
  schneeeule: { x: [0.08, 0.92], y: [0.82, 0.94] },
  narwal: { x: [0.18, 0.82], y: [WASSER_ARKTIS, WASSER_ARKTIS] },
});
