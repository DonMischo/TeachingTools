/** Querverweise im Text: `[[id]]` zeigt den Namen des Eintrags, `[[id|Text]]` eigenen Text. */
export type Stueck = string | { id: string; text?: string };
const LINK = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;

export function zerlege(text: string): Stueck[] {
  const aus: Stueck[] = [];
  let ab = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > ab) aus.push(text.slice(ab, m.index));
    aus.push({ id: m[1], ...(m[2] ? { text: m[2] } : {}) });
    ab = m.index + m[0].length;
  }
  if (ab < text.length) aus.push(text.slice(ab));
  return aus;
}
export const linkZiele = (text: string) => zerlege(text).flatMap(s => (typeof s === "string" ? [] : [s.id]));

/** Für die Suche: klein, ohne Akzente, damit »sho« auch »Shō« findet. */
export const falte = (s: string) => s.toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[^\p{L}\p{N} ]/gu, "").trim();

/** Jahreszahl für Menschen: −750 → »750 v. Chr.« */
export const jahrText = (j: number) => (j < 0 ? `${(-j).toLocaleString("de-DE")} v. Chr.` : String(j));
