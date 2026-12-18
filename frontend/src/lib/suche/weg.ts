/**
 * Der Weg einer Suchanfrage und der Daten, die dabei anfallen (Blatt »So arbeitet eine Suchmaschine«, ④).
 * Fünf Stationen: du, die Suchmaschine, die angeklickte Seite, ein Werbenetz und eine Firma, die wirbt.
 * Jeder Schritt schickt Pakete: Anfrage, Antwort, Daten über dich oder Geld. Was die Suchmaschine speichert,
 * steht wörtlich in `MASCHINEN[].datenschutz` (dieselben Sätze wie im Blatt »Suchmaschinen vergleichen«). Alles ist erfunden; das Werbenetz heißt wie in »Klikk« AdKit.
 */
import type { Maschine } from "./maschinen";
import { SEITE } from "./netz";
import type { Seite } from "./typen";

export type Ort = "du" | "maschine" | "seite" | "netz" | "firma";
export type PaketArt = "anfrage" | "antwort" | "daten" | "geld";
export type Paket = {
  von: Ort; nach: Ort; art: PaketArt; text: string; inhalt: string[];
  /** vom Blocker aufgehalten */
  gestoppt?: boolean;
  /** ein Gebot: Geld ist versprochen, aber noch nicht geflossen */
  versprochen?: boolean;
};
/** `speichert: false` heißt: Die Station sagt ausdrücklich, dass sie das nicht behält. */
export type Wissen = { wer: Ort; was: string; speichert: boolean };
export type WegSchritt = { id: string; titel: string; text: string; pakete: Paket[]; wissen: Wissen[] };

export type ZielId = "lexikon" | "anzeige" | "koeder";
export type Ziel = { id: ZielId; name: string; seite: Seite; anzeige: boolean; tracker: number; text: string };

/** Drei Seiten zum Anklicken: ohne Werbung, eine bezahlte Anzeige, eine Seite, die nur von Werbung lebt. */
export const ZIELE: Ziel[] = [
  { id: "lexikon", name: "Lexikon-Artikel", seite: SEITE.get("ig-lexikon")!, anzeige: false, tracker: 0,
    text: "Ein Artikel im Lexikon »Wissensbuch«. Die Seite zeigt keine Werbung." },
  { id: "anzeige", name: "Anzeige ganz oben", seite: SEITE.get("ig-shop")!, anzeige: true, tracker: 2,
    text: "Der Shop hat für den Platz ganz oben bezahlt. Er will dir ein Igelhaus verkaufen." },
  { id: "koeder", name: "Seite mit viel Werbung", seite: SEITE.get("ig-milch")!, anzeige: false, tracker: 5,
    text: "Reißerische Überschrift, wenig Inhalt, viel Werbung: Diese Seite verdient an jedem Besuch. Ob stimmt, was dort steht, ist ihr egal." },
];

/** Was die drei Suchmaschinen wirklich behalten (passend zu den Sätzen in `MASCHINEN[].datenschutz`). */
const BEHAELT: Record<Maschine["id"], { verlauf: boolean; ip: boolean; profil: boolean }> = {
  allgemein: { verlauf: true, ip: true, profil: true },
  kinder: { verlauf: false, ip: false, profil: false },
  lexikon: { verlauf: false, ip: false, profil: false },
};

export const ORT_NAME: Record<Ort, string> = { du: "Du", maschine: "Suchmaschine", seite: "Seite", netz: "Werbenetz AdKit", firma: "Firma, die wirbt" };

