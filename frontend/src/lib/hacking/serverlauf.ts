/** Server-Lauf (Vorbild Deus Ex: Breach): Arcade-Lauf durch einen Server. Pakete rasen von oben heran – sammle Daten, weiche Firewalls aus. */
import { ganz, type Zufall } from "./zufall";

export const SPUREN = 5;
export const REIHEN = 9;
export const TAKTE = 70;
export const LEBEN = 3;
export type Ding = "daten" | "firewall" | "bonus" | null;
export type Zustand = { spur: number; reihen: Ding[][]; takt: number; punkte: number; leben: number; daten: number; ende: boolean; fehler: number };

export function neu(): Zustand {
  return { spur: Math.floor(SPUREN / 2), reihen: Array.from({ length: REIHEN }, () => Array(SPUREN).fill(null)), takt: 0, punkte: 0, leben: LEBEN, daten: 0, ende: false, fehler: 0 };
}

/** Neue Reihe oben: höchstens SPUREN−2 Firewalls (immer ein Ausweg), dazu Daten und selten ein Bonus. */
export function neueReihe(r: Zufall, takt: number): Ding[] {
  const reihe: Ding[] = Array(SPUREN).fill(null);
  if (takt % 2 === 1) return reihe; // jede zweite Reihe bleibt leer, damit man ausweichen kann
  const maxFw = Math.min(SPUREN - 2, 1 + Math.floor(takt / 18));
  const nFw = ganz(r, maxFw + 1);
  for (let i = 0; i < nFw; i++) reihe[ganz(r, SPUREN)] = "firewall";
  for (let i = 0; i < 2; i++) { const s = ganz(r, SPUREN); if (!reihe[s] && r() < 0.6) reihe[s] = r() < 0.12 ? "bonus" : "daten"; }
  return reihe;
}

/** Ein Takt: erst Bewegung (−1/0/+1), dann rücken alle Reihen nach unten; die unterste liegt auf der Spielerreihe. */
export function takt(z: Zustand, r: Zufall, bewegung: -1 | 0 | 1): Zustand {
  if (z.ende) return z;
  const spur = Math.max(0, Math.min(SPUREN - 1, z.spur + bewegung));
  const reihen = [neueReihe(r, z.takt), ...z.reihen.slice(0, REIHEN - 1)];
  const unten = z.reihen[REIHEN - 1];
  let { punkte, leben, daten, fehler } = z;
  const ding = unten[spur];
  // Ding aus der letzten Reihe wird verarbeitet, bevor es verschwindet
  if (ding === "daten") { punkte += 10; daten += 1; }
  if (ding === "bonus") { punkte += 40; daten += 1; }
  if (ding === "firewall") { leben -= 1; fehler += 1; }
  const t = z.takt + 1;
  return { spur, reihen, takt: t, punkte, leben, daten, fehler, ende: leben <= 0 || t >= TAKTE };
}

export const geschafft = (z: Zustand) => z.ende && z.leben > 0;
export const gesamtPunkte = (z: Zustand) => z.punkte + z.leben * 50;
