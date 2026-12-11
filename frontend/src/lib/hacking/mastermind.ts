/**
 * Zahlenschloss (Vorbild: der Passwort-Knacker aus Uplink, eigene Regeln).
 * Ein geheimer Code aus vier Symbolen; nach jedem Versuch sagt das Schloss, wie
 * viele am richtigen Platz sitzen (Treffer) und wie viele nur vorkommen (Beinahe).
 */
import { ganz, type Zufall } from "./zufall";

export const SYMBOLE = ["◆", "▲", "●", "■", "✚", "★"] as const;
export const LAENGE = 4;
export const VERSUCHE = 8;

export const geheim = (r: Zufall): number[] => Array.from({ length: LAENGE }, () => ganz(r, SYMBOLE.length));

export function bewerte(code: number[], versuch: number[]): { treffer: number; beinahe: number } {
  let treffer = 0;
  const restCode: number[] = [], restVersuch: number[] = [];
  code.forEach((c, i) => { if (versuch[i] === c) treffer++; else { restCode.push(c); restVersuch.push(versuch[i]); } });
  let beinahe = 0;
  for (const v of restVersuch) {
    const i = restCode.indexOf(v);
    if (i >= 0) { beinahe++; restCode.splice(i, 1); }
  }
  return { treffer, beinahe };
}

export const punkteSchloss = (versuche: number, geknackt: boolean): number =>
  geknackt ? 100 + (VERSUCHE - versuche + 1) * 75 : 0;
