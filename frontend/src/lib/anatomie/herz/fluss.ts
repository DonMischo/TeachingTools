/**
 * Die Tröpfchen im Herzen zeigen den Weg des Blutes. Wege durch eine Klappe hängen an der Menge,
 * die durch sie geflossen ist: Ist die Klappe zu, ändert sich die Menge nicht und die Tröpfchen stehen.
 */
import { phase, type Zustand } from "./schlag";

export type Seite = "rechts" | "links";
type Pt = [number, number];
/** `art`: »zu« fließt ständig in den Vorhof, »ein« durch die Segelklappe, »aus« durch die Taschenklappe. */
export type Weg = { art: "zu" | "ein" | "aus"; seite: Seite; vor: Pt[]; nach: Pt[]; zahl: number };

export const WEGE: Weg[] = [
  { art: "zu", seite: "rechts", zahl: 6, vor: [[70, 0], [70, 60], [74, 100]], nach: [[82, 128]] },
  { art: "zu", seite: "rechts", zahl: 6, vor: [[47, 298], [44, 240], [46, 195]], nach: [[58, 168], [78, 142]] },
  { art: "zu", seite: "links", zahl: 5, vor: [[278, 114], [245, 118]], nach: [[212, 126], [198, 132]] },
  { art: "zu", seite: "links", zahl: 5, vor: [[278, 149], [248, 146]], nach: [[212, 141], [198, 138]] },
  { art: "ein", seite: "rechts", zahl: 6, vor: [[84, 126], [90, 148], [92, 171]], nach: [[96, 200], [110, 232], [132, 250]] },
  { art: "ein", seite: "links", zahl: 6, vor: [[195, 126], [188, 146], [182, 165]], nach: [[184, 195], [182, 228], [177, 254]] },
  { art: "aus", seite: "rechts", zahl: 6, vor: [[136, 246], [120, 200], [123, 146]], nach: [[123, 118], [137, 100], [158, 88], [192, 82], [250, 74], [284, 70]] },
  { art: "aus", seite: "rechts", zahl: 6, vor: [[126, 238], [126, 190], [123, 146]], nach: [[123, 120], [138, 95], [128, 82], [95, 82], [55, 80], [2, 75]] },
  { art: "aus", seite: "links", zahl: 6, vor: [[176, 248], [162, 200], [156, 159]], nach: [[150, 124], [128, 90], [130, 56], [166, 39], [198, 60], [208, 100], [212, 185], [214, 296]] },
];

/** Punkt bei Anteil `f` eines Linienzugs. */
function entlang(p: Pt[], f: number): Pt {
  const l = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
  let s = f * l.reduce((a, b) => a + b, 0), i = 0;
  while (i < l.length - 1 && s > l[i]) s -= l[i++];
  const t = l[i] ? s / l[i] : 0;
  return [p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t];
}

const rest = (x: number) => x - Math.floor(x);

/** Durchgeflossene Schlagmengen bis hierher, beide stetig. `nr` zählt die Schläge. */
export function mengen(nr: number, z: Zustand) {
  return {
    ein: nr + (z.teilzeit === "fuellung" ? 1 + z.ein : z.ein) - 0.8,
    aus: nr + (z.teilzeit === "fuellung" ? 1 : z.aus),
  };
}

/** Anteil am Weg (0 … 1); die Klappe liegt bei 0,5. */
export function anteil(w: Weg, k: number, menge: { ein: number; aus: number }, uhr: number): number {
  if (w.art === "zu") return rest(uhr * 0.3 + k / w.zahl);
  // Steht die Klappe zu, liegt kein Tröpfchen näher als ein Zwölftel an ihr.
  const m = w.art === "ein" ? menge.ein - 0.2 : menge.aus;
  return rest(m * 0.5 + (k + 0.5) / w.zahl);
}

export type Tropfen = { x: number; y: number; seite: Seite; art: Weg["art"] };

export function tropfen(zeit: number, hf: number, nr: number, uhr: number): Tropfen[] {
  const menge = mengen(nr, phase(zeit, hf));
  return WEGE.flatMap(w => Array.from({ length: w.zahl }, (_, k) => {
    const u = anteil(w, k, menge, uhr);
    const [x, y] = u < 0.5 ? entlang(w.vor, u * 2) : entlang([w.vor[w.vor.length - 1], ...w.nach], (u - 0.5) * 2);
    return { x, y, seite: w.seite, art: w.art };
  }));
}
