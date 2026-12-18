/**
 * Suchaufgaben: Geprüft wird, was die Anfrage findet, nicht, wie sie geschrieben ist. Jede Aufgabe nennt
 * eine Zielmenge. Zum Test gehören eine Lösung, gleichwertige Lösungen und die »naive« Anfrage, die
 * scheitern muss (sonst bräuchte man den Operator oder Filter nicht).
 */
import { indexVon } from "./maschinen";
import { suche, type Ergebnis } from "./ranking";
import type { Art, Filter, Lizenz } from "./typen";
import { SEITE } from "./netz";

export type Ziel = {
  enthaelt?: string[];
  ohne?: string[];
  mindestens?: number;
  hoechstens?: number;
  /** Diese Seite muss unter den ersten `bis` normalen Treffern stehen. */
  platz?: { id: string; bis: number };
  /** Eigenschaften, die jede gefundene Seite haben muss. */
  alle?: { art?: Art; lizenz?: Lizenz; ab?: string; domain?: string; titelWort?: string };
};

export type Versuch = { q: string; filter?: Filter };

export type Aufgabe = {
  id: string;
  /** Welches Merkmal geübt wird. */
  lernt: "stichwort" | "phrase" | "minus" | "site" | "datum" | "lizenz" | "art" | "oder" | "intitle" | "kombi";
  titel: string;
  auftrag: string;
  ziel: Ziel;
  tipp: string;
  loesung: Versuch;
  auchRichtig: Versuch[];
  /** Der erste Versuch, den viele machen. Er muss scheitern. */
  naiv: Versuch;
};

export const AUFGABEN: Aufgabe[] = [
  {
    id: "stichwort", lernt: "stichwort", titel: "Stichwörter statt Satz",
    auftrag: "Du willst wissen, wie lange Igel Winterschlaf halten. Finde die Seite »Winterschlaf beim Igel« unter den ersten drei Treffern.",
    ziel: { platz: { id: "ig-winter", bis: 3 } },
    tipp: "Eine Suchmaschine versteht keine Fragen. Schreib nur die wichtigsten Wörter: Worum geht es?",
    loesung: { q: "igel winterschlaf" },
    auchRichtig: [{ q: "winterschlaf igel" }, { q: "Igel Winterschlaf November" }],
    naiv: { q: "Wie lange halten Igel Winterschlaf?" },
  },
  {
    id: "phrase", lernt: "phrase", titel: "Genau diese Wörter",
    auftrag: "Du suchst die Seite, auf der genau die Wörter »keine Nagetiere« hintereinander stehen. Es soll nur diese eine Seite kommen.",
    ziel: { enthaelt: ["ig-lexikon"], hoechstens: 1 },
    tipp: "Setze die Wörter in Anführungszeichen. Dann zählt nur diese Reihenfolge.",
    loesung: { q: '"keine Nagetiere"' },
    auchRichtig: [{ q: '"keine Nagetiere" igel' }],
    naiv: { q: "keine Nagetiere" },
  },
  {
    id: "minus", lernt: "minus", titel: "Das Wort ausschließen",
    auftrag: "Du suchst das Tier Maus. Seiten über den Computer sollen nicht auftauchen. Mindestens zwei Treffer sollen übrig bleiben.",
    ziel: { enthaelt: ["ma-tier", "ma-kinder"], ohne: ["ma-computer"], mindestens: 2 },
    tipp: "Ein Minuszeichen direkt vor einem Wort wirft alle Seiten mit diesem Wort raus. Kein Leerzeichen dazwischen.",
    loesung: { q: "maus -computer" },
    auchRichtig: [{ q: "mäuse -computer" }, { q: "-computer maus" }],
    naiv: { q: "maus" },
  },
  {
    id: "site", lernt: "site", titel: "Nur eine Webseite",
    auftrag: "Du willst Antworten zu Honig nur aus dem Lexikon (wissensbuch.example), nicht von Shops oder anderen Seiten.",
    ziel: { mindestens: 1, alle: { domain: "wissensbuch.example" } },
    tipp: "Mit site: und dem Namen der Webseite suchst du nur dort, zum Beispiel site:name.example",
    loesung: { q: "honig site:wissensbuch.example" },
    auchRichtig: [{ q: "site:wissensbuch.example honig" }, { q: "honig site:wissensbuch" }],
    naiv: { q: "honig" },
  },
  {
    id: "datum", lernt: "datum", titel: "Nur Neues",
    auftrag: "Du brauchst einen aktuellen Test von Fahrradhelmen: Alles soll aus dem Jahr 2025 oder neuer sein.",
    ziel: { enthaelt: ["fa-test"], ohne: ["fa-test-alt"], alle: { ab: "2025-01-01" } },
    tipp: "Im Filter »Seit« stellst du ein, wie alt eine Seite höchstens sein darf.",
    loesung: { q: "helm", filter: { ab: "2025-01-01" } },
    auchRichtig: [{ q: "helme kinder", filter: { ab: "2025-01-01" } }],
    naiv: { q: "helm" },
  },
  {
    id: "lizenz", lernt: "lizenz", titel: "Ein Bild, das du benutzen darfst",
    auftrag: "Du machst ein Plakat über Igel und brauchst ein Foto, das du frei verwenden darfst.",
    ziel: { enthaelt: ["ig-foto"], ohne: ["ig-foto-alt"], alle: { art: "bild", lizenz: "frei" } },
    tipp: "Stelle zwei Filter ein: die Art »Bild« und die Lizenz »frei nutzbar«.",
    loesung: { q: "igel", filter: { art: "bild", lizenz: "frei" } },
    auchRichtig: [{ q: "igel foto", filter: { art: "bild", lizenz: "frei" } }],
    naiv: { q: "igel foto", filter: { art: "bild" } },
  },
  {
    id: "video", lernt: "art", titel: "Ein neues Video",
    auftrag: "Du suchst ein Video über den Mond, das nach 2022 veröffentlicht wurde.",
    ziel: { enthaelt: ["mo-video"], ohne: ["mo-video-alt"], alle: { art: "video", ab: "2023-01-01" } },
    tipp: "Kombiniere die Filter: Art »Video« und Datum.",
    loesung: { q: "mond", filter: { art: "video", ab: "2023-01-01" } },
    auchRichtig: [{ q: "mond video", filter: { art: "video", ab: "2023-01-01" } }],
    naiv: { q: "mond", filter: { art: "video" } },
  },
  {
    id: "oder", lernt: "oder", titel: "Entweder – oder",
    auftrag: "Für dein Referat suchst du Seiten über Hummeln oder über Wespen. Eine einzige Suche soll beides finden.",
    ziel: { enthaelt: ["bi-hummel", "bi-wespe"] },
    tipp: "Schreibe ODER (groß!) zwischen die beiden Wörter. Ohne ODER müssen beide Wörter auf derselben Seite stehen.",
    loesung: { q: "hummel ODER wespe" },
    auchRichtig: [{ q: "wespe ODER hummel" }, { q: "Hummeln OR Wespen" }],
    naiv: { q: "hummel wespe" },
  },
  {
    id: "intitle", lernt: "intitle", titel: "Das Wort im Titel",
    auftrag: "Du willst nur Seiten, die wirklich von Igeln handeln: Das Wort »Igel« soll im Titel stehen. Die Seite »Tiere im Garten«, die Igel nur nebenbei nennt, soll fehlen.",
    ziel: { mindestens: 5, ohne: ["ta-garten"], alle: { titelWort: "igel" } },
    tipp: "Mit intitle: verlangst du ein Wort im Titel, zum Beispiel intitle:wort",
    loesung: { q: "intitle:igel" },
    auchRichtig: [{ q: "intitle:Igel" }, { q: "intitle:igeln" }],
    naiv: { q: "igel" },
  },
  {
    id: "kombi", lernt: "kombi", titel: "Alles zusammen",
    auftrag: "Die Stadt Eulenbach hat eine Karte der Radwege als PDF. Finde genau diese eine Datei auf der Webseite der Stadt (eulenbach-stadt.example).",
    ziel: { enthaelt: ["fa-pdf"], hoechstens: 1 },
    tipp: "Nimm site: für die Webseite und den Filter »Art« für das Dateiformat PDF.",
    loesung: { q: "radweg site:eulenbach-stadt.example", filter: { art: "pdf" } },
    auchRichtig: [{ q: "radwege karte site:eulenbach-stadt.example", filter: { art: "pdf" } }],
    naiv: { q: "radweg site:eulenbach-stadt.example" },
  },
];

