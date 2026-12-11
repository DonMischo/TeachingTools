import type { Szene } from "../typen";
import { ausKreaturen } from "./ausKreaturen";

/** Oberkante des großen Asts (Anteil der Bildhöhe) */
const AST = 0.414;

/**
 * Regenwald (Blender-Render): dichtes Grün, ein dicker Ast quer durchs Bild (Oberkante = AST) für Vögel,
 * Affe, Leguan und Boa; das Faultier hängt daran. Frosch, Tapir und Jaguar leben am Boden.
 * Die Tiere sind Bögen aus lib/pixel/kreaturen (scripts/ruhesafari/tiere_dschungel.py).
 */
export const DSCHUNGEL: Szene = ausKreaturen({
  id: "dschungel",
  name: "Dschungel",
  icon: "🦜",
  beschreibung: "Feuchter Regenwald voller Blätter und Lianen. Viele Tiere sitzen gut versteckt im Geäst.",
}, {
  frosch: { x: [0.15, 0.85], y: [0.88, 0.97] },
  tukan: { x: [0.1, 0.9], y: [AST, AST] },
  ara: { x: [0.1, 0.9], y: [AST, AST] },
  kapuziner: { x: [0.1, 0.9], y: [AST, AST] },
  leguan: { x: [0.1, 0.9], y: [AST, AST] },
  faultier: { x: [0.12, 0.88], y: [AST, AST] },
  tapir: { x: [0.15, 0.85], y: [0.8, 0.9] },
  boa: { x: [0.12, 0.88], y: [AST, AST] },
  jaguar: { x: [0.15, 0.85], y: [0.82, 0.93] },
  harpyie: { x: [0.1, 0.9], y: [AST, AST] },
});
