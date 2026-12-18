/**
 * Wörter für die Suchwerkstatt: klein schreiben, Umlaute falten, Endungen abziehen (Wortstamm),
 * Füllwörter erkennen. Bewusst grob: Es geht darum zu sehen, dass Index und Anfrage dieselben
 * Stämme vergleichen, nicht um echte Sprachwissenschaft.
 */
const ENDUNGEN = ["en", "er", "es", "e", "n", "s"];

export const FUELLWOERTER = new Set([
  "der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "und", "oder", "ist", "sind", "war",
  "wie", "was", "wer", "wo", "wann", "warum", "im", "in", "zu", "mit", "von", "fur", "auf", "an", "am", "zum", "zur",
  "ich", "du", "es", "man", "auch", "bei", "aus", "nach", "um",
]);

const falte = (w: string) => w.toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss");

/** Wortstamm: »Igeln«, »Igels« → »igel«; »Mäuse« → »maus«. Kurze Wörter bleiben unverändert. */
export function stamm(wort: string): string {
  let w = falte(wort);
  for (;;) {
    const e = ENDUNGEN.find(x => w.endsWith(x) && w.length - x.length >= 4);
    if (!e) return w;
    w = w.slice(0, -e.length);
  }
}

/** Alle Wörter eines Textes als Stämme, in Reihenfolge und mit Füllwörtern (für Phrasen). */
export function tokens(text: string): string[] {
  return (text.match(/[\p{L}\p{N}]+/gu) ?? []).map(stamm);
}

export const istFuellwort = (wort: string) => FUELLWOERTER.has(falte(wort));
