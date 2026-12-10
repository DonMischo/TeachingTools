/**
 * Knoten-Übernahme (Vorbild: das Netz-Hacken in Deus Ex, eigene Regeln).
 * Von deinem Knoten aus übernimmst du Nachbarn, bis der Kern fällt. Während du
 * hackst, steigt der Alarm; Datenknoten senken ihn, feste Knoten dauern länger.
 * Variante »Mankind Divided«: Dunkelheit (nur Nachbarn deiner Knoten sind zu sehen) und unsichtbare
 * Firewalls, die dich beim ersten Angriff kurz aufhalten.
 */
import { ganz, mische, type Zufall } from "./zufall";

export type Typ = "normal" | "fest" | "daten" | "start" | "kern" | "firewall";
export type Knoten = { id: number; x: number; y: number; typ: Typ; zeit: number; mein: boolean; ausgeloest?: boolean };
export type Netz = {
  spalten: number; zeilen: number;
  knoten: Knoten[]; kanten: [number, number][];
  aktiv: number | null; fortschritt: number; alarm: number; zeit: number;
  ende: null | "sieg" | "entdeckt";
  /** Variante Mankind Divided: Dunkelheit und Firewalls */
  md: boolean;
  /** Restzeit, in der eine ausgelöste Firewall den Hack blockiert */
  sperre: number;
};

export const ZEIT: Record<Typ, number> = { normal: 2.2, fest: 5, daten: 1.6, start: 0, kern: 4, firewall: 2.2 };
export const SPERRE = 3.5;

export function erzeuge(r: Zufall, spalten = 5, zeilen = 4, md = false): Netz {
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
    else { const p = r(); typ = p < 0.2 ? "fest" : p < 0.36 ? "daten" : md && p < 0.52 ? "firewall" : "normal"; }
    knoten.push({ id: id(x, y), x, y, typ, zeit: ZEIT[typ], mein: typ === "start" });
  }
  return { spalten, zeilen, knoten, kanten, aktiv: null, fortschritt: 0, alarm: 0, zeit: 0, ende: null, md, sperre: 0 };
}

/** Mit Dunkelheit sieht man nur eigene Knoten, ihre Nachbarn und den Kern. */
export const sichtbar = (n: Netz, id: number): boolean =>
  !n.md || n.knoten[id].mein || n.knoten[id].typ === "kern" || nachbarn(n, id).some(m => n.knoten[m].mein);

export const nachbarn = (n: Netz, id: number): number[] =>
  n.kanten.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));

export const kannHacken = (n: Netz, id: number): boolean =>
  !n.ende && !n.knoten[id].mein && nachbarn(n, id).some(m => n.knoten[m].mein);

/** Beginnt (oder wechselt) die Übernahme eines Nachbarknotens; der Fortschritt beginnt neu. */
export function starte(n: Netz, id: number): Netz {
  if (!kannHacken(n, id) || n.aktiv === id) return n;
  const k = n.knoten[id];
  if (k.typ === "firewall" && !k.ausgeloest) {
    // Unsichtbare Falle: sie hält den Hack kurz an und schlägt Alarm
    return { ...n, aktiv: id, fortschritt: 0, sperre: SPERRE, alarm: Math.min(100, n.alarm + 8), knoten: n.knoten.map(x => (x.id === id ? { ...x, ausgeloest: true } : x)) };
  }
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
  const sperre = Math.max(0, n.sperre - dt);
  if (aktiv !== null && sperre <= 0) {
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
  return { ...n, knoten, aktiv, fortschritt, alarm, zeit, ende, sperre };
}

export const punkteKnoten = (n: Netz): number => (n.ende === "sieg" ? Math.round(300 + (100 - n.alarm) * 7) : 0);
