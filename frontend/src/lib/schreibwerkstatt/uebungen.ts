/**
 * Die geführten Übungen der Schreibwerkstatt (Lehrplan MBI Thüringen, Kl. 5/6: Textelemente als Objekte
 * mit Eigenschaften, Formatvorlagen verwenden, Rechtschreibwerkzeuge nutzen). Jede Übung ist ein kleines
 * Dokument mit Schritten; ein Schritt ist erledigt, wenn die Prüfung am Dokument stimmt.
 */
import { leeresDokument, type Dokument } from "./datei";
import { gliederung } from "./gliederung";
import { STANDARD_STILE } from "./vorlagen";

export type Schritt = {
  text: string;
  ok: (d: Dokument) => boolean;
  /** wie viel noch fehlt, für die Anzeige »noch 2« */
  offen?: (d: Dokument) => number;
  hinweis?: string;
};

export type Uebung = {
  id: string;
  titel: string;
  icon: string;
  /** Ziele aus dem Lehrplan (gest-01 …) */
  ziel: string;
  einleitung: string;
  start: () => Dokument;
  schritte: Schritt[];
};

/** Tabellen im Markdown-Text als Zellen, ohne Trennzeile. */
export function tabellen(text: string): string[][][] {
  const aus: string[][][] = [];
  let aktuell: string[][] | null = null;
  for (const zeile of text.split("\n")) {
    if (/^\|.*\|\s*$/.test(zeile)) {
      (aktuell ??= []);
      if (/^\|[\s:|-]+\|\s*$/.test(zeile) && aktuell.length === 1) continue; // Trennzeile
      aktuell.push(zeile.trim().slice(1, -1).split("|").map(z => z.trim()));
    } else if (aktuell) { aus.push(aktuell); aktuell = null; }
  }
  if (aktuell) aus.push(aktuell);
  return aus;
}

const ueberschriften = (d: Dokument, ebene: 1 | 2) => gliederung(d.text).filter(p => p.ebene === ebene).length;

// ── Tabelle ──────────────────────────────────────────────────────────────────
const tabelle = (d: Dokument) => tabellen(d.text)[0];
const zellenLeer = (t: string[][]) => t.flat().filter(z => !z).length;

// ── Rechtschreibung ──────────────────────────────────────────────────────────
/** Fehler, die der Browser rot unterstreicht (das Wort gibt es nicht). */
export const FEHLER_BROWSER = [
  { falsch: "einsamlen", richtig: "einsammeln" },
  { falsch: "geschaft", richtig: "geschafft" },
  { falsch: "Schwirigkeit", richtig: "Schwierigkeit" },
];
/** Fehler, die er nicht findet: jedes Wort gibt es, nur nicht an dieser Stelle. */
export const FEHLER_STILL = [
  { falsch: "das jedes Kind", richtig: "dass jedes Kind" },
  { falsch: "wieder die Hunde", richtig: "wider die Hunde" },
  { falsch: "auf der Saite 2", richtig: "auf der Seite 2" },
  { falsch: "Wen er alle", richtig: "Wenn er alle" },
  { falsch: "und Springen", richtig: "und springen" },
];
const TEXT_FEHLER = [
  "# Kletterkater",
  "",
  "Mein Spiel heißt Kletterkater. Der Kater muss Fische einsamlen und dabei den Hunden ausweichen. Der Held muss laufen und Springen.",
  "",
  "Ich glaube, das jedes Kind das Spiel mag. Der Kater kämpft wieder die Hunde. Die Regeln stehen auf der Saite 2.",
  "",
  "Wen er alle Fische hat, ist das Level geschaft. Mit jeder Schwirigkeit wird es schwerer.",
].join("\n");

const offenVon = (liste: { falsch: string; richtig: string }[]) => (d: Dokument) =>
  liste.filter(f => d.text.includes(f.falsch) || !d.text.includes(f.richtig)).length;