export function wegSchritte(m: Maschine, ziel: Ziel, blocker: boolean, wort = "igelhaus"): WegSchritt[] {
  // Eine Suchmaschine ohne Anzeigen zeigt den Shop als gewöhnlichen Treffer: niemand hat für den Platz bezahlt
  const bezahlt = ziel.anzeige && m.anzeigen;
  const b = BEHAELT[m.id];
  const s: WegSchritt[] = [];

  s.push({
    id: "anfrage", titel: "Du schickst deine Anfrage",
    text: `Du tippst »${wort}« und drückst Enter. Dein Browser schickt ein Paket an ${m.name}. Darin steht mehr als nur dein Suchwort.`,
    pakete: [{ von: "du", nach: "maschine", art: "anfrage", text: "Anfrage", inhalt: [`Suchwort: ${wort}`, "IP-Adresse", "Browser und Gerät", "Uhrzeit"] }],
    wissen: [{ wer: "maschine", was: m.datenschutz.verlauf, speichert: b.verlauf }, { wer: "maschine", was: m.datenschutz.ip, speichert: b.ip }],
  });

  s.push({
    id: "suche", titel: `${m.name} sucht`,
    text: m.anzeigen
      ? "Die Suchmaschine schlägt dein Wort im Register nach und ordnet die Treffer. Gleichzeitig läuft eine Versteigerung: Firmen haben Geld auf dein Suchwort geboten. Wer am meisten bietet, steht als Anzeige ganz oben."
      : "Die Suchmaschine schlägt dein Wort im Register nach und ordnet die Treffer. Anzeigen gibt es hier nicht: Niemand kann sich einen Platz kaufen.",
    pakete: m.anzeigen ? [{ von: "firma", nach: "maschine", art: "geld", text: "Gebot", versprochen: true, inhalt: [`Gebot auf »${wort}«`, "Wer am meisten bietet, steht oben", "Bezahlt wird erst bei einem Klick"] }] : [],
    wissen: [],
  });

  s.push({
    id: "antwort", titel: "Die Trefferliste kommt zurück",
    text: m.anzeigen ? "Du bekommst die Trefferliste. Ganz oben steht die Anzeige, sie ist als »Anzeige« markiert." : "Du bekommst die Trefferliste, ganz ohne Anzeigen.",
    pakete: [{ von: "maschine", nach: "du", art: "antwort", text: "Trefferliste", inhalt: m.anzeigen ? ["Anzeige (bezahlt)", "Treffer 1, 2, 3 …"] : ["Treffer 1, 2, 3 …"] }],
    wissen: [{ wer: "maschine", was: m.datenschutz.profil, speichert: b.profil }],
  });

  s.push({
    id: "klick", titel: `Du klickst: ${ziel.seite.titel}`,
    text: bezahlt
      ? `Du klickst auf die Anzeige. Für diesen einen Klick bezahlt die Firma ${m.name}: So verdient die Suchmaschine ihr Geld.`
      : `Du klickst auf den Treffer. Dein Browser fragt bei ${ziel.seite.domain} nach der Seite. Die Seite erfährt dabei auch, woher du kommst.`,
    pakete: [
      { von: "du", nach: "seite", art: "anfrage", text: "Seite bitte", inhalt: [`Adresse: ${ziel.seite.domain}`, "IP-Adresse", `Kommt von: ${m.name}`] },
      ...(bezahlt ? [{ von: "firma", nach: "maschine", art: "geld", text: "Klickpreis", inhalt: ["Geld für deinen Klick"] } satisfies Paket] : []),
    ],
    wissen: [{ wer: "seite", was: `weiß: Jemand kam über ${m.name}`, speichert: true }],
  });

  if (!ziel.tracker) {
    s.push({
      id: "laden", titel: "Die Seite lädt",
      text: "Du bekommst Text und Bilder. Diese Seite hat keine Werbung eingebaut: Es gehen keine Daten an Dritte.",
      pakete: [{ von: "seite", nach: "du", art: "antwort", text: "Die Seite", inhalt: ["Text", "Bilder"] }],
      wissen: [],
    });
    return s;
  }

  s.push({
    id: "laden", titel: "Die Seite lädt, und mit ihr fremde Bausteine",
    text: blocker
      ? `Die Seite hat ${ziel.tracker} Werbe-Bausteine von AdKit eingebaut. Dein Blocker lädt sie nicht: Das Paket an das Werbenetz bleibt hängen.`
      : `Du bekommst Text und Bilder. Die Seite hat aber auch ${ziel.tracker} Werbe-Bausteine von AdKit eingebaut. Sie melden dem Werbenetz, was du dir gerade ansiehst, ohne dass du etwas davon merkst.`,
    pakete: [
      { von: "seite", nach: "du", art: "antwort", text: "Die Seite", inhalt: ["Text", "Bilder", `${ziel.tracker} Werbe-Bausteine`] },
      { von: "du", nach: "netz", art: "daten", text: "Meldung", gestoppt: blocker, inhalt: [`Seite: ${ziel.seite.titel}`, "Cookie-Nummer 4711", "Gerät und Bildschirm"] },
    ],
    wissen: blocker ? [] : [{ wer: "netz", was: `weiß: Nummer 4711 liest »${ziel.seite.titel}«`, speichert: true }],
  });

  s.push({
    id: "profil", titel: blocker ? "Kein Profil" : "Aus Besuchen wird ein Profil",
    text: blocker
      ? "Das Werbenetz hat nichts erfahren. Es kann dich auf anderen Seiten nicht wiedererkennen."
      : "AdKit steckt auf sehr vielen Seiten. An deiner Cookie-Nummer erkennt es dich überall wieder und sammelt: Igel, Garten, Tierfutter … Bald siehst du auf ganz anderen Seiten Werbung für Igelhäuser.",
    pakete: [],
    wissen: blocker ? [] : [{ wer: "netz", was: "Profil von Nummer 4711: mag Igel und Garten", speichert: true }],
  });

  s.push({
    id: "geld", titel: "Wer verdient?",
    text: blocker
      ? "Ohne Werbung fließt kein Geld. Viele Seiten kosten nichts, weil Werbung sie bezahlt. Manche bitten dich deshalb, den Blocker auszuschalten."
      : ziel.id === "koeder"
        ? "Die Firma bezahlt das Werbenetz, und das gibt einen Teil an die Seite weiter. Je mehr Besucher, desto mehr Geld. Deshalb die reißerische Überschrift: Sie soll Klicks bringen, nicht stimmen."
        : "Die Firma bezahlt das Werbenetz dafür, dass du ihre Werbung siehst. Das Werbenetz gibt einen Teil an die Seite weiter. So kann eine Seite kostenlos sein.",
    pakete: blocker ? [] : [
      { von: "firma", nach: "netz", art: "geld", text: "Werbegeld", inhalt: ["Geld für gezeigte Werbung"] },
      { von: "netz", nach: "seite", art: "geld", text: "Anteil", inhalt: ["Anteil für die Seite"] },
    ],
    wissen: [],
  });
  return s;
}

/** Was nach `n` Schritten wer weiß (für die Liste neben dem Bild). */
export const wissenBis = (schritte: WegSchritt[], n: number): Wissen[] => schritte.slice(0, n).flatMap(s => s.wissen);
