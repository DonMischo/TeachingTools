/**
 * Matrix-Lauf (Vorbild: die Matrix aus Shadowrun, eigene Regeln).
 * Rundenweise zum Host laufen, ohne dass ein ICE-Wächter dich berührt.
 * Du siehst bei jedem ICE das nächste Feld seiner Runde. Daten einsammeln gibt Punkte.
 */
export type Pos = [number, number];
export type Ebene = { name: string; text: string; raster: string[]; ice: Pos[][] };

export const EBENEN: Ebene[] = [
  {
    name: "Gateway", text: "Ein Wächter pendelt vor dem Tor.",
    raster: [
      "#########",
      "#S..#..Z#",
      "#...#...#",
      "#...D...#",
      "#########",
    ],
    ice: [[[3, 3], [4, 3], [5, 3], [6, 3], [5, 3], [4, 3]]],
  },
  {
    name: "Datenhalle", text: "Zwei Wächter, ein Tresor mit Daten.",
    raster: [
      "###########",
      "#S........#",
      "#.###.###.#",
      "#.#D...D#.#",
      "#.###.###.#",
      "#........Z#",
      "###########",
    ],
    ice: [
      [[1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [3, 1], [2, 1], [1, 1], [1, 2]],
      [[9, 3], [9, 4], [9, 5], [8, 5], [7, 5], [6, 5], [7, 5], [8, 5], [9, 5], [9, 4]],
    ],
  },
  {
    name: "Kernschmelze", text: "Ein Wächter kreist um den Pfeiler.",
    raster: [
      "###########",
      "#S........#",
      "#.........#",
      "#....#....#",
      "#...D#D...#",
      "#.........#",
      "#........Z#",
      "###########",
    ],
    ice: [
      [[3, 2], [4, 2], [5, 2], [6, 2], [6, 3], [6, 4], [6, 5], [5, 5], [4, 5], [3, 5], [3, 4], [3, 3]],
      [[8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 4], [8, 3], [8, 2]],
    ],
  },
  {
    name: "Wachablösung", text: "Zwei Wächter pendeln senkrecht, einer wacht hinter dem Tor.",
    raster: [
      "###########",
      "#S...#...Z#",
      "#.##.#.##.#",
      "#....D....#",
      "#.##.#.##.#",
      "#...D#D...#",
      "###########",
    ],
    ice: [
      [[4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [4, 4], [4, 3], [4, 2]],
      [[6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 2], [6, 3], [6, 4]],
      [[7, 3], [8, 3], [7, 3], [6, 3]],
    ],
  },
  {
    name: "Spiegelsaal", text: "Zwei Wächter laufen gegeneinander durch die Hallen, ein dritter quert.",
    raster: [
      "###########",
      "#S.......Z#",
      "#.........#",
      "#..#...#..#",
      "#.........#",
      "#D.......D#",
      "###########",
    ],
    ice: [
      [[1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [8, 2], [7, 2], [6, 2], [5, 2], [4, 2], [3, 2], [2, 2]],
      [[9, 4], [8, 4], [7, 4], [6, 4], [5, 4], [4, 4], [3, 4], [2, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4]],
      [[5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 4], [5, 3], [5, 2]],
    ],
  },
  {
    name: "Kernzugriff", text: "Der Tresor: ein Wächter kreist um den Pfeiler, zwei pendeln an den Rändern.",
    raster: [
      "#############",
      "#S....#.....#",
      "#.##.....##.#",
      "#..D..#..D..#",
      "#.##.....##.#",
      "#....#.....Z#",
      "#############",
    ],
    ice: [
      [[5, 2], [6, 2], [7, 2], [7, 3], [7, 4], [6, 4], [5, 4], [5, 3]],
      [[1, 3], [1, 4], [1, 3], [1, 2], [1, 1], [1, 2]],
      [[11, 1], [11, 2], [11, 3], [11, 4], [11, 3], [11, 2]],
    ],
  },
];

export type Zustand = { x: number; y: number; t: number; daten: string[]; zuege: number; tot: boolean; geschafft: boolean };

export const start = (e: Ebene): Zustand => {
  for (let y = 0; y < e.raster.length; y++) {
    const x = e.raster[y].indexOf("S");
    if (x >= 0) return { x, y, t: 0, daten: [], zuege: 0, tot: false, geschafft: false };
  }
  throw new Error("Ebene ohne Start");
};

export const icePos = (e: Ebene, t: number): Pos[] => e.ice.map(p => p[t % p.length]);

export const frei = (e: Ebene, x: number, y: number) => (e.raster[y]?.[x] ?? "#") !== "#";

export type Zug = "hoch" | "runter" | "links" | "rechts" | "warten";
const D: Record<Zug, Pos> = { hoch: [0, -1], runter: [0, 1], links: [-1, 0], rechts: [1, 0], warten: [0, 0] };

/** Ein Zug: erst du, dann bewegen sich alle ICE. Wer tauscht oder landet auf demselben Feld, ist erwischt. */
export function schritt(e: Ebene, z: Zustand, zug: Zug): Zustand {
  if (z.tot || z.geschafft) return z;
  const nx = z.x + D[zug][0], ny = z.y + D[zug][1];
  if (!frei(e, nx, ny)) return z;
  const vorher = icePos(e, z.t), nachher = icePos(e, z.t + 1);
  const erwischt = nachher.some((p, i) =>
    (p[0] === nx && p[1] === ny) || (vorher[i][0] === nx && vorher[i][1] === ny && p[0] === z.x && p[1] === z.y));
  const schluessel = `${nx},${ny}`;
  const daten = e.raster[ny][nx] === "D" && !z.daten.includes(schluessel) ? [...z.daten, schluessel] : z.daten;
  return { x: nx, y: ny, t: z.t + 1, daten, zuege: z.zuege + 1, tot: erwischt, geschafft: !erwischt && e.raster[ny][nx] === "Z" };
}

const ggt = (a: number, b: number): number => (b ? ggt(b, a % b) : a);
export const periode = (e: Ebene) => e.ice.reduce((p, w) => (p * w.length) / ggt(p, w.length), 1);

/** Breitensuche über (Feld, Takt): gibt es einen Weg zum Host, und wie viele Daten lassen sich dabei holen? */
export function loesbar(e: Ebene): { ok: boolean; zuege: number; maxDaten: number } {
  const P = periode(e);
  const s = start(e);
  // Zustand: x,y,t mod P, Menge eingesammelter Daten (als Bitmaske der D-Felder)
  const dIndex = new Map<string, number>();
  e.raster.forEach((zeile, y) => [...zeile].forEach((c, x) => { if (c === "D") dIndex.set(`${x},${y}`, dIndex.size); }));
  const key = (z: Zustand, maske: number) => `${z.x},${z.y},${z.t % P},${maske}`;
  const maskeVon = (z: Zustand) => z.daten.reduce((m, k) => m | (1 << dIndex.get(k)!), 0);
  const gesehen = new Set([key(s, 0)]);
  let welle: Zustand[] = [s];
  let best = -1, bestZuege = 0;
  for (let tiefe = 0; welle.length && tiefe < 400; tiefe++) {
    const neu: Zustand[] = [];
    for (const z of welle) {
      for (const zug of Object.keys(D) as Zug[]) {
        const n = schritt(e, z, zug);
        if (n === z || n.tot) continue;
        if (n.geschafft) { if (n.daten.length > best) { best = n.daten.length; bestZuege = n.zuege; } continue; }
        const k = key(n, maskeVon(n));
        if (gesehen.has(k)) continue;
        gesehen.add(k); neu.push(n);
      }
    }
    welle = neu;
  }
  return { ok: best >= 0, zuege: bestZuege, maxDaten: Math.max(best, 0) };
}

export const punkteIce = (z: Zustand): number => (z.geschafft ? Math.max(50, 300 + z.daten.length * 150 - z.zuege * 5) : 0);
