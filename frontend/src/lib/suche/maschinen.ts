/**
 * Drei Suchmaschinen über demselben Netz (Blatt »Suchmaschinen vergleichen«): Sie unterscheiden sich in
 * dem, was sie kennen, in der Rangfolge, in Anzeigen und im Umgang mit Daten. Alles erfunden.
 */
import { baueIndex, type Index } from "./index";
import { krabbeln } from "./krabbeln";
import { SEITEN, STARTSEITEN } from "./netz";
import { STANDARD_GEWICHTE, suche, type Ergebnis } from "./ranking";
import type { Gewichte, Seite } from "./typen";

export type Maschine = {
  id: "allgemein" | "kinder" | "lexikon";
  name: string;
  icon: string;
  art: string;
  kennt: (s: Seite) => boolean;
  anzeigen: boolean;
  gewichte: Gewichte;
  datenschutz: { verlauf: string; ip: string; profil: string; konto: string };
  besonderheit: string;
};

export const MASCHINEN: Maschine[] = [
  {
    id: "allgemein", name: "Suchfuchs", icon: "🦊", art: "Allgemeine Suchmaschine",
    kennt: () => true, anzeigen: true, gewichte: STANDARD_GEWICHTE,
    datenschutz: {
      verlauf: "Alle deine Suchanfragen werden 18 Monate gespeichert.",
      ip: "Deine IP-Adresse (die »Hausnummer« deines Geräts im Netz) wird gespeichert.",
      profil: "Aus deinen Suchen entsteht ein Werbeprofil: Es zeigt dir passende Anzeigen.",
      konto: "Ohne Konto geht es, mit Konto werden die Daten deinem Namen zugeordnet.",
    },
    besonderheit: "Kennt fast das ganze Netz, auch Shops, Foren und fragwürdige Seiten. Bezahlte Anzeigen stehen oben.",
  },
  {
    id: "kinder", name: "Spürnase", icon: "🐽", art: "Kindersuchmaschine",
    kennt: s => !!s.kinder, anzeigen: false, gewichte: { titel: 8, text: 5, links: 4, frisch: 2 },
    datenschutz: {
      verlauf: "Dein Suchverlauf wird nicht gespeichert.",
      ip: "Deine IP-Adresse wird nicht gespeichert.",
      profil: "Es gibt kein Werbeprofil und keine Anzeigen.",
      konto: "Du brauchst kein Konto.",
    },
    besonderheit: "Kennt nur Seiten, die Erwachsene für Kinder geprüft haben. Du findest weniger, dafür verständlich und ohne Werbung.",
  },
  {
    id: "lexikon", name: "Wissensbuch-Suche", icon: "📖", art: "Lexikon-Suche",
    kennt: s => s.domain === "wissensbuch.example", anzeigen: false, gewichte: { titel: 8, text: 6, links: 3, frisch: 1 },
    datenschutz: {
      verlauf: "Dein Suchverlauf wird nach der Sitzung gelöscht.",
      ip: "Deine IP-Adresse wird nur gekürzt gespeichert.",
      profil: "Es gibt kein Werbeprofil und keine Anzeigen.",
      konto: "Du brauchst kein Konto.",
    },
    besonderheit: "Durchsucht nur das Lexikon »Wissensbuch«. Jeder Artikel nennt Autor und Datum und ist von einer Redaktion geprüft.",
  },
];

/** Die Seiten, die der Crawler überhaupt findet (Waisen gehören nicht dazu). */
export const GEFUNDEN: Seite[] = (() => {
  const ids = new Set(krabbeln(SEITEN, STARTSEITEN).map(x => x.id));
  return SEITEN.filter(x => ids.has(x.id));
})();

const speicher = new Map<string, Index>();
export function indexVon(m: Maschine["id"]): Index {
  let ix = speicher.get(m);
  if (!ix) {
    const maschine = MASCHINEN.find(x => x.id === m)!;
    ix = baueIndex(GEFUNDEN.filter(maschine.kennt));
    speicher.set(m, ix);
  }
  return ix;
}

export function fragen(m: Maschine, roh: string, filter = {}): Ergebnis {
  return suche(indexVon(m.id), roh, { gewichte: m.gewichte, anzeigen: m.anzeigen, filter });
}

export type Frage = { id: string; frage: string; stimmt: (m: Maschine) => boolean; erklaerung: string };
/** Fragen zum Vergleich; genau eine Maschine trifft jeweils zu (ein Test prüft das). */
export const VERGLEICHSFRAGEN: Frage[] = [
  { id: "anzeigen", frage: "Welche Suchmaschine zeigt dir bezahlte Anzeigen?", stimmt: m => m.anzeigen,
    erklaerung: "Anzeigen sind bezahlt: Wer mehr bietet, steht oben. Die anderen beiden zeigen keine." },
  { id: "profil", frage: "Welche Suchmaschine merkt sich deine Suchen und baut ein Werbeprofil?", stimmt: m => m.id === "allgemein",
    erklaerung: "Das Werbeprofil ist das Geschäft der allgemeinen Suchmaschine: Deine Suchen verraten, was dich interessiert." },
  { id: "geprueft", frage: "Welche Suchmaschine kennt nur Seiten, die Erwachsene für Kinder geprüft haben?", stimmt: m => m.id === "kinder",
    erklaerung: "Darum findest du in der Kindersuche weniger Treffer, aber keine Shops und keine Gerüchteseiten." },
  { id: "quelle", frage: "Welche Suchmaschine durchsucht nur eine einzige Quelle, ein Lexikon?", stimmt: m => m.id === "lexikon",
    erklaerung: "Ein Lexikon hat eine Redaktion. Dafür fehlen Bilder, Videos, Foren und Neuigkeiten." },
];
