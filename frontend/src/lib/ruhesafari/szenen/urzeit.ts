import type { Szene } from "../typen";
import { ausKreaturen } from "./ausKreaturen";

/**
 * Urzeit (Blender-Render): Ebene mit See, Schachtelhalmen, Baumfarnen und Araukarien, hinten der Vulkan.
 * Flugsaurier und Urvogel am Himmel, der Brachiosaurus weiter hinten.
 * Die Tiere sind Bögen aus lib/pixel/kreaturen (scripts/ruhesafari/tiere_urzeit.py).
 */
export const URZEIT: Szene = ausKreaturen({
  id: "urzeit",
  name: "Urzeit",
  icon: "🦕",
  beschreibung: "Vor 70 Millionen Jahren: Farne, Schachtelhalme und ein rauchender Vulkan. Ganz leise kommen die Riesen.",
}, {
  triceratops: { x: [0.1, 0.88], y: [0.8, 0.9] },
  stegosaurus: { x: [0.1, 0.88], y: [0.8, 0.88] },
  parasaurolophus: { x: [0.1, 0.88], y: [0.78, 0.86] },
  ankylosaurus: { x: [0.1, 0.88], y: [0.84, 0.95] },
  compsognathus: { x: [0.08, 0.92], y: [0.86, 0.96] },
  pteranodon: { x: [0.1, 0.9], y: [0.2, 0.38] },
  brachiosaurus: { x: [0.3, 0.85], y: [0.78, 0.82] },
  spinosaurus: { x: [0.1, 0.86], y: [0.8, 0.86] },
  trex: { x: [0.1, 0.88], y: [0.8, 0.9] },
  archaeopteryx: { x: [0.1, 0.9], y: [0.25, 0.45] },
});