// ── Übungen ──────────────────────────────────────────────────────────────────
export const UEBUNGEN: Uebung[] = [
  {
    id: "tabelle", titel: "Eine Tabelle bauen", icon: "▦", ziel: "gest-01",
    einleitung: "Eine Tabelle ist ein Textelement mit Eigenschaften: Spalten, Zeilen und eine Kopfzeile. Du baust eine Tabelle für die Figuren deines Spiels.",
    start: () => ({ ...leeresDokument(), text: "# Meine Spielfiguren\n\nHier kommen meine Figuren hin." }),
    schritte: [
      { text: "Füge mit »▦ Tabelle« eine Tabelle ein.", ok: d => !!tabelle(d) },
      {
        text: "Mach daraus drei Spalten und vier Zeilen (Kopfzeile und drei Figuren). Nimm »+ Zeile« und »+ Spalte«.",
        ok: d => { const t = tabelle(d); return !!t && t[0].length >= 3 && t.length >= 4; },
        hinweis: "Die Zeilen- und Spaltenknöpfe erscheinen, wenn der Cursor in der Tabelle steht.",
      },
      {
        text: "Schreib in die Kopfzeile Figur, Fähigkeit und Leben.",
        ok: d => { const k = tabelle(d)?.[0]?.map(z => z.toLowerCase()) ?? []; return ["figur", "fähigkeit", "leben"].every(w => k.includes(w)); },
        hinweis: "Mit der Tab-Taste springst du in die nächste Zelle.",
      },
      {
        text: "Fülle alle Zellen aus.",
        ok: d => { const t = tabelle(d); return !!t && t.length >= 4 && zellenLeer(t) === 0; },
        offen: d => { const t = tabelle(d); return t ? zellenLeer(t) : 0; },
      },
    ],
  },
  {
    id: "vorlage", titel: "Eine Vorlage ändern, alle ändern sich", icon: "🎨", ziel: "gest-03",
    einleitung: "In diesem Text gibt es vier Kapitel. Du änderst die Formatvorlage »Überschrift 1« nur einmal, und alle Kapitel sehen anders aus.",
    start: () => ({
      ...leeresDokument(), stile: STANDARD_STILE(),
      text: [
        "# Idee", "", "## Worum geht es?", "", "Ein Kater klettert auf Dächer und sammelt Fische.", "",
        "# Figuren", "", "## Der Kater", "", "Er ist schnell und mutig.", "",
        "# Regeln", "", "## Leben", "", "Wer von einem Hund berührt wird, verliert ein Leben.", "",
        "# Team", "", "## Aufgaben", "", "Kim zeichnet, Rex programmiert.",
      ].join("\n"),
    }),
    schritte: [
      {
        text: "Stelle bei den Formatvorlagen »Überschrift 1« auf Georgia und Blau.",
        ok: d => d.stile.h1.schrift === "georgia" && d.stile.h1.farbe === "dunkelblau" && ueberschriften(d, 1) >= 3,
        hinweis: "Du musst keine Überschrift anklicken. Die Vorlage gilt für alle Kapitel zugleich.",
      },
      { text: "Stelle »Überschrift 2« auf Grün.", ok: d => d.stile.h2.farbe === "gruen" },
      { text: "Stelle den normalen »Text« auf Verdana in Größe »Groß«.", ok: d => d.stile.text.schrift === "verdana" && d.stile.text.groesse === "gross" },
    ],
  },
  {
    id: "gliedern", titel: "Kapitel und Abschnitte", icon: "📑", ziel: "gest-01",
    einleitung: "Ein langer Text braucht Ordnung. Aus Kapiteln (Überschrift 1) und Abschnitten (Überschrift 2) baut die Werkstatt die Gliederung und das Inhaltsverzeichnis.",
    start: () => ({
      ...leeresDokument(),
      text: [
        "Idee", "", "Mein Spiel heißt Kletterkater.", "", "Figuren", "", "Kater Kim", "", "Er klettert und springt.", "",
        "Hund Rex", "", "Er läuft hin und her.", "", "Regeln", "", "Wer einen Hund berührt, verliert ein Leben.", "",
      ].join("\n"),
    }),
    schritte: [
      { text: "Mach aus »Idee«, »Figuren« und »Regeln« Kapitel (Überschrift 1).", ok: d => ueberschriften(d, 1) >= 3, offen: d => Math.max(0, 3 - ueberschriften(d, 1)) },
      { text: "Mach aus »Kater Kim« und »Hund Rex« Abschnitte (Überschrift 2).", ok: d => ueberschriften(d, 2) >= 2, offen: d => Math.max(0, 2 - ueberschriften(d, 2)) },
      { text: "Schalte das Inhaltsverzeichnis ein.", ok: d => d.inhaltsverzeichnis, hinweis: "Der Schalter steht neben der Gliederung." },
    ],
  },
  {
    id: "rechtschreibung", titel: "Was die Rechtschreibprüfung nicht findet", icon: "🔤", ziel: "gest-04",
    einleitung: "Dein Browser unterstreicht Wörter, die es nicht gibt. Was er nicht merkt: Wörter, die es gibt, am falschen Platz. Du brauchst die Prüfung und deinen Kopf.",
    start: () => ({ ...leeresDokument(), text: TEXT_FEHLER }),
    schritte: [
      {
        text: "Verbessere die drei Wörter, die dein Browser rot unterstreicht.",
        ok: d => offenVon(FEHLER_BROWSER)(d) === 0, offen: offenVon(FEHLER_BROWSER),
        hinweis: "Rechtsklick auf das unterstrichene Wort zeigt Vorschläge. Siehst du keine Striche, schalte die Rechtschreibprüfung in den Browser-Einstellungen ein.",
      },
      {
        text: "Jetzt die schwierigen: fünf Stellen sind falsch, obwohl nichts unterstrichen ist. Lies Satz für Satz (das/dass, wider/wieder, Seite/Saite, wenn/wen, groß/klein).",
        ok: d => offenVon(FEHLER_STILL)(d) === 0, offen: offenVon(FEHLER_STILL),
        hinweis: "Lies den Text laut. Frag dich bei jedem »das«: Kann ich »dieses« oder »welches« sagen? Dann bleibt es »das«.",
      },
    ],
  },
];

export const schrittErledigt = (u: Uebung, d: Dokument) => u.schritte.map(s => s.ok(d));
export const uebungFertig = (u: Uebung, d: Dokument) => schrittErledigt(u, d).every(Boolean);
/** Der erste Schritt, der noch nicht stimmt (-1: alle fertig). */
export const aktuellerSchritt = (u: Uebung, d: Dokument) => schrittErledigt(u, d).findIndex(x => !x);
