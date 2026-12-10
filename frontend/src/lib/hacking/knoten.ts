/**
 * Knoten-Übernahme (Vorbild: das Netz-Hacken in Deus Ex, eigene Regeln).
 * Von deinem Knoten aus übernimmst du Nachbarn, bis der Kern fällt. Während du
 * hackst, steigt der Alarm; Datenknoten senken ihn, feste Knoten dauern länger.
 */
import { ganz, mische, type Zufall } from "./zufall";

export type Typ = "normal" | "fest" | "daten" | "start" | "kern";
export type Knoten = { id: number; x: number; y: number; typ: Typ; zeit: number; mein: boolean };
export type Netz = {
  spalten: number; zeilen: number;
  knoten: Knoten[]; kanten: [number, number][];
  aktiv: number | null; fortschritt: number; alarm: number; zeit: number;
  ende: null | "sieg" | "entdeckt";
};

export const ZEIT: Record<Typ, number> = { normal: 2.2, fest: 5, daten: 1.6, start: 0, kern: 4 };

export function erzeuge(r: Zufall, spalten = 5, zeilen = 4): Netz {
  const id = (x: number, y: number) => y * spalten + x;
  const alle: [number, number][] = [];
  for (let y = 0; y < zeilen; y++) for (let x = 0; x < spalten; x++) {
    if (x + 1 < spalten) alle.push([id(x, y), id(x + 1, y)]);
    if (y + 1 < zeilen) alle.push([id(x, y), id(x, y + 1)]);
  }
  // Aufspannender Baum (Union-Find) + ein Teil der übrigen Kanten für Umwege
  const eltern = Array.from({ length: spalten * zeilen }, (_, i) => i);
  const wurzel = (a: number): number => (eltern[a] === a ? a : (eltern[a] = wurzel(eltern[a])));
  const kanten: [number, number][] = [];
  const uebrig: [number, number][] = [];
  for (const k of mische(r, alle)) {
    const [a, b] = k;
    if (wurzel(a) !== wurzel(b)) { eltern[wurzel(a)] = wurzel(b); kanten.push(k); } else uebrig.push(k);
  }
  for (const k of uebrig) if (r() < 0.45) kanten.push(k);

  const startY = ganz(r, zeilen), kernY = ganz(r, zeilen);
  const knoten: Knoten[] = [];
  for (let y = 0; y < zeilen; y++) for (let x = 0; x < spalten; x++) {
    let typ: Typ = "normal";
    if (x === 0 && y === startY) typ = "start";
    else if (x === spalten - 1 && y === kernY) typ = "kern";
    else { const p = r(); typ = p < 0.22 ? "fest" : p < 0.4 ? "daten" : "normal"; }
    knoten.push({ id: id(x, y), x, y, typ, zeit: ZEIT[typ], mein: typ === "start" });
  }
  return { spalten, zeilen, knoten, kanten, aktiv: null, fortschritt: 0, alarm: 0, zeit: 0, ende: null };
}

export const nachbarn = (n: Netz, id: number): number[] =>
  n.kanten.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));

export const kannHacken = (n: Netz, id: number): boolean =>
  !n.ende && !n.knoten[id].mein && nachbarn(n, id).some(m => n.knoten[m].mein);

/** Beginnt (oder wechselt) die Übernahme eines Nachbarknotens; der Fortschritt beginnt neu. */
export function starte(n: Netz, id: number): Netz {
  if (!kannHacken(n, id) || n.aktiv === id) return n;
  return { ...n, aktiv: id, fortschritt: 0 };
}

export const alarmRate = (n: Netz): number => 2.4 + 0.45 * n.knoten.filter(k => k.mein).length;

export function tick(n: Netz, dt: number): Netz {
  if (n.ende) return n;
  let { aktiv, fortschritt, alarm } = n;
  let knoten = n.knoten;
  const zeit = n.zeit + dt;
  alarm = Math.min(100, alarm + dt * alarmRate(n));
  let ende: Netz["ende"] = null;
  if (aktiv !== null) {
    fortschritt += dt / knoten[aktiv].zeit;
    if (fortschritt >= 1) {
      const k = knoten[aktiv];
      knoten = knoten.map(x => (x.id === aktiv ? { ...x, mein: true } : x));
      if (k.typ === "daten") alarm = Math.max(0, alarm - 20);
      if (k.typ === "kern") ende = "sieg";
      aktiv = null; fortschritt = 0;
    }
  }
  if (!ende && alarm >= 100) ende = "entdeckt";
  return { ...n, knoten, aktiv, fortschritt, alarm, zeit, ende };
}

export const punkteKnoten = (n: Netz): number => (n.ende === "sieg" ? Math.round(300 + (100 - n.alarm) * 7) : 0);
