/**
 * Signal-Labyrinth (Vorbild: Hacken in Prey, 2017): einen Impuls in Echtzeit durch ein Labyrinth steuern.
 * Labyrinth per Tiefensuche (jede Zelle erreichbar, genau ein Weg), Wände als Rechtecke, Kreis-Kollision.
 */
import { ganz, mische, type Zufall } from "./zufall";

export type Wand = { x: number; y: number; b: number; h: number };
export type Lab = { w: number; h: number; waende: Wand[]; kristalle: [number, number][]; ziel: [number, number] };
export const DICKE = 0.14;
export const RADIUS = 0.22;
export const TEMPO = 3.4;            // Zellen pro Sekunde
export const STUFEN: { w: number; h: number; zeit: number }[] = [{ w: 7, h: 5, zeit: 60 }, { w: 9, h: 7, zeit: 80 }, { w: 12, h: 8, zeit: 100 }];

/** Offene Seiten je Zelle: n, o, s, w. */
export function irrgarten(r: Zufall, w: number, h: number) {
  const offen = Array.from({ length: w * h }, () => ({ n: false, o: false, s: false, w: false }));
  const besucht = new Set<number>([0]);
  const stapel = [0];
  while (stapel.length) {
    const i = stapel[stapel.length - 1], x = i % w, y = Math.floor(i / w);
    const nb = mische(r, [[0, -1, "n", "s"], [1, 0, "o", "w"], [0, 1, "s", "n"], [-1, 0, "w", "o"]] as const)
      .map(([dx, dy, a, b]) => ({ j: (y + dy) * w + (x + dx), ok: x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h, a, b }))
      .filter(q => q.ok && !besucht.has(q.j));
    if (!nb.length) { stapel.pop(); continue; }
    const q = nb[0];
    offen[i][q.a] = true; offen[q.j][q.b] = true;
    besucht.add(q.j); stapel.push(q.j);
  }
  return offen;
}

export function erzeuge(r: Zufall, w: number, h: number): Lab {
  const o = irrgarten(r, w, h), t = DICKE, waende: Wand[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = o[y * w + x];
    if (!c.n) waende.push({ x: x - t / 2, y: y - t / 2, b: 1 + t, h: t });
    if (!c.w) waende.push({ x: x - t / 2, y: y - t / 2, b: t, h: 1 + t });
    if (y === h - 1 && !c.s) waende.push({ x: x - t / 2, y: y + 1 - t / 2, b: 1 + t, h: t });
    if (x === w - 1 && !c.o) waende.push({ x: x + 1 - t / 2, y: y - t / 2, b: t, h: 1 + t });
  }
  const kristalle = new Set<number>();
  while (kristalle.size < 3) { const i = 1 + ganz(r, w * h - 2); kristalle.add(i); }
  return { w, h, waende, kristalle: [...kristalle].map(i => [i % w + 0.5, Math.floor(i / w) + 0.5] as [number, number]), ziel: [w - 0.5, h - 0.5] };
}

/** Schiebt den Kreis aus allen Wänden heraus. */
function stoss(x: number, y: number, waende: Wand[]): [number, number] {
  for (const w of waende) {
    const nx = Math.max(w.x, Math.min(x, w.x + w.b)), ny = Math.max(w.y, Math.min(y, w.y + w.h));
    const dx = x - nx, dy = y - ny, d = Math.hypot(dx, dy);
    if (d < RADIUS) {
      if (d > 1e-6) { x = nx + (dx / d) * RADIUS; y = ny + (dy / d) * RADIUS; }
      else { // Mittelpunkt in der Wand: entlang der kürzeren Achse hinaus
        const links = x - w.x, rechts = w.x + w.b - x, oben = y - w.y, unten = w.y + w.h - y, m = Math.min(links, rechts, oben, unten);
        if (m === links) x = w.x - RADIUS; else if (m === rechts) x = w.x + w.b + RADIUS; else if (m === oben) y = w.y - RADIUS; else y = w.y + w.h + RADIUS;
      }
    }
  }
  return [x, y];
}

/** Ein Bewegungsschritt mit Teilschritten, damit nichts durch Wände rutscht. */
export function bewege(pos: [number, number], dx: number, dy: number, dt: number, lab: Lab): [number, number] {
  const len = Math.hypot(dx, dy);
  if (!len) return pos;
  const sx = (dx / len) * TEMPO * dt, sy = (dy / len) * TEMPO * dt;
  const n = Math.max(1, Math.ceil(Math.hypot(sx, sy) / 0.05));
  let [x, y] = pos;
  for (let k = 0; k < n; k++) [x, y] = stoss(x + sx / n, y + sy / n, lab.waende);
  return [Math.max(RADIUS, Math.min(lab.w - RADIUS, x)), Math.max(RADIUS, Math.min(lab.h - RADIUS, y))];
}

export const amZiel = (pos: [number, number], lab: Lab) => Math.hypot(pos[0] - lab.ziel[0], pos[1] - lab.ziel[1]) < 0.35;
export const punkteLab = (stufe: number, rest: number, kristalle: number) => 60 + stufe * 30 + Math.round(rest) + kristalle * 15;