export const finde = (v: Versuch): Ergebnis => suche(indexVon("allgemein"), v.q, { filter: v.filter });

export type Pruefung = { ok: boolean; hinweis: string };

/** Hat die Anfrage das Ziel erreicht? Der Hinweis sagt, woran es hakt, ohne die Lösung zu verraten. */
export function pruefe(a: Aufgabe, e: Ergebnis): Pruefung {
  const alle = [...e.anzeigen, ...e.treffer];
  const ids = alle.map(t => t.seite.id);
  const z = a.ziel;
  if (!alle.length) return { ok: false, hinweis: "Keine Treffer. Sind es zu viele oder zu seltene Wörter? Nimm weniger und wichtigere." };
  const fehlt = z.enthaelt?.filter(i => !ids.includes(i));
  if (fehlt?.length) return { ok: false, hinweis: `Die gesuchte Seite fehlt noch: »${SEITE.get(fehlt[0])?.titel}«.` };
  if (z.platz) {
    const platz = e.treffer.findIndex(t => t.seite.id === z.platz!.id);
    if (platz < 0) return { ok: false, hinweis: `Die gesuchte Seite fehlt noch: »${SEITE.get(z.platz.id)?.titel}«.` };
    if (platz >= z.platz.bis) return { ok: false, hinweis: `Die Seite steht auf Platz ${platz + 1}. Mit genaueren Wörtern rutscht sie nach oben.` };
  }
  const zuviel = z.ohne?.filter(i => ids.includes(i));
  if (zuviel?.length) return { ok: false, hinweis: `Es kommt noch eine Seite vor, die nicht passt: »${SEITE.get(zuviel[0])?.titel}«.` };
  if (z.mindestens && alle.length < z.mindestens) return { ok: false, hinweis: `Das sind zu wenige Treffer (${alle.length}). Es sollen mindestens ${z.mindestens} bleiben.` };
  if (z.hoechstens && alle.length > z.hoechstens) return { ok: false, hinweis: `Das sind ${alle.length} Treffer, es soll ${z.hoechstens === 1 ? "genau einer" : `höchstens ${z.hoechstens}`} bleiben. Grenze die Suche weiter ein.` };
  const al = z.alle;
  if (al) {
    const schlecht = alle.find(t => (al.art && t.seite.art !== al.art) || (al.lizenz && t.seite.lizenz !== al.lizenz)
      || (al.ab && t.seite.datum < al.ab) || (al.domain && t.seite.domain !== al.domain)
      || (al.titelWort && !t.seite.titel.toLowerCase().split(/[^\p{L}]+/u).includes(al.titelWort)));
    if (schlecht) return { ok: false, hinweis: `Unter den Treffern ist noch einer, der nicht passt: »${schlecht.seite.titel}«.` };
  }
  return { ok: true, hinweis: "Geschafft!" };
}
