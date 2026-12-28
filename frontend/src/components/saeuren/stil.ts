/**
 * Bildsprache aller Blätter von »Säuren und Basen«: ein dunkler Labortisch, dahinter eine Leuchtplatte, vor der
 * man die Farben der Lösungen richtig sieht (in jedem Theme gleich). Teilchen haben überall dieselbe Farbe.
 */
export const LABOR = {
  wand: "#0d1922", wandHell: "#152633", tisch: "#22323d", tischKante: "#0a131a",
  leuchte: "#f6f9fb", leuchteRand: "#cfdde6",
  schrift: "#dfeaf1", leise: "#8fa6b5", linie: "#33495a", akzent: "#ffb454",
  glas: "#a9c3d2", glasHell: "#ffffff", metall: "#8d9ba5",
} as const;

export const TEILCHEN = {
  h3o: { fuell: "#ff5d52", rand: "#8f1d16", schrift: "#2b0503", name: "Oxonium-Ion H₃O⁺ (trägt das H⁺)" },
  oh: { fuell: "#4c9bff", rand: "#123f86", schrift: "#041a3a", name: "Hydroxid-Ion OH⁻" },
  wasser: { fuell: "#a7e3f7", rand: "#3c8ba6", schrift: "#0b3442", name: "Wasser-Molekül H₂O" },
  plus: { fuell: "#ffc24d", rand: "#8a5a00", schrift: "#2e1e00", name: "Metall-Ion oder Ammonium-Ion" },
  minus: { fuell: "#5fd39a", rand: "#176343", schrift: "#04261a", name: "Säurerest-Ion" },
  molekuel: { fuell: "#d2b1ff", rand: "#5b3496", schrift: "#230a4a", name: "Molekül" },
} as const;
export type TeilchenFarbe = keyof typeof TEILCHEN;
