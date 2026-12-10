/** Code-Abgleich (Vorbild Mass Effect 2): Aus einem Feld ähnlicher Datenblöcke den passenden zum Ziel finden. */
import { ganz, mische, type Zufall } from "./zufall";

const ZEICHEN = "0123456789ABCDEF";
export const RUNDEN = 3;
export const ZEIT = [28, 24, 20];
export const SPALTEN = [4, 5, 6];
export const ZEILEN = [3, 4, 4];

export type Runde = { ziel: string; felder: string[]; index: number };

const code = (r: Zufall, laenge: number) => Array.from({ length: laenge }, () => ZEICHEN[ganz(r, 16)]).join("");

/** Alle Fremdblöcke weichen in mindestens einer Stelle vom Ziel ab, die meisten nur in einer (Stufe 3: alle). */
export function erzeuge(r: Zufall, stufe: number): Runde {
  const laenge = 4 + stufe;
  const ziel = code(r, laenge);
  const n = SPALTEN[stufe] * ZEILEN[stufe];
  const andere = new Set<string>();
  while (andere.size < n - 1) {
    const stellen = stufe === 2 || r() < 0.6 ? 1 : 2;
    const a = ziel.split("");
    for (let k = 0; k < stellen; k++) {
      const i = ganz(r, laenge);
      let c = ZEICHEN[ganz(r, 16)];
      if (c === a[i]) c = ZEICHEN[(ZEICHEN.indexOf(c) + 1) % 16];
      a[i] = c;
    }
    const s = a.join("");
    if (s !== ziel) andere.add(s);
  }
  const felder = mische(r, [ziel, ...andere]);
  return { ziel, felder, index: felder.indexOf(ziel) };
}

export const punkteFuer = (stufe: number, restSek: number) => 120 + stufe * 40 + Math.round(restSek * 6);
