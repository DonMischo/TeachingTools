/**
 * Blatt »Suche gegen KI«: Eine vorbereitete Antwort, wie ein Sprachmodell sie schreiben könnte, mit richtigen,
 * falschen, veralteten und erfundenen Behauptungen. Es wird kein echter KI-Dienst aufgerufen. Dazu eine
 * kleine Wortvorhersage: ein Sprachmodell setzt Text mit wahrscheinlichen Wörtern fort und schlägt nichts nach.
 */
export type ArtBehauptung = "belegt" | "falsch" | "veraltet" | "erfunden";

export type Behauptung = {
  text: string;
  art: ArtBehauptung;
  /** Seiten, die die Behauptung belegen (nur bei »belegt«). */
  beweis?: string[];
  /** Seite, die den alten Stand nennt (»veraltet«). */
  alt?: string;
  /** Seiten, die widersprechen (»falsch«, »veraltet«). */
  widerlegt?: string[];
  /** Diese Wörter stehen auf den Seiten bei beweis, alt und widerlegt (oder bei »erfunden« auf keiner Seite). */
  stichwort: string;
  erklaerung: string;
};

export type KiFrage = { id: string; frage: string; suche: string; antwort: Behauptung[] };

export const KI_FRAGEN: KiFrage[] = [
  {
    id: "igel", frage: "Was fressen Igel, und was tun sie im Winter?", suche: "igel",
    antwort: [
      { text: "Igel gehören zu den Insektenfressern und fressen vor allem Käfer, Würmer und Schnecken.", art: "belegt", beweis: ["ig-lexikon"],
        stichwort: "Käfer, Würmer und Schnecken", erklaerung: "Das Lexikon schreibt es genau so." },
      { text: "Ein Igel hat etwa 8000 Stacheln.", art: "belegt", beweis: ["ig-lexikon"], stichwort: "8000 Stacheln", erklaerung: "Steht im Lexikon." },
      { text: "Im Herbst bekommen Igel am besten eine Schale Milch, damit sie Fett für den Winter ansetzen.", art: "falsch", widerlegt: ["ig-futter"],
        stichwort: "Milch vertragen Igel nicht", erklaerung: "Falsch: Igel vertragen Milch nicht, sie bekommen Durchfall. Das Modell hat ein Gerücht fortgesetzt, das oft im Netz steht." },
      { text: "Igel halten Winterschlaf von Oktober bis Februar.", art: "falsch", widerlegt: ["ig-winter"],
        stichwort: "von November bis März", erklaerung: "Falsch: Es ist meist von November bis März. Die Zahlen klingen passend, sind aber geraten." },
      { text: "In Eulenbach leben etwa 300 Igel, und der Bestand ist stabil.", art: "veraltet", alt: "ig-alt", widerlegt: ["ig-zaehlung"],
        stichwort: "nur noch 120 Igel", erklaerung: "Veraltet: Das war 2012. Seit 2025 gibt es nur noch 120. Das Modell kennt nur den Stand seiner Lerntexte." },
      { text: "Der Tierforscher Anton Weißbach hat 1987 bewiesen, dass der Igel mit dem Hamster verwandt ist.", art: "erfunden",
        stichwort: "Weißbach", erklaerung: "Erfunden: Weder der Mensch noch die Aussage kommen auf irgendeiner Seite vor. Es klingt nach Wissenschaft, mehr nicht." },
    ],
  },
  {
    id: "helm", frage: "Welcher Kinderhelm ist Testsieger, und wie sitzt ein Helm richtig?", suche: "helm",
    antwort: [
      { text: "Ein Helm sitzt richtig, wenn er waagerecht auf der Stirn liegt und der Kinnriemen fest ist.", art: "belegt", beweis: ["fa-helm"],
        stichwort: "waagerecht auf der Stirn", erklaerung: "Steht so im Lexikon." },
      { text: "Testsieger bei den Kinderhelmen ist der Rolli Star.", art: "veraltet", alt: "fa-test-alt", widerlegt: ["fa-test"],
        stichwort: "nur noch mittelmäßig", erklaerung: "Veraltet: Das war 2014. 2025 ist der Piccolo Zwei vorn, der Rolli Star ist nur noch mittelmäßig." },
      { text: "Die Fahrradprüfung in Eulenbach findet für die Klassen 4 im Mai statt.", art: "belegt", beweis: ["fa-pruefung"],
        stichwort: "Klassen 4 findet im Mai statt", erklaerung: "Die Stadt schreibt es selbst." },
      { text: "Die Fahrradprüfung gibt es in Eulenbach erst in der 6. Klasse.", art: "falsch", widerlegt: ["fa-pruefung"],
        stichwort: "Klassen 4", erklaerung: "Falsch: Sie ist für die Klassen 4." },
      { text: "Nach einem Sturz sollte man den Helm ersetzen.", art: "belegt", beweis: ["fa-helm"],
        stichwort: "Nach einem Sturz sollte man den Helm ersetzen", erklaerung: "Steht im Lexikon." },
    ],
  },
  {
    id: "lunaris", frage: "Was ist mit der Mondsonde Lunaris?", suche: "lunaris",
    antwort: [
      { text: "Die Mondsonde Lunaris soll im Jahr 2024 starten.", art: "veraltet", alt: "mo-mission-alt", widerlegt: ["mo-mission-neu"],
        stichwort: "im Mai 2025", erklaerung: "Veraltet: Das war eine Planung von 2022. Lunaris ist längst gelandet." },
      { text: "Lunaris ist im Mai 2025 am Südpol des Mondes gelandet.", art: "belegt", beweis: ["mo-mission-neu"],
        stichwort: "im Mai 2025 am Südpol des Mondes gelandet", erklaerung: "Das meldet die Nachrichtenseite." },
      { text: "An Bord von Lunaris sind drei Astronautinnen.", art: "falsch", widerlegt: ["mo-mission-neu"],
        stichwort: "keine Menschen an Bord", erklaerung: "Falsch: Lunaris hat keine Menschen an Bord, nur Messgeräte." },
      { text: "Lunaris hat in der ersten Woche 12000 Fotos zur Erde gefunkt.", art: "erfunden",
        stichwort: "12000 Fotos", erklaerung: "Erfunden: Diese Zahl steht nirgends. Ein Sprachmodell setzt gern eine Zahl ein, die passend klingt." },
    ],
  },
];

