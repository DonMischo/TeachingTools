/**
 * Digipick (Vorbild: Starfield): Ringe mit Lücken, Dietriche mit Zähnen. Ein Dietrich passt in einen Ring,
 * wenn jeder Zahn nach der Drehung auf eine noch freie Lücke trifft. Jedes Schloss entsteht aus seinen
 * Dietrichen (darum lösbar), dazu kommen Köder, die nirgends ganz gebraucht werden.
 */
import { ganz, mische, type Zufall } from "./zufall";

export const N = 24;            // Plätze je Ring
export type Pick = { id: number; zaehne: number[] };
export type Schloss = { ringe: number[][]; picks: Pick[]; loesung: { ring: number; pick: number; dreh: number }[] };

export const lagen = (p: Pick, dreh: number) => p.zaehne.map(z => (z + dreh) % N).sort((a, b) => a - b);

export function passt(luecken: number[], belegt: number[], pos: number[]) {
  return pos.every(x => luecken.includes(x) && !belegt.includes(x));
}

function zufallsPick(r: Zufall, id: number): Pick {
  const zahl = 2 + ganz(r, 3); // 2..4 Zähne
  const s = new Set<number>([0]);
  while (s.size < zahl) s.add(1 + ganz(r, N - 1));
  return { id, zaehne: [...s].sort((a, b) => a - b) };
}

/** Schloss mit `ringe` Ringen, je zwei Dietriche pro Ring, plus `koeder` überzählige. */
export function erzeuge(r: Zufall, ringe: number, koeder = 2): Schloss {
  const aus: number[][] = [];
  const picks: Pick[] = [];
  const loesung: Schloss["loesung"] = [];
  let id = 0;
  for (let k = 0; k < ringe; k++) {
    for (;;) {
      const a = zufallsPick(r, id), b = zufallsPick(r, id + 1);
      const da = ganz(r, N), db = ganz(r, N);
      const pa = lagen(a, da), pb = lagen(b, db);
      if (pa.some(x => pb.includes(x))) continue;
      aus.push([...new Set([...pa, ...pb])].sort((x, y) => x - y));
      picks.push(a, b);
      loesung.push({ ring: k, pick: a.id, dreh: da }, { ring: k, pick: b.id, dreh: db });
      id += 2;
      break;
    }
  }
  for (let k = 0; k < koeder; k++) picks.push(zufallsPick(r, id++));
  return { ringe: aus, picks: mische(r, picks), loesung };
}

export const ZEIT = 120;
export const RINGE = [2, 3, 4];
export const punkteSchloss = (stufe: number, rest: number, zurueck: number) => Math.max(30, 80 + stufe * 30 + Math.round(rest / 2) - zurueck * 5);
