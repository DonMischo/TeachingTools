/**
 * Farbfassungen je Region (Colourways): Dieselben Häuser und Bäume bekommen je Region eine andere Fassung, ohne die Modelle zu ändern.
 * Gedacht wie die Streifen im Palettenwerkzeug (palettekit): ein Eintrag je Teil (dach, wand, krone …), dazu `*` für alle übrigen.
 * Jeder Eintrag mischt die Grundfarbe des Teils (Hex) zu `stark` (0 bis 1) in Richtung `farbe`. Leuchtende Teile und Wasser bleiben unberührt.
 */
export interface Streifen { farbe: number; stark: number }
export interface Fassung { name: string; teile: Record<string, Streifen> }

export const FASSUNGEN: Record<string, Fassung> = {
  // Schnee: weiße Dächer und Kronen, kühle Wände
  ice: { name: "Winter", teile: { dach: { farbe: 0xf2f6ff, stark: 0.85 }, krone: { farbe: 0xe6f0ff, stark: 0.55 }, wand: { farbe: 0xd6e2f2, stark: 0.3 }, "*": { farbe: 0xdce6f4, stark: 0.2 } } },
  mountains: { name: "Hochland", teile: { dach: { farbe: 0x6c7488, stark: 0.3 }, wand: { farbe: 0xb8b2a8, stark: 0.25 }, krone: { farbe: 0x2f5a4a, stark: 0.2 } } },
  // düstere Regionen: Farben gedämpft Richtung kaltes Blaugrau
  moor: { name: "Nebel", teile: { "*": { farbe: 0x6a7a74, stark: 0.3 }, krone: { farbe: 0x56684c, stark: 0.35 } } },
  dark_forest: { name: "Düster", teile: { "*": { farbe: 0x3c4a58, stark: 0.38 }, krone: { farbe: 0x1f3a2c, stark: 0.4 } } },
  graveyard: { name: "Gruft", teile: { "*": { farbe: 0x4a4e72, stark: 0.4 }, krone: { farbe: 0x2c3448, stark: 0.4 } } },
  mythic_forest: { name: "Mondlicht", teile: { "*": { farbe: 0x7c80ff, stark: 0.28 }, krone: { farbe: 0x9a8cff, stark: 0.35 } } },
  desert: { name: "Sand", teile: { wand: { farbe: 0xe8c690, stark: 0.38 }, dach: { farbe: 0xb8703c, stark: 0.3 }, "*": { farbe: 0xe0c090, stark: 0.15 } } },
  rainforest: { name: "Moos", teile: { wand: { farbe: 0x6a8c58, stark: 0.3 }, dach: { farbe: 0x4a7a3c, stark: 0.3 }, krone: { farbe: 0x2e9a4c, stark: 0.2 } } },
  sea: { name: "Küste", teile: { dach: { farbe: 0xe08060, stark: 0.25 }, wand: { farbe: 0xf4ecd8, stark: 0.25 } } },
  caves: { name: "Höhle", teile: { "*": { farbe: 0x403448, stark: 0.3 } } },
  underworld: { name: "Asche", teile: { "*": { farbe: 0x5a2c2c, stark: 0.35 } } },
};

/** Teile, die nie umgefärbt werden (Licht, Wasser, Glut) */
const AUSSER = new Set(["licht", "wasser"]);

/** Streifen für ein Teil in einer Region, oder null */
export function streifenFuer(region: string, teil: string): Streifen | null {
  const f = FASSUNGEN[region];
  if (!f || AUSSER.has(teil)) return null;
  return f.teile[teil] ?? f.teile["*"] ?? null;
}

/** Mischt `farbe` (Hex, 0xffffff = unbemalt) in Richtung des Streifens */
export function faerbe(farbe: number, s: Streifen): number {
  const mix = (a: number, b: number) => Math.round(a + (b - a) * s.stark);
  const r = mix((farbe >> 16) & 255, (s.farbe >> 16) & 255), g = mix((farbe >> 8) & 255, (s.farbe >> 8) & 255), b = mix(farbe & 255, s.farbe & 255);
  return (r << 16) | (g << 8) | b;
}