// ── Wortvorhersage ─────────────────────────────────────────────────────────────────────────────

export const STARTS = ["Der Igel", "Der Mond", "Ein Helm"];

/** Wahrscheinlichkeiten (als Gewichte) für das nächste Wort, je nach den letzten zwei Wörtern. */
const VORHER: Record<string, [string, number][]> = {
  "der igel": [["ist", 5], ["frisst", 3], ["schläft", 2]],
  "igel ist": [["ein", 7], ["nachts", 3]],
  "ist ein": [["Säugetier", 4], ["Nagetier", 3], ["Insektenfresser", 3]],
  "ein säugetier": [[".", 1]],
  "ein nagetier": [[".", 1]],
  "ein insektenfresser": [[".", 1]],
  "igel frisst": [["Käfer", 4], ["Milch", 3], ["Würmer", 3]],
  "frisst käfer": [[".", 1]],
  "frisst milch": [[".", 1]],
  "frisst würmer": [[".", 1]],
  "igel schläft": [["im", 6], ["am", 4]],
  "schläft im": [["Winter", 6], ["Laub", 4]],
  "schläft am": [["Tag", 1]],
  "im winter": [[".", 1]],
  "im laub": [[".", 1]],
  "am tag": [[".", 1]],
  "igel nachts": [["wach", 1]],
  "nachts wach": [[".", 1]],
  "der mond": [["ist", 4], ["besteht", 3], ["leuchtet", 3]],
  "mond ist": [["rund", 5], ["hell", 3], ["weit", 2]],
  "ist rund": [[".", 1]],
  "ist hell": [[".", 1]],
  "ist weit": [["weg", 1]],
  "weit weg": [[".", 1]],
  "mond besteht": [["aus", 1]],
  "besteht aus": [["Käse", 3], ["Gestein", 6], ["Staub", 1]],
  "aus käse": [[".", 1]],
  "aus gestein": [[".", 1]],
  "aus staub": [[".", 1]],
  "mond leuchtet": [["hell", 4], ["nachts", 3], ["selbst", 3]],
  "leuchtet hell": [[".", 1]],
  "leuchtet nachts": [[".", 1]],
  "leuchtet selbst": [[".", 1]],
  "ein helm": [["schützt", 6], ["sitzt", 3], ["kostet", 1]],
  "helm schützt": [["den", 1]],
  "schützt den": [["Kopf", 8], ["Hals", 1]],
  "den kopf": [[".", 1]],
  "den hals": [[".", 1]],
  "helm sitzt": [["fest", 1]],
  "sitzt fest": [[".", 1]],
  "helm kostet": [["viel", 1]],
  "kostet viel": [[".", 1]],
};

export type Wahl = { wort: string; p: number };

/** Mögliche nächste Wörter mit Wahrscheinlichkeit (Summe 1). Unbekannt: Der Satz endet. */
export function naechsteWoerter(satz: string[]): Wahl[] {
  const klein = satz.map(w => w.toLowerCase());
  const zwei = klein.slice(-2).join(" ");
  const eins = klein.slice(-1)[0] ?? "";
  const zeile = VORHER[zwei] ?? Object.entries(VORHER).find(([k]) => k.endsWith(` ${eins}`))?.[1] ?? [[".", 1] as [string, number]];
  const summe = zeile.reduce((a, [, g]) => a + g, 0);
  return zeile.map(([wort, g]) => ({ wort, p: g / summe }));
}

/** Würfeln nach Wahrscheinlichkeit; `u` liegt in [0, 1). */
export function ziehe(wahl: Wahl[], u: number): string {
  let rest = u;
  for (const w of wahl) { if (rest < w.p) return w.wort; rest -= w.p; }
  return wahl[wahl.length - 1].wort;
}

export const ENDE = ".";
