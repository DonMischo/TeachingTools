/** Schaltkreis (Vorbild Watch Dogs): Knoten umschalten, bis der ganze Kreis leuchtet. Ein Klick schaltet den Knoten und seine Nachbarn. */
import { ganz, type Zufall } from "./zufall";

export const GROESSEN = [3, 4, 5];
export type Brett = { n: number; an: boolean[]; klicks: number[] };

export function druecke(an: boolean[], n: number, i: number): boolean[] {
  const x = i % n, y = Math.floor(i / n);
  const neu = [...an];
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a = x + dx, b = y + dy;
    if (a >= 0 && a < n && b >= 0 && b < n) neu[b * n + a] = !neu[b * n + a];
  }
  return neu;
}

export const fertig = (an: boolean[]) => an.every(Boolean);

/** Startet vom leuchtenden Kreis und klickt zufällig – so ist jedes Brett lösbar (dieselben Klicks noch einmal lösen es). */
export function erzeuge(r: Zufall, n: number, klicks: number): Brett {
  for (let versuch = 0; versuch < 50; versuch++) {
    let an = Array(n * n).fill(true) as boolean[];
    const gewaehlt = new Set<number>();
    while (gewaehlt.size < klicks) gewaehlt.add(ganz(r, n * n));
    for (const i of gewaehlt) an = druecke(an, n, i);
    if (!fertig(an)) return { n, an, klicks: [...gewaehlt] };
  }
  return { n, an: druecke(Array(n * n).fill(true), n, 0), klicks: [0] };
}

export const KLICKS = [3, 4, 6];
export const punkteFuer = (stufe: number, zuege: number, minimal: number) => Math.max(40, 120 + stufe * 40 - Math.max(0, zuege - minimal) * 15);
