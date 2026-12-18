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

/** Wer hat die Seite zuerst verlinkt? Über diesen Link läuft der Crawler im Bild hin (Startseiten fehlen). */
export function entdecker(schritte: Schritt[]): Map<string, string> {
  const von = new Map<string, string>();
  for (const s of schritte) for (const n of s.neu) von.set(n, s.id);
  return von;
}

const ART_WORT: Partial<Record<Seite["art"], string>> = { bild: "Bild", video: "Video", pdf: "PDF", forum: "Forum", shop: "Shop" };

/** Was der Crawler auf einer Seite »notiert«, in Stichwörtern: Art, Anzeige, Links, neue Seiten. */
export function fund(schritt: Schritt, seite: Seite, start: boolean): string[] {
  const w: string[] = [];
  if (start) w.push("Startseite");
  const art = ART_WORT[seite.art];
  if (art) w.push(art);
  if (seite.anzeige) w.push("Anzeige €");
  w.push(seite.links.length === 1 ? "1 Link" : `${seite.links.length} Links`);
  w.push(schritt.neu.length === 0 ? "nichts Neues" : schritt.neu.length === 1 ? "1 neue Seite" : `${schritt.neu.length} neue Seiten`);
  return w;
}
