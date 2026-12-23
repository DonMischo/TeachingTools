/** Zelladressen der »Lebenden Tabelle«: »B3«, Bezüge mit $ und Rechtecke. */

/** »B3«: Großbuchstabe A–Z plus Zeile 1–99, ohne $. */
export type Adresse = string;
/** 0-basiert. */
export type Bezug = { spalte: number; zeile: number; spalteFest: boolean; zeileFest: boolean };
export const MAX_SPALTEN = 26;
export const MAX_ZEILEN = 99;

const A = "A".charCodeAt(0);

export function adresse(spalte: number, zeile: number): Adresse {
  return String.fromCharCode(A + spalte) + (zeile + 1);
}

export function leseBezug(text: string): Bezug | null {
  const m = /^(\$?)([A-Z])(\$?)([1-9]\d?)$/i.exec(text);
  if (!m) return null;
  return { spalte: m[2].toUpperCase().charCodeAt(0) - A, zeile: Number(m[4]) - 1, spalteFest: !!m[1], zeileFest: !!m[3] };
}

export function schreibeBezug(b: Bezug): string {
  return (b.spalteFest ? "$" : "") + String.fromCharCode(A + b.spalte) + (b.zeileFest ? "$" : "") + (b.zeile + 1);
}

export function rechteck(von: Adresse, bis: Adresse): Adresse[] {
  const a = leseBezug(von)!;
  const b = leseBezug(bis)!;
  const zellen: Adresse[] = [];
  for (let z = Math.min(a.zeile, b.zeile); z <= Math.max(a.zeile, b.zeile); z++) {
    for (let s = Math.min(a.spalte, b.spalte); s <= Math.max(a.spalte, b.spalte); s++) zellen.push(adresse(s, z));
  }
  return zellen;
}
