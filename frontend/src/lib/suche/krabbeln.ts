/** Crawler: von Startseiten aus allen Links folgen (Breitensuche). Was kein Link erreicht, bleibt unbekannt. */
import type { Seite } from "./typen";

export type Schritt = {
  /** die Seite, die jetzt besucht wird */
  id: string;
  /** Links dieser Seite, die vorher noch niemand kannte */
  neu: string[];
};

export function krabbeln(seiten: Seite[], start: string[]): Schritt[] {
  const nach = new Map(seiten.map(s => [s.id, s]));
  const bekannt = new Set<string>();
  const warte: string[] = [];
  for (const id of start) if (nach.has(id) && !bekannt.has(id)) { bekannt.add(id); warte.push(id); }
  const schritte: Schritt[] = [];
  while (warte.length) {
    const id = warte.shift()!;
    const neu: string[] = [];
    for (const l of nach.get(id)!.links) {
      if (nach.has(l) && !bekannt.has(l)) { bekannt.add(l); neu.push(l); warte.push(l); }
    }
    schritte.push({ id, neu });
  }
  return schritte;
}

export const erreichbar = (seiten: Seite[], start: string[]) => krabbeln(seiten, start).map(s => s.id);
