/**
 * Der Satz um eine Lücke — als Kopfzeile, wenn neben der Lücke eine Simulation
 * geöffnet wird. So sieht man im Vollbild noch, wonach man sucht: Die eigene
 * Lücke steht als »___«, andere Lücken im selben Satz als »…«.
 */
const PLATZHALTER = /\{\{([^{}]+)\}\}/g;

/** Satzende: . ! ? vor Leerraum oder am Textende (nicht »3.5«), oder ein Zeilenumbruch. */
const SATZENDE = /[.!?](?=\s|$)|\n/g;

export function satzUmLuecke(text: string, gapId: string): string {
  const marke = `{{${gapId}}}`;
  const pos = text.indexOf(marke);
  if (pos < 0) return "";

  let anfang = 0;
  let ende = text.length;
  for (const m of text.matchAll(SATZENDE)) {
    const i = m.index ?? 0;
    if (i < pos) anfang = i + 1;
    else if (i >= pos + marke.length) { ende = m[0] === "\n" ? i : i + 1; break; }
  }

  return text
    .slice(anfang, ende)
    .replace(PLATZHALTER, (_, id: string) => (id.trim() === gapId ? "___" : "…"))
    .replace(/\s+/g, " ")
    .trim();
}
