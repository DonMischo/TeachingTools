/** Datenstrom (Vorbild Mass Effect 1): Zugweise über Spuren voller Datenpakete zum anderen Ufer.
 *  Jeder Zug des Spielers lässt die Spuren einen Takt weiterlaufen. */
import { ganz, type Zufall } from "./zufall";

export const SPALTEN = 9;
/** Nach 2·SPALTEN Takten sieht jede Spur wieder gleich aus. */
export const PERIODE = SPALTEN * 2;
export type Spur = { richtung: 1 | -1; tempo: 1 | 2; muster: boolean[] };
export type Feld = { spuren: Spur[] };
export type Zustand = { x: number; reihe: number; takt: number; leben: number; zuege: number };

/** Ist in der Spur an Spalte x zum Takt t ein Paket? Tempo 2 = die Spur rückt nur jeden zweiten Takt vor. */
export function belegt(s: Spur, x: number, takt: number): boolean {
  const schritte = Math.floor(takt / s.tempo) * s.richtung;
  return s.muster[(((x - schritte) % SPALTEN) + SPALTEN) % SPALTEN];
}

export type Zug = "hoch" | "links" | "rechts" | "warten";

/** Ein Zug: Reihe 0 = Start, Reihe spuren+1 = Ziel. Danach läuft der Takt; steht dann ein Paket auf dem Spieler, ist er getroffen. */
export function ziehe(f: Feld, z: Zustand, zug: Zug): Zustand {
  let { x, reihe } = z;
  if (zug === "hoch") reihe += 1;
  if (zug === "links") x = Math.max(0, x - 1);
  if (zug === "rechts") x = Math.min(SPALTEN - 1, x + 1);
  const takt = z.takt + 1;
  const imZiel = reihe > f.spuren.length;
  const getroffen = !imZiel && reihe >= 1 && belegt(f.spuren[reihe - 1], x, takt);
  if (getroffen) return { x: Math.floor(SPALTEN / 2), reihe: 0, takt, leben: z.leben - 1, zuege: z.zuege + 1 };
  return { x, reihe, takt, leben: z.leben, zuege: z.zuege + 1 };
}

export const gewonnen = (f: Feld, z: Zustand) => z.reihe > f.spuren.length;

/** Kürzeste Zugfolge (Breitensuche über Platz und Takt, ohne Treffer) – null, wenn es keine gibt. */
export function loesung(f: Feld, maxZuege = 80): Zug[] | null {
  type K = { x: number; reihe: number; takt: number; weg: Zug[] };
  const start: K = { x: Math.floor(SPALTEN / 2), reihe: 0, takt: 0, weg: [] };
  const gesehen = new Set<string>([`${start.x}|0|0`]);
  let rand = [start];
  while (rand.length) {
    const neu: K[] = [];
    for (const k of rand) {
      if (k.weg.length >= maxZuege) continue;
      for (const zug of ["hoch", "links", "rechts", "warten"] as Zug[]) {
        const n = ziehe(f, { x: k.x, reihe: k.reihe, takt: k.takt, leben: 99, zuege: 0 }, zug);
        if (n.leben < 99) continue;
        const weg = [...k.weg, zug];
        if (n.reihe > f.spuren.length) return weg;
        const schluessel = `${n.x}|${n.reihe}|${n.takt % PERIODE}`;
        if (gesehen.has(schluessel)) continue;
        gesehen.add(schluessel);
        neu.push({ x: n.x, reihe: n.reihe, takt: n.takt, weg });
      }
    }
    rand = neu;
  }
  return null;
}

/** Erzeugt ein lösbares Feld (bis zu 100 Versuche). Mehr Spuren und dichtere Pakete bei höherer Stufe. */
export function erzeuge(r: Zufall, stufe: number): Feld {
  for (let i = 0; i < 100; i++) {
    const anzahl = 3 + stufe;
    const spuren: Spur[] = Array.from({ length: anzahl }, (_, k) => {
      const dichte = 0.28 + stufe * 0.05;
      let muster = Array.from({ length: SPALTEN }, () => r() < dichte);
      if (!muster.some(m => !m)) muster[ganz(r, SPALTEN)] = false;
      if (!muster.some(m => m)) muster[ganz(r, SPALTEN)] = true;
      return { richtung: (k % 2 ? -1 : 1) as 1 | -1, tempo: (r() < 0.35 ? 2 : 1) as 1 | 2, muster };
    });
    const f = { spuren };
    if (loesung(f, 60)) return f;
  }
  // Notfall: lauter freie Spuren
  return { spuren: Array.from({ length: 3 + stufe }, () => ({ richtung: 1, tempo: 1, muster: Array(SPALTEN).fill(false) })) };
}

export const punkteFuer = (stufe: number, zuege: number, leben: number) => Math.max(40, 150 + stufe * 50 - zuege * 4 + leben * 30);
