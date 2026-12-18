/**
 * Der Index: zu jedem Wort(stamm) steht, auf welchen Seiten es vorkommt (und wie oft, ob im Titel).
 * Dazu die Wortfolgen jeder Seite für »genaue Phrasen« und die Verlinkungs-Wertung (PageRank).
 */
import { istFuellwort, tokens } from "./wort";
import type { Seite } from "./typen";

export type Fund = { id: string; anzahl: number; imTitel: boolean };
export type Eintrag = { seite: Seite; titel: string[]; text: string[] };
export type Index = {
  seiten: Map<string, Eintrag>;
  woerter: Map<string, Fund[]>;
  /** 0 bis 1, die am häufigsten und von wichtigen Seiten verlinkte Seite hat 1 */
  rang: Map<string, number>;
};

/** PageRank (Dämpfung 0,85): Eine Seite ist wichtig, wenn wichtige Seiten auf sie zeigen. Durch das Maximum geteilt. */
export function pageRank(seiten: Seite[]): Map<string, number> {
  const ids = new Set(seiten.map(s => s.id));
  const n = seiten.length;
  let r = new Map(seiten.map(s => [s.id, 1 / n]));
  for (let runde = 0; runde < 40; runde++) {
    const neu = new Map(seiten.map(s => [s.id, 0.15 / n]));
    let lose = 0;
    for (const s of seiten) {
      const ziele = s.links.filter(l => ids.has(l));
      const wert = r.get(s.id)!;
      if (!ziele.length) { lose += wert; continue; }
      for (const z of ziele) neu.set(z, neu.get(z)! + (0.85 * wert) / ziele.length);
    }
    for (const id of ids) neu.set(id, neu.get(id)! + (0.85 * lose) / n);
    r = neu;
  }
  const max = Math.max(...r.values(), 0) || 1;
  return new Map([...r].map(([id, v]) => [id, v / max]));
}

export function baueIndex(seiten: Seite[]): Index {
  const eintraege = new Map<string, Eintrag>();
  const woerter = new Map<string, Fund[]>();
  for (const seite of seiten) {
    const titel = tokens(seite.titel);
    const text = tokens(seite.text);
    eintraege.set(seite.id, { seite, titel, text });
    const zaehler = new Map<string, Fund>();
    const merke = (w: string, imTitel: boolean) => {
      if (istFuellwort(w)) return;
      const f = zaehler.get(w) ?? { id: seite.id, anzahl: 0, imTitel: false };
      if (imTitel) f.imTitel = true; else f.anzahl++;
      zaehler.set(w, f);
    };
    titel.forEach(w => merke(w, true));
    text.forEach(w => merke(w, false));
    for (const [w, f] of zaehler) woerter.set(w, [...(woerter.get(w) ?? []), f]);
  }
  return { seiten: eintraege, woerter, rang: pageRank(seiten) };
}

export function nachschlagen(index: Index, wort: string): Fund[] {
  const [w] = tokens(wort);
  return (w && index.woerter.get(w)) || [];
}
