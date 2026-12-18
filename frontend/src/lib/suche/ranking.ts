/**
 * Suchen und Ordnen. Treffer brauchen alle Wörter (UND); danach ordnet ein Punktwert aus vier Signalen,
 * die die Lernenden gewichten. Anzeigen stehen getrennt und markiert oben und folgen keinem Gewicht.
 */
import { parseAnfrage, leer, type Anfrage, type Muss } from "./anfrage";
import type { Eintrag, Index } from "./index";
import type { Filter, Gewichte, Seite, Signale } from "./typen";

export { pageRank } from "./index";

export const HEUTE = "2026-12-01";
export const STANDARD_GEWICHTE: Gewichte = { titel: 6, text: 5, links: 6, frisch: 3 };

export type Treffer = { seite: Seite; score: number; signale: Signale };
export type Ergebnis = { anfrage: Anfrage; anzeigen: Treffer[]; treffer: Treffer[]; hinweise: string[] };
export type Optionen = { filter?: Filter; gewichte?: Gewichte; anzeigen?: boolean; maxAnzeigen?: number };

/** Kommt die Wortfolge (oder das Wort) in der Liste von Stämmen vor? Wie oft? */
function vorkommen(m: Muss, tokens: string[]): number {
  const k = m.stamme.length;
  let n = 0;
  for (let i = 0; i + k <= tokens.length; i++) if (m.stamme.every((w, j) => tokens[i + j] === w)) n++;
  return n;
}

export const filterPasst = (s: Seite, f: Filter = {}) =>
  (!f.ab || s.datum >= f.ab) && (!f.art || s.art === f.art) && (!f.lizenz || s.lizenz === f.lizenz);

const alter = (datum: string) => (Date.parse(HEUTE) - Date.parse(datum)) / (365.25 * 86400000);

function passt(e: Eintrag, a: Anfrage): boolean {
  const alle = [...e.titel, ...e.text];
  if (a.site && !e.seite.domain.includes(a.site)) return false;
  if (a.imTitel.some(w => !e.titel.includes(w))) return false;
  if (a.ohne.some(m => vorkommen(m, alle) > 0)) return false;
  return a.gruppen.every(g => g.some(m => vorkommen(m, alle) > 0));
}

function signale(e: Eintrag, a: Anfrage, index: Index): Signale {
  const g = a.gruppen.length;
  let titel = 0, text = 0;
  for (const gr of a.gruppen) {
    if (gr.some(m => vorkommen(m, e.titel) > 0)) titel++;
    text += Math.max(...gr.map(m => Math.min(vorkommen(m, e.text), 3))) / 3;
  }
  return {
    titel: g ? titel / g : 0,
    text: g ? text / g : 0,
    links: index.rang.get(e.seite.id) ?? 0,
    frisch: Math.max(0, Math.min(1, 1 - alter(e.seite.datum) / 15)),
  };
}

export const punkte = (s: Signale, w: Gewichte) => {
  const summe = w.titel + w.text + w.links + w.frisch;
  return summe ? (w.titel * s.titel + w.text * s.text + w.links * s.links + w.frisch * s.frisch) / summe : 0;
};

export function suche(index: Index, roh: string, opt: Optionen = {}): Ergebnis {
  const anfrage = parseAnfrage(roh);
  const leerErgebnis: Ergebnis = { anfrage, anzeigen: [], treffer: [], hinweise: anfrage.hinweise };
  if (leer(anfrage)) return leerErgebnis;
  const w = opt.gewichte ?? STANDARD_GEWICHTE;
  const alle: Treffer[] = [];
  for (const e of index.seiten.values()) {
    if (!filterPasst(e.seite, opt.filter) || !passt(e, anfrage)) continue;
    const sig = signale(e, anfrage, index);
    alle.push({ seite: e.seite, score: punkte(sig, w), signale: sig });
  }
  const reihe = (a: Treffer, b: Treffer) => b.score - a.score || a.seite.id.localeCompare(b.seite.id);
  const treffer = alle.filter(t => !t.seite.anzeige).sort(reihe);
  const anzeigen = opt.anzeigen === false ? []
    : alle.filter(t => t.seite.anzeige)
      .sort((a, b) => b.seite.anzeige!.gebot - a.seite.anzeige!.gebot || a.seite.id.localeCompare(b.seite.id))
      .slice(0, opt.maxAnzeigen ?? 2);
  return { anfrage, anzeigen, treffer, hinweise: anfrage.hinweise };
}
