import type { Szene } from "../typen";
import { ausKreaturen } from "./ausKreaturen";

/** Oberkante des Asts, auf dem der Kauz sitzt (Anteil der Bildhöhe) */
const AST_WALD = 0.474;

/**
 * Wald (Blender-Render): Lichtung im Mischwald mit Bach, Baumstumpf und liegendem Stamm. Der Waldkauz
 * sitzt auf dem Ast der Eiche links (Oberkante des Asts = y).
 * Die Tiere sind Bögen aus lib/pixel/kreaturen (scripts/ruhesafari/tiere_wald.py).
 */
export const WALD: Szene = ausKreaturen({
  id: "wald",
  name: "Wald",
  icon: "🦊",
  beschreibung: "Eine Lichtung im Mischwald. Rehe und Füchse sind scheu – nur in der Stille kommen sie näher.",
}, {
  eichhoernchen: { x: [0.08, 0.92], y: [0.84, 0.95] },
  igel: { x: [0.08, 0.92], y: [0.9, 0.97] },
  hase: { x: [0.08, 0.92], y: [0.82, 0.94] },
  fuchs: { x: [0.08, 0.9], y: [0.82, 0.92] },
  rotkehlchen: { x: [0.08, 0.92], y: [0.86, 0.96] },
  reh: { x: [0.2, 0.85], y: [0.78, 0.86] },
  dachs: { x: [0.1, 0.88], y: [0.86, 0.95] },
  wildschwein: { x: [0.1, 0.88], y: [0.82, 0.9] },
  luchs: { x: [0.1, 0.88], y: [0.82, 0.9] },
  waldkauz: { x: [0.15, 0.24], y: [AST_WALD, AST_WALD] },
});
